// Static audit of the biflux blueprint (revision 6, belt-free): names, collisions, machines with recipe, modules and fuel, requester chests and their
// requests, provider chests, every inserter's pickup, drop and filter, the PB cap circuit, power, ports, panels and the capacity arithmetic.
//   node scripts/agri-supplies/rev6/04-biflux/audit.mjs [folder]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, decode, allWires, MACHINES, MODULE, ORIGIN, collisions, insertTiles, entityAt, powerCoverage, envelope } from './lib.mjs';

const ALLOWED = ['biochamber', 'fast-inserter', 'bulk-inserter', 'substation', 'display-panel', 'requester-chest', 'passive-provider-chest'];
// Chest-to-chest swings of an inserter with the pinned rotation and extension speed: 2.31 a second; a bulk inserter without capacity research carries 2 a swing.
export const SWINGS_PER_SECOND = 2.31;
export const BULK_STACK = 2;
const tileOf = e => ({ x: Math.floor(e.position.x), y: Math.floor(e.position.y) });
const keyOf = (x, y) => x + ',' + y;
const world = t => ({ x: t.x + ORIGIN.x + 0.5, y: t.y + ORIGIN.y + 0.5 });
const sizeOf = e => MACHINES.includes(e.name) ? 3 : e.name === 'substation' ? 2 : 1;
// The brief's coordinates (world tile centres).
const BRIEF = { 'RQ-M1': [174.5, 55.5], 'RQ-J1': [174.5, 57.5], 'RQ-N4': [177.5, 53.5], 'RQ-M2': [174.5, 60.5], 'RQ-J2': [174.5, 62.5], 'RQ-N5': [177.5, 64.5], PB: [180.5, 61.5] };

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the allowed entities appear, and no belt, splitter, underground, pipe or beacon', es.every(e => ALLOWED.includes(e.name)) && !es.some(e => /belt|splitter|underground|pipe|beacon/.test(e.name)), [...new Set(es.map(e => e.name).filter(n => !ALLOWED.includes(n)))]);
  check('No entity overlaps another', collisions(es, p).length === 0, collisions(es, p));
  const env = envelope(es, p);
  check('Footprint starts at tile (0, 0) and matches the manifest', env.bounds.left === 0 && env.bounds.top === 0 && JSON.stringify([env.width, env.height, env.area]) === JSON.stringify([m.footprint.width, m.footprint.height, m.footprint.area]), env);
  check('Blueprint tile (0, 0) is world tile (172, 53) in the manifest', m.worldOrigin.x === ORIGIN.x && m.worldOrigin.y === ORIGIN.y);
  check('Every entity stands inside the cleared area x165-195, y50-72 (world tiles)', es.every(e => { const t = tileOf(e), s = sizeOf(e); return t.x + ORIGIN.x >= 165 && t.x + ORIGIN.x + s - 1 <= 195 && t.y + ORIGIN.y >= 50 && t.y + ORIGIN.y + s - 1 <= 72; }));
  check('The existing roboport (x171-175, y66-70) stays clear', es.every(e => { const t = tileOf(e), s = sizeOf(e); return t.y + ORIGIN.y + s - 1 < 66; }));
  check('Every chest stands inside the roboport logistic area (x148-198, y43-93, so y <= 92.5)', es.filter(e => /chest/.test(e.name)).every(e => { const w = world(tileOf(e)); return w.x >= 148 && w.x <= 198 && w.y >= 43 && w.y <= 92.5; }));

  // ---- machines: recipe, modules, fuel ----
  const machines = es.filter(e => MACHINES.includes(e.name)), recipe = p.recipes.bioflux, b = p.entities.biochamber;
  check('Two biochambers, both on the recipe bioflux', machines.length === 2 && machines.every(e => e.recipe === 'bioflux'));
  check('The biochamber can craft the recipe category', recipe.categories.some(c => b.crafting_categories.includes(c)), { recipe: recipe.categories, machine: b.crafting_categories });
  check(`Each biochamber requests exactly four ${MODULE} in its module slots`, machines.every(e => e.items?.length === 1 && e.items[0].id.name === MODULE && e.items[0].items.in_inventory.length === 4 && e.items[0].items.in_inventory.every((s, i) => s.inventory === 4 && s.stack === i)));
  check('The biochamber has 4 module slots and accepts productivity effects', b.module_slots === 4 && (!b.allowed_effects || b.allowed_effects.includes('productivity')) && p.recipes.bioflux.allow_productivity === true);
  check('The biochamber burns nutrients (fuel category nutrients), so a nutrients feed is required', JSON.stringify(b.energy_source.fuel_categories) === '["nutrients"]' && p.items.nutrients.fuel_categories.includes('nutrients'));
  check('Mash, jelly and bioflux are not nutrients fuel (only nutrients can enter the fuel slot)', ['yumako-mash', 'jelly', 'bioflux'].every(n => !p.items[n].fuel_categories?.includes('nutrients')));
  check('Machine arithmetic: speed 1.2, productivity 1.74, 1.7 MW, 4.25 nutrients a craft', Math.abs(m.sizing.speed - 1.2) < 1e-9 && Math.abs(m.sizing.productivity - 0.74) < 1e-9 && Math.abs(m.sizing.power - 1.7e6) < 1 && Math.abs(m.sizing.nutrientsPerCraft - 4.25) < 1e-9);
  const [BF1, BF2] = machines;
  const wt = e => world(tileOf(e));
  check('BF1 is centred on world (177.5, 56.5) and BF2 on (177.5, 61.5)', JSON.stringify([BF1, BF2].map(e => wt(e))) === JSON.stringify([{ x: 177.5, y: 56.5 }, { x: 177.5, y: 61.5 }]));

  // ---- chests: six requesters with their requests, seven providers ----
  const requesters = es.filter(e => e.name === 'requester-chest'), providers = es.filter(e => e.name === 'passive-provider-chest');
  check('Six requester chests and seven passive provider chests (PB and six spoilage out)', requesters.length === 6 && providers.length === 7);
  const reqOf = e => e.request_filters?.sections?.length === 1 && e.request_filters.sections[0].filters.length === 1 ? e.request_filters.sections[0].filters[0] : null;
  const portOf = id => m.inputPorts.find(x => x.chest === id);
  const chestAt = id => es.find(e => e.entity_number === portOf(id)?.entity);
  const wantReq = { 'RQ-M1': ['yumako-mash', 100], 'RQ-J1': ['jelly', 100], 'RQ-N4': ['nutrients', 93], 'RQ-M2': ['yumako-mash', 100], 'RQ-J2': ['jelly', 100], 'RQ-N5': ['nutrients', 42] };
  const briefReq = { 'RQ-M1': 327, 'RQ-J1': 262, 'RQ-N4': 93, 'RQ-M2': 149, 'RQ-J2': 119, 'RQ-N5': 42 };
  check('Each requester stands on the brief\'s tile and asks for exactly its item and amount (one section, one filter, normal quality, =)', Object.entries(wantReq).every(([id, [item, n]]) => { const e = chestAt(id), r = e && reqOf(e); return e && r && r.name === item && r.count === n && r.quality === 'normal' && r.comparator === '=' && r.type === 'item' && wt(e).x === BRIEF[id][0] && wt(e).y === BRIEF[id][1]; }), Object.fromEntries(Object.keys(wantReq).map(id => [id, chestAt(id) && reqOf(chestAt(id))])));
  const z = m.sizing, stack = z.stack;
  check('The brief\'s two-minute figures are what the manifest records as the brief\'s, each within 1% of 2 x the chamber\'s demand (327 against 2 x 164.0 = 328.0 for RQ-M1)', Object.entries(briefReq).every(([id, n]) => m.requests.find(q => q.chest === id).brief === n && Math.abs(n - 2 * z.demandPerMinute[id]) / (2 * z.demandPerMinute[id]) < 0.01), Object.fromEntries(Object.entries(briefReq).map(([id, n]) => [id, { brief: n, twoMinutes: +(2 * z.demandPerMinute[id]).toFixed(1) }])));
  check('Every request is at most ONE stack (native finding: a second stack in a requester is dead stock that spoils); each is the lesser of the brief\'s amount and the stack', Object.entries(wantReq).every(([id, [item, n]]) => n <= stack[item] && n === Math.min(briefReq[id], stack[item])));
  check('One stack of mash or jelly still covers the chamber for 36 s or more at the target (robot trips are 5 to 13 s), nutrients for over a minute', Object.entries(wantReq).every(([id, [item, n]]) => n / (z.demandPerMinute[id] / 60) >= (item === 'nutrients' ? 60 : 36)), Object.fromEntries(Object.entries(wantReq).map(([id, [, n]]) => [id, +(n / (z.demandPerMinute[id] / 60)).toFixed(0) + ' s'])));
  check('The stock turns over inside the shelf life: mash 180 s, jelly 240 s, nutrients 300 s, each requester holds less than its shelf life of demand', z.life['yumako-mash'] === 180 && z.life.jelly === 240 && z.life.nutrients === 300 && Object.entries(wantReq).every(([id, [item, n]]) => n / (z.demandPerMinute[id] / 60) < z.life[item]));
  const pbE = es.find(e => e.entity_number === m.outputPorts.find(x => x.id === 'OUT-2').entity);
  check('PB is a passive provider chest on world tile (180.5, 61.5)', pbE.name === 'passive-provider-chest' && wt(pbE).x === 180.5 && wt(pbE).y === 61.5);
  check('Chests carry no request, bar or filter other than the six requests', es.filter(e => /chest/.test(e.name)).every(e => e.name === 'requester-chest' || (!e.request_filters && e.bar === undefined && !e.filters)));

  // ---- inserters: pickup, drop, filters ----
  const inserters = es.filter(e => /inserter/.test(e.name)), routes = new Map((m.routes || []).map(r => [r.inserter, r]));
  check('Every inserter has a route in the manifest', inserters.every(e => routes.has(e.entity_number)) && routes.size === inserters.length);
  const tileKey = t => keyOf(t.x, t.y), chamberOf = t => machines.find(c => entityAt([c], p, t));
  const problems = [];
  for (const e of inserters) {
    const r = routes.get(e.entity_number), t = insertTiles(e, p), want = { pickup: r.pickupTile, drop: r.dropTile };
    if (tileKey(t.pickup) !== tileKey(want.pickup) || tileKey(t.drop) !== tileKey(want.drop)) problems.push({ id: e.entity_number, reason: 'route tiles differ', got: t, want });
  }
  check('Every inserter picks up and drops on the tiles its route says', problems.length === 0, problems);
  const arm = label => inserters.filter(e => routes.get(e.entity_number).label === label);
  const chamberFeed = (label, chest, chamber, kind) => { const a = arm(label); return a.length === 1 && a[0].name === kind && !a[0].use_filters && entityAt(es, p, insertTiles(a[0], p).pickup) === chestAt(chest) && chamberOf(insertTiles(a[0], p).drop) === chamber; };
  check('Each requester has one feed inserter on its chamber face: mash and jelly a bulk inserter, nutrients a fast inserter, unfiltered', chamberFeed('RQ-M1 -> BF1 (yumako-mash)', 'RQ-M1', BF1, 'bulk-inserter') && chamberFeed('RQ-J1 -> BF1 (jelly)', 'RQ-J1', BF1, 'bulk-inserter') && chamberFeed('RQ-M2 -> BF2 (yumako-mash)', 'RQ-M2', BF2, 'bulk-inserter') && chamberFeed('RQ-J2 -> BF2 (jelly)', 'RQ-J2', BF2, 'bulk-inserter') && chamberFeed('RQ-N4 -> BF1 (fuel)', 'RQ-N4', BF1, 'fast-inserter') && chamberFeed('RQ-N5 -> BF2 (fuel)', 'RQ-N5', BF2, 'fast-inserter'));
  check('Each mash and jelly requester is touched by exactly two inserters (feed and spoilage arm), each nutrients requester by exactly one', requesters.every(r => { const t = tileOf(r); const touching = inserters.filter(i => { const it = insertTiles(i, p); return tileKey(it.pickup) === tileKey(t) || tileKey(it.drop) === tileKey(t); }); const id = m.inputPorts.find(x => x.entity === r.entity_number).chest; return touching.length === (/RQ-N/.test(id) ? 1 : 2); }));
  const fil = e => e.filters.map(f => f.name).join();
  const spoilArms = inserters.filter(e => e.filters && fil(e) === 'spoilage');
  const fromRequester = spoilArms.filter(e => requesters.includes(entityAt(es, p, insertTiles(e, p).pickup)));
  check('Six spoilage arms (whitelist, spoilage only): four from the mash and jelly requesters and two from the chambers, each into a passive provider chest', spoilArms.length === 6 && spoilArms.every(e => e.use_filters === true && e.filter_mode === 'whitelist' && e.filters.length === 1 && entityAt(es, p, insertTiles(e, p).drop)?.name === 'passive-provider-chest') && fromRequester.length === 4 && spoilArms.filter(e => chamberOf(insertTiles(e, p).pickup)).length === 2);
  check('The four requester spoilage arms pick from RQ-M1, RQ-J1, RQ-M2, RQ-J2 (not from the nutrient requesters)', JSON.stringify(fromRequester.map(e => routes.get(e.entity_number).label.split(' ')[0]).sort()) === JSON.stringify(['RQ-J1', 'RQ-J2', 'RQ-M1', 'RQ-M2']));
  const nc = arm('BF1 -> nutrient chamber NC (bioflux)');
  check('Two bulk inserters take from BF1 and drop on world tiles (180.5, 55.5) and (180.5, 57.5), inside the nutrient chamber NC (centre (181.5, 56.5))', nc.length === 2 && nc.every(e => e.name === 'bulk-inserter' && chamberOf(insertTiles(e, p).pickup) === BF1) && JSON.stringify(nc.map(e => world(insertTiles(e, p).drop)).sort((a, b) => a.y - b.y)) === JSON.stringify([{ x: 180.5, y: 55.5 }, { x: 180.5, y: 57.5 }]));
  const pbArm = arm(`BF2 -> provider PB (bioflux, enabled while PB holds fewer than ${m.sizing.pbCap})`)[0];
  check('One fast inserter takes from BF2 and drops into PB', pbArm && pbArm.name === 'fast-inserter' && chamberOf(insertTiles(pbArm, p).pickup) === BF2 && entityAt(es, p, insertTiles(pbArm, p).drop) === pbE);
  check('The three bioflux arms are filtered to bioflux only (no spoilage can ride into NC or PB)', [...nc, pbArm].every(e => e.use_filters === true && e.filter_mode === 'whitelist' && fil(e) === 'bioflux'));
  check('Only these nine arms carry filters; the six feed arms are unfiltered', es.filter(e => e.use_filters).length === 9 && inserters.filter(e => !e.use_filters).length === 6);
  const cond = pbArm?.control_behavior?.circuit_condition;
  check(`PB cap: the arm is enabled while bioflux < ${m.sizing.pbCap} (condition on the contents PB reports on a red wire between PB and the arm), and no other entity has a circuit condition`, pbArm && pbArm.control_behavior.circuit_enabled === true && cond.first_signal.name === 'bioflux' && cond.first_signal.type === 'item' && cond.comparator === '<' && cond.constant === m.sizing.pbCap && JSON.stringify(allWires(bp)) === JSON.stringify([[pbArm.entity_number, 1, pbE.entity_number, 1]]) && es.filter(e => e.control_behavior).length === 1);

  // ---- power ----
  const pc = powerCoverage(es, p);
  check('One substation; every electric entity is inside its supply area', pc.poles.length === 1 && pc.unpowered.length === 0, pc.unpowered);
  check('The entry substation is the manifest power entry and has a panel', get(m.power.entry)?.name === 'substation' && get(m.power.panel)?.name === 'display-panel' && get(m.power.panel).text === m.power.label);

  // ---- ports and world coordinates the neighbouring blueprints depend on ----
  const allPorts = [...m.inputPorts, ...m.outputPorts, ...m.spoilagePorts];
  check('The six IN ports are the requesters on the brief\'s tiles; OUT-2 is PB on its tile; OUT-1 is the pair of bulk inserters', m.inputPorts.length === 6 && m.inputPorts.every(x => { const e = get(x.entity); return e.name === 'requester-chest' && wt(e).x === BRIEF[x.chest][0] && wt(e).y === BRIEF[x.chest][1] && x.worldTile.x === BRIEF[x.chest][0] && x.worldTile.y === BRIEF[x.chest][1]; }) && m.outputPorts[1].worldTile.x === 180.5 && m.outputPorts[1].worldTile.y === 61.5 && m.outputPorts[0].kind === 'direct' && m.outputPorts[0].entities.length === 2);
  check('Every port has a visible display panel with its icon and text', allPorts.every(x => { const pn = get(x.panel); return pn && pn.always_show && pn.text === x.label && pn.icon?.type === 'item'; }));
  check('Every IN and OUT panel text carries its per-minute figure; every panel stands within two tiles of its port', allPorts.every(x => { const pn = get(x.panel), port = get(x.entity); return Math.hypot(pn.position.x - port.position.x, pn.position.y - port.position.y) <= 2.3; }) && [...m.inputPorts, ...m.outputPorts].every(x => x.label.includes(String(x.perMinute) + '/min')));
  check('No panel in the top row or the bottom row (its selection box would grow the footprint)', es.filter(e => e.name === 'display-panel').every(e => tileOf(e).y > 0 && tileOf(e).y < env.height - 1));

  // ---- capacity arithmetic ----
  const cap = n => n * SWINGS_PER_SECOND * BULK_STACK * 60;
  check('One bulk inserter carries the mash (180/min) and the jelly (144/min) a chamber can use at full speed', cap(1) >= z.maxPerMinuteEach['yumako-mash'] && cap(1) >= z.maxPerMinuteEach.jelly, { oneBulk: cap(1) });
  check('One fast inserter carries the fuel a chamber burns at full speed (51/min)', SWINGS_PER_SECOND * 60 >= z.maxPerMinuteEach.nutrients);
  check('Two bulk arms carry BF1 at full speed (83.5/min) into NC; one fast arm carries the PB target (34.5/min)', cap(2) >= z.maxPerMinuteEach.bioflux && SWINGS_PER_SECOND * 60 >= z.targets['bioflux-pack-line']);
  check('BF1 duty 0.91 and BF2 duty 0.41 at the targets; total crafts 15.9 a minute', Math.abs(z.duty.BF1 - 0.911) < 0.001 && Math.abs(z.duty.BF2 - 0.413) < 0.001 && Math.abs(z.craftsPerMinute.total - 15.89) < 0.01);
  check('Mash 238 and jelly 191 a minute (brief) are what the targets need, within 0.5%', Math.abs(z.perMinute['yumako-mash'] - 238) / 238 < 0.005 && Math.abs(z.perMinute.jelly - 191) / 191 < 0.005);
  check('Fuel: BF1 46.5 and BF2 21.1 nutrients a minute at the targets', Math.abs(z.perMinute.nutrientsBF1 - 46.5) < 0.1 && Math.abs(z.perMinute.nutrientsBF2 - 21.1) < 0.1);
  check('Shelf life: mash 180 s, jelly 240 s, bioflux 7200 s', z.life['yumako-mash'] === 180 && z.life.jelly === 240 && z.life.bioflux === 7200);
  check('Robots: speed 4 = 8.25 tiles a second and storage 2 = payload 3 from the pinned technologies', Math.abs(z.robots.tilesPerSecond - 8.25) < 1e-9 && z.robots.payload === 3);
  check('Closure includes the robots research (worker-robots-speed-4, worker-robots-storage-2) and the chests', ['worker-robots-speed-4', 'worker-robots-storage-2'].every(n => m.technologyClosure.includes(n)) && m.requirements.some(r => r.recipe === 'requester-chest'));
  return { passed: errors.length === 0, checksTotal: checks.length, errors, checks };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : published();
  const [m, p, code] = await Promise.all([readJson(path.join(dir, 'manifest.json')), prototypes(), fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')]);
  const a = auditBlueprint(decode(code), m, p);
  console.log(JSON.stringify({ passed: a.passed, checks: a.checksTotal, errors: a.errors }, null, 2));
  if (!a.passed) process.exitCode = 1;
}
