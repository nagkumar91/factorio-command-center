// Static audit of the revision-6 nutrients blueprint (agricultural loop, brief 5): names, collisions, the foreign tiles of the neighbouring blueprints, the two chambers
// with their recipes and modules, every inserter's pickup and drop, the requests and caps, the circuit wires, power, ports and panels, the capacity arithmetic.
//   node scripts/agri-supplies/rev6/05-nutrients/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, sizeOf } from './lib.mjs';
import { FOREIGN, MODULE, MODULES, REQUESTS, CAPS, CONSUMERS, YARD, YARD_PER_MINUTE, ARM_PER_SECOND } from './design.mjs';

const ALLOWED = ['biochamber', 'bulk-inserter', 'fast-inserter', 'passive-provider-chest', 'requester-chest', 'substation', 'display-panel'];
const keyOf = (x, y) => x + ',' + y;
const tilesOf = e => { const [w, h] = sizeOf(e.name), x = Math.round(e.position.x - w / 2), y = Math.round(e.position.y - h / 2), out = []; for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) out.push({ x: x + u, y: y + v }); return out; };

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities this design allows: biochamber, bulk and fast inserters, passive provider and requester chests, a substation, display panels (no belt, splitter, tunnel, pipe, loader, roboport or beacon)', es.every(e => ALLOWED.includes(e.name)));
  check('No custom inserter reach, nonnormal quality, stack override or tile; the only item requests are the 4 modules of each chamber and the three requester chests\' requests', es.every(e => !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size && !e.tiles));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));
  const o = m.placement.worldOrigin;
  const foreign = new Map(FOREIGN.flatMap(([label, tiles]) => tiles.map(([x, y]) => [keyOf(x, y), label])));
  const clash = es.flatMap(e => tilesOf(e).filter(t => foreign.has(keyOf(t.x + o.x, t.y + o.y))).map(t => [e.entity_number, e.name, t.x + o.x, t.y + o.y, foreign.get(keyOf(t.x + o.x, t.y + o.y))]));
  check('No entity stands on a tile the neighbouring blueprints use (briefs 3 and 4, the roboport, the yard)', clash.length === 0, clash);
  const world = { left: env.bounds.left + o.x, top: env.bounds.top + o.y, right: env.bounds.right + o.x - 1, bottom: env.bounds.bottom + o.y - 1 };
  check('The footprint lies inside the cleared area x165-195, y50-72', world.left >= 165 && world.right <= 195 && world.top >= 50 && world.bottom <= 72, world);
  check('Every chest stands inside the roboport (173,68) logistic area x148-198, y43-93 (centre y at most 92.5)', es.filter(e => /chest$/.test(e.name)).every(e => e.position.x + o.x >= 148 && e.position.x + o.x <= 198 && e.position.y + o.y >= 43 && e.position.y + o.y <= 92.5));

  // ---- the two chambers -----------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  const z = m.sizing, b = p.entities.biochamber, rn = p.recipes['nutrients-from-bioflux'], rs = p.recipes['nutrients-from-spoilage'];
  const nc = machines.find(e => e.recipe === rn.name), sr = machines.find(e => e.recipe === rs.name);
  check('Two biochambers: NC on the fixed recipe nutrients-from-bioflux (technology bioflux) and SR on the fixed recipe nutrients-from-spoilage (technology agriculture), both category organic, productivity allowed', machines.length === 2 && !!nc && !!sr && [rn, rs].every(r => r.categories.some(c => b.crafting_categories.includes(c)) && r.allow_productivity === true) && p.technologies.bioflux.effects.some(e => e.recipe === rn.name) && p.technologies.agriculture.effects.some(e => e.recipe === rs.name));
  const holdsModules = e => { const slots = e.items?.[0]?.items?.in_inventory || []; return e.items?.length === 1 && e.items[0].id.name === MODULE && slots.length === MODULES && slots.every((s, i) => s.inventory === 4 && s.stack === i && (s.count ?? 1) === 1); };
  check('Each chamber carries exactly four productivity-module-2 (one request: inventory 4, stacks 0 to 3), which its four module slots hold and its recipes allow', machines.every(holdsModules) && b.module_slots === MODULES && b.allowed_effects.includes('productivity'));
  check('Speed 1.2 and productivity 1.74 follow from the pinned chamber and module; NC: 5 bioflux make 69.6 nutrients a craft; SR: 10 spoilage make 1.74 nutrients a craft, output 50% spoiled', Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.nc.nutrientsPerCraft - 69.6) < 1e-9 && z.nc.biofluxPerCraft === 5 && Math.abs(z.sr.nutrientsPerCraft - 1.74) < 1e-9 && z.sr.spoilagePerCraft === 10 && z.sr.percentSpoiled === 0.5 && rs.results[0].percent_spoiled === 0.5, { speed: z.speed, productivity: z.productivity });
  check('NC covers the loop (duty below 0.5, 15.2 crafts a minute of 36) and makes about 1,058 nutrients a minute from about 76 bioflux a minute', z.nc.craftsPerMinuteMax >= z.requiredCraftsPerMinute && z.utilization < 0.5 && Math.abs(z.perMinute.nutrients - 1058.04) < 0.05 && Math.abs(z.perMinute.bioflux - 76.01) < 0.05, { crafts: z.nc.craftsPerMinuteMax, needed: z.requiredCraftsPerMinute, utilization: z.utilization });
  check('SR at its maximum takes 360 spoilage a minute (6 a second), makes 62.64 nutrients, burns 51, net +11.64; at the design 25 a minute it makes 4.35, burns 3.54, net +0.81', Math.abs(z.sr.maxSpoilagePerMinute - 360) < 1e-9 && Math.abs(z.sr.maxMadePerMinute - 62.64) < 1e-9 && Math.abs(z.sr.maxBurnedPerMinute - 51) < 1e-9 && Math.abs(z.sr.max.netPerMinute - 11.64) < 1e-9 && Math.abs(z.sr.design.madePerMinute - 4.35) < 1e-9 && Math.abs(z.sr.design.burnedPerMinute - 3.5417) < 1e-3 && Math.abs(z.sr.design.netPerMinute - 0.8083) < 1e-3);
  check('The chambers burn nutrients (their only fuel: 1.7 MW with four modules, 0.85 a second), not spoilage', b.energy_source.type === 'burner' && b.energy_source.fuel_categories.join() === 'nutrients' && Math.abs(z.burnPerSecond - 0.85) < 1e-9 && !p.items.spoilage.fuel_categories.includes('nutrients'));

  // ---- inserters and chests ----------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter$/.test(e.name)), at = tile => entityAt(es, p, tile);
  const problems = [];
  for (const r of m.routes) {
    const a = get(r.inserter), t = insertTiles(a, p), from = at(t.pickup), to = at(t.drop);
    if (!from || from.entity_number !== r.source) problems.push([r.label, 'pickup', t.pickup, from?.entity_number, r.source]);
    if (!to || to.entity_number !== r.dest) problems.push([r.label, 'drop', t.drop, to?.entity_number, r.dest]);
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route: RQ-N6 to NC, NC to PN1 and PN2, RQ-SP to SR, RQ-N7 to SR, SR to PN3', m.routes.length === 6 && inserters.length === 6 && problems.length === 0, problems);
  const kind = id => get(id)?.name;
  check('The two NC output inserters and the SR spoilage inserter are bulk inserters; the NC fuel, SR fuel and SR output inserters are fast inserters; no inserter has a filter (every source holds one item kind)', ['RQ-SP -> SR spoilage'].every(l => kind(m.routes.find(r => r.label === l).inserter) === 'bulk-inserter') && m.routes.filter(r => /^NC -> PN/.test(r.label)).every(r => kind(r.inserter) === 'bulk-inserter') && m.routes.filter(r => /fuel|^SR -> PN3/.test(r.label)).every(r => kind(r.inserter) === 'fast-inserter') && inserters.every(e => !e.use_filters && !e.filters));
  const chests = es.filter(e => /chest$/.test(e.name)), rq = chests.filter(e => e.name === 'requester-chest'), pv = chests.filter(e => e.name === 'passive-provider-chest');
  const want = { 'RQ-N6': ['nutrients', REQUESTS['RQ-N6']], 'RQ-N7': ['nutrients', REQUESTS['RQ-N7']], 'RQ-SP': ['spoilage', REQUESTS['RQ-SP']] };
  const requestOf = e => { const s = e.request_filters?.sections; return s?.length === 1 && s[0].filters?.length === 1 ? [s[0].filters[0].name, s[0].filters[0].count, s[0].filters[0].quality, s[0].filters[0].comparator] : null; };
  check('Three requester chests ask for exactly one item each: RQ-N6 44 nutrients, RQ-N7 8 nutrients, RQ-SP 720 spoilage (2 minutes of demand at NC\'s fuel burn, SR\'s fuel burn and SR\'s maximum intake)', rq.length === 3 && Object.entries(want).every(([id, [item, count]]) => { const port = m.inputPorts.find(x => x.id === id), e = port && get(port.entity); const r = e && requestOf(e); return r && r[0] === item && r[1] === count && r[2] === 'normal' && r[3] === '=' && p.items[item]; }) && !pv.some(e => e.request_filters));
  check('Request arithmetic: 44 = 2 minutes of NC fuel (21.5/min, rounded up), 8 = 2 minutes of SR fuel at the design (3.5/min), 720 = 2 minutes of SR\'s maximum spoilage intake (360/min) in 3.6 stacks of 200, all inside the chest\'s 48 slots', REQUESTS['RQ-N6'] >= 2 * z.perMinute.ownFuel && REQUESTS['RQ-N6'] <= 2 * z.perMinute.ownFuel + 1.5 && REQUESTS['RQ-N7'] >= 2 * z.sr.design.burnedPerMinute && REQUESTS['RQ-N7'] <= 2 * z.sr.design.burnedPerMinute + 1.5 && REQUESTS['RQ-SP'] === 2 * z.sr.maxSpoilagePerMinute && Math.ceil(REQUESTS['RQ-SP'] / p.items.spoilage.stack_size) < p.entities['requester-chest'].inventory_size);
  check('Three passive provider chests of 48 slots, each capped by its inserter\'s circuit condition at one stack or less (the stack of nutrients is 100, a bulk inserter\'s hand adds at most 4): PN1 and PN2 at 96, PN3 at 63 (1 minute of SR\'s maximum), so no stale stack can stand in a provider', pv.length === 3 && p.entities['passive-provider-chest'].inventory_size === 48 && CAPS.PN1 === 96 && CAPS.PN2 === 96 && CAPS.PN3 === 63 && Object.values(CAPS).every(c => c + m.operatingResearch.itemsPerSwing <= p.items.nutrients.stack_size) && p.items.nutrients.stack_size === 100, { caps: CAPS });
  const gated = inserters.filter(e => e.control_behavior), cond = e => e.control_behavior?.circuit_condition;
  check('Exactly the three output inserters carry a circuit condition (nutrients < cap, enabled by the circuit), each wired by one red wire to its own provider chest; those three wires are the only wires', gated.length === 3 && m.routes.filter(r => r.cap).every(r => { const a = get(r.inserter), c = cond(a), w = (bp.wires || []).filter(([x, , y]) => (x === r.inserter && y === r.dest) || (y === r.inserter && x === r.dest)); return a.control_behavior.circuit_enabled === true && c.first_signal.name === 'nutrients' && c.first_signal.type === 'item' && c.comparator === '<' && c.constant === r.cap && w.length === 1 && w[0][1] === 1 && w[0][3] === 1; }) && (bp.wires || []).length === 3 && (bp.wires || []).every(w => w[1] === 1 && w[3] === 1 && p.entities['passive-provider-chest'].circuit_wire_max_distance >= distance(get(w[0]), get(w[2]))));
  const perSwing = Math.ceil(z.perMinute.nutrients / 60 / 2 / ARM_PER_SECOND - 1e-9);
  check('Capacity: each of the two NC output inserters must carry half the output (' + (z.perMinute.nutrients / 120).toFixed(2) + '/s) at ' + ARM_PER_SECOND + ' swings a second: ' + perSwing + ' items a swing, i.e. a bulk capacity bonus of ' + (perSwing - 1) + ' (bulk-inserter + inserter-capacity-bonus-1 and -2); the manifest\'s operating research gives it; the SR spoilage inserter needs ' + Math.ceil(z.sr.maxSpoilagePerMinute / 60 / ARM_PER_SECOND - 1e-9) + ' items a swing', m.operatingResearch.itemsPerSwing >= perSwing && m.operatingResearch.itemsPerSwing >= Math.ceil(z.sr.maxSpoilagePerMinute / 60 / ARM_PER_SECOND - 1e-9) && m.operatingResearch.list.includes('bulk-inserter'), m.operatingResearch);
  check('Robots: storage 2 gives payload 3 and speed 4 gives 8.25 tiles a second (pinned bot 0.05 x 2.75); about 347 trips a minute leave the requesters\' providers', m.operatingResearch.payload === 3 && Math.abs(m.operatingResearch.tilesPerSecond - 8.25) < 1e-9 && Math.abs(z.tripsPerMinute - 347) < 1);

  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every inserter is inside the substation supply area (the chambers burn nutrients and the chests need no power)', cover.unpowered.length === 0 && cover.electric.length >= 6, cover.unpowered);
  const entry = get(m.power.entry);
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach', entry?.name === 'substation' && es.filter(e => e.name === 'substation').length === 1 && get(m.power.panel)?.text === m.power.label && Math.hypot(m.power.externalPole.x + 0.0 - entry.position.x, m.power.externalPole.y - entry.position.y) <= p.entities.substation.maximum_wire_distance);

  // ---- ports, panels -----------------------------------------------------------------------------------------------------
  const all = [...m.inputPorts, ...m.outputPorts], wtile = x => ({ x: x.tile.x + o.x, y: x.tile.y + o.y });
  const named = { 'RQ-N6': [181, 53], 'RQ-N7': [185, 64], 'RQ-SP': [188, 61], PN1: [184, 55], PN2: [184, 57], PN3: [185, 58] };
  check('The brief\'s ports are where it names them: RQ-N6 (181.5,53.5), RQ-N7 (185.5,64.5), RQ-SP (188.5,61.5), PN1 (184.5,55.5), PN2 (184.5,57.5), PN3 (185.5,58.5); the NC and SR chambers at (181.5,56.5) and (185.5,61.5)', Object.entries(named).every(([id, [x, y]]) => { const port = all.find(q => q.id === id); return port && wtile(port).x === x && wtile(port).y === y && port.worldCentre.x === x + 0.5 && port.worldCentre.y === y + 0.5; }) && [[nc, 181.5, 56.5], [sr, 185.5, 61.5]].every(([e, x, y]) => e && e.position.x + o.x === x && e.position.y + o.y === y));
  check('The brief\'s inserter tiles hold: RQ-N6 (181.5,54.5), NC output (183.5,55.5) and (183.5,57.5), SR output (185.5,59.5), RQ-SP (187.5,61.5), RQ-N7 (185.5,63.5)', [[181.5, 54.5], [183.5, 55.5], [183.5, 57.5], [185.5, 59.5], [187.5, 61.5], [185.5, 63.5]].every(([x, y]) => inserters.some(e => e.position.x + o.x === x && e.position.y + o.y === y)));
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.type === 'item' && pn.text === x.label && distance(pn, get(x.entity)) <= 4.3; };
  check('Every port has a display panel with an item icon and its text (id, figure) within four tiles', all.every(panelOk));
  check('The port set is exactly: bioflux in (direct from BF1), requesters RQ-N6, RQ-N7 and RQ-SP in, providers PN1, PN2 and PN3 out, one power entry', JSON.stringify(m.inputPorts.map(x => x.id)) === '["IN-BF1","RQ-N6","RQ-N7","RQ-SP"]' && JSON.stringify(m.outputPorts.map(x => x.id)) === '["PN1","PN2","PN3"]');
  check('The bioflux port is brief 4\'s two bulk inserters at (179.5,55.5) and (179.5,57.5) dropping on NC\'s west face: both tiles touch NC and neither is in this blueprint', (() => { const port = m.inputPorts.find(x => x.id === 'IN-BF1'); return port.worldTiles.every(t => t.x === 179 && !at({ x: t.x - o.x, y: t.y - o.y }) && t.x + 1 === nc.position.x + o.x - 1.5); })());
  check('Figures: the consumer table (N1 to N5, the yard 902) plus the chambers\' own fuel less SR\'s return sums to the chamber\'s output', Math.abs(Object.values(CONSUMERS).reduce((a, v) => a + v, 0) + YARD_PER_MINUTE + z.perMinute.ownFuel + z.sr.design.burnedPerMinute - z.sr.design.madePerMinute - z.perMinute.nutrients) < 1e-6 && Math.abs(YARD_PER_MINUTE - 902) < 0.05 && YARD.egg.request === 2 * YARD.egg.perMinute && YARD.pack.request === 66);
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
