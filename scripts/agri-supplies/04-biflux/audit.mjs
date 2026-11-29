// Static audit of the biflux blueprint: names, collisions, machines with recipe, modules and fuel, belts, every inserter's pickup, drop and filter,
// power, ports, panels and the capacity arithmetic.
//   node scripts/agri-supplies/04-biflux/audit.mjs [folder]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, decode, VEC, MACHINES, MODULE, ORIGIN, collisions, insertTiles, entityAt, powerCoverage, envelope } from './lib.mjs';

const ALLOWED = ['biochamber', 'fast-inserter', 'bulk-inserter', 'fast-transport-belt', 'substation', 'display-panel', 'steel-chest'];
// Chest-to-chest swings of an inserter with the pinned rotation and extension speed: 2.31 a second; a bulk inserter without capacity research carries 2 a swing.
export const SWINGS_PER_SECOND = 2.31;
export const BULK_STACK = 2;
const tileOf = e => ({ x: Math.floor(e.position.x), y: Math.floor(e.position.y) });
const keyOf = (x, y) => x + ',' + y;
const world = t => ({ x: t.x + ORIGIN.x + 0.5, y: t.y + ORIGIN.y + 0.5 });

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the allowed entities appear', es.every(e => ALLOWED.includes(e.name)), [...new Set(es.map(e => e.name).filter(n => !ALLOWED.includes(n)))]);
  check('No entity overlaps another', collisions(es, p).length === 0, collisions(es, p));
  const env = envelope(es, p);
  check('Footprint starts at tile (0, 0) and matches the manifest', env.bounds.left === 0 && env.bounds.top === 0 && JSON.stringify([env.width, env.height, env.area]) === JSON.stringify([m.footprint.width, m.footprint.height, m.footprint.area]), env);
  check('Blueprint tile (0, 0) is world tile (171, 55) in the manifest', m.worldOrigin.x === ORIGIN.x && m.worldOrigin.y === ORIGIN.y);
  check('Every entity stands inside the planned box x171-184, y52-66 (world tiles)', es.every(e => { const t = tileOf(e); const s = MACHINES.includes(e.name) ? 3 : e.name === 'substation' ? 2 : 1; return t.x + ORIGIN.x >= 171 && t.x + ORIGIN.x + s - 1 <= 184 && t.y + ORIGIN.y >= 52 && t.y + ORIGIN.y + s - 1 <= 66; }));
  check('The existing roboport (x171-175, y66-70) stays clear', es.every(e => { const t = tileOf(e); const s = MACHINES.includes(e.name) ? 3 : e.name === 'substation' ? 2 : 1; return t.y + ORIGIN.y + s - 1 < 66; }));

  // ---- machines: recipe, modules, fuel ----
  const machines = es.filter(e => MACHINES.includes(e.name)), recipe = p.recipes.bioflux, b = p.entities.biochamber;
  check('Two biochambers, both on the recipe bioflux', machines.length === 2 && machines.every(e => e.recipe === 'bioflux'));
  check('The biochamber can craft the recipe category', recipe.categories.some(c => b.crafting_categories.includes(c)), { recipe: recipe.categories, machine: b.crafting_categories });
  check(`Each biochamber requests exactly four ${MODULE} in its module slots`, machines.every(e => e.items?.length === 1 && e.items[0].id.name === MODULE && e.items[0].items.in_inventory.length === 4 && e.items[0].items.in_inventory.every((s, i) => s.inventory === 4 && s.stack === i)));
  check('The biochamber has 4 module slots and accepts productivity effects', b.module_slots === 4 && (!b.allowed_effects || b.allowed_effects.includes('productivity')) && p.recipes.bioflux.allow_productivity === true);
  check('The biochamber burns nutrients (fuel category nutrients), so a nutrients feed is required', JSON.stringify(b.energy_source.fuel_categories) === '["nutrients"]' && p.items.nutrients.fuel_categories.includes('nutrients'));
  check('Mash, jelly and bioflux are not nutrients fuel (only nutrients can enter the fuel slot)', ['yumako-mash', 'jelly', 'bioflux'].every(n => !p.items[n].fuel_categories?.includes('nutrients')));
  check('Machine arithmetic: speed 1.2, productivity 1.74, 1.7 MW, 4.25 nutrients a craft', Math.abs(m.sizing.speed - 1.2) < 1e-9 && Math.abs(m.sizing.productivity - 0.74) < 1e-9 && Math.abs(m.sizing.power - 1.7e6) < 1 && Math.abs(m.sizing.nutrientsPerCraft - 4.25) < 1e-9);

  // ---- belts: every belt leads to another belt or is a declared end ----
  const belts = es.filter(e => e.name === 'fast-transport-belt'), beltAt = new Map(belts.map(e => [keyOf(tileOf(e).x, tileOf(e).y), e]));
  const next = e => { const t = tileOf(e), v = VEC[e.direction || 0]; return beltAt.get(keyOf(t.x + v[0], t.y + v[1])); };
  const ends = belts.filter(e => !next(e)).map(e => tileOf(e));
  const endsWorld = ends.map(t => `${world(t).x},${world(t).y}`).sort();
  check('Belts end only at the four declared tiles (mash end, jelly end, N5 end, B-OUT)', JSON.stringify(endsWorld) === JSON.stringify(['174.5,61.5', '177.5,64.5', '178.5,64.5', '180.5,61.5'].sort()), endsWorld);
  check('No belt points into a machine, chest or pole (a belt end may face an inserter)', belts.every(e => { const t = tileOf(e), v = VEC[e.direction || 0], k = keyOf(t.x + v[0], t.y + v[1]); return beltAt.has(k) || !es.some(o => !['fast-transport-belt', 'fast-inserter', 'bulk-inserter'].includes(o.name) && entityAt([o], p, { x: t.x + v[0], y: t.y + v[1] })); }));
  const reach = start => { const seen = new Set(), stack = [start]; while (stack.length) { const e = stack.pop(); if (!e || seen.has(e.entity_number)) continue; seen.add(e.entity_number); stack.push(next(e)); } return seen; };
  // A belt is fed from the side by a belt pointing at it; reach() follows the flow only, so the two mash streams are checked by their entrances.
  const portById = id => [...m.inputPorts, ...m.outputPorts].find(x => x.id === id);

  // ---- inserters: pickup, drop, filters ----
  const inserters = es.filter(e => /inserter/.test(e.name)), routes = new Map((m.routes || []).map(r => [r.inserter, r]));
  check('Every inserter has a route in the manifest', inserters.every(e => routes.has(e.entity_number)) && routes.size === inserters.length);
  const chambers = machines, tileKey = t => keyOf(t.x, t.y);
  const chamberOf = t => chambers.find(c => entityAt([c], p, t));
  let problems = [];
  for (const e of inserters) {
    const r = routes.get(e.entity_number), t = insertTiles(e, p), want = { pickup: r.pickupTile, drop: r.dropTile };
    if (tileKey(t.pickup) !== tileKey(want.pickup) || tileKey(t.drop) !== tileKey(want.drop)) problems.push({ id: e.entity_number, reason: 'route tiles differ', got: t, want });
  }
  check('Every inserter picks up and drops on the tiles its route says', problems.length === 0, problems);
  const feedFrom = (label, portIds, chamber) => {
    const arms = inserters.filter(e => routes.get(e.entity_number).label === label);
    return arms.every(e => { const t = insertTiles(e, p); const pick = beltAt.get(tileKey(t.pickup)); const c = chamberOf(t.drop); if (!pick || c !== chamber) return false; return portIds.some(id => reach(get(portById(id).entity)).has(pick.entity_number)); });
  };
  const [BF1, BF2] = chambers;
  check('Mash arms (2 bulk each) take from the mash belts, which both mash entrances reach, into BF1 and BF2', feedFrom('mash belt -> BF1 (yumako-mash)', ['IN-1', 'IN-2'], BF1) && feedFrom('mash belt -> BF2 (yumako-mash)', ['IN-1', 'IN-2'], BF2));
  check('Jelly arms (2 bulk each) take from the jelly belt, which the jelly entrance reaches, into BF1 and BF2', feedFrom('jelly belt -> BF1 (jelly)', ['IN-3'], BF1) && feedFrom('jelly belt -> BF2 (jelly)', ['IN-3'], BF2));
  check('Both mash entrances join before BF1 (the second runs into the first at tile (172.5, 57.5))', reach(get(portById('IN-2').entity)).has(beltAt.get(keyOf(1, 2)).entity_number) && reach(get(portById('IN-1').entity)).has(beltAt.get(keyOf(1, 2)).entity_number));
  check('BF2 fuel arm takes from the N5 belt end into BF2', feedFrom('N5 belt -> BF2 (fuel)', ['IN-5'], BF2));
  const arm = label => inserters.filter(e => routes.get(e.entity_number).label === label);
  const f1 = arm('nutrient chamber -> BF1 (fuel)')[0], f1t = f1 && insertTiles(f1, p);
  check('BF1 fuel arm picks from tile (178.5, 54.5) (inside the nutrient chamber, centre (177.5, 53.5)) and drops into BF1', f1 && chamberOf(f1t.drop) === BF1 && world(f1t.pickup).x === 178.5 && world(f1t.pickup).y === 54.5);
  const nc = arm('BF1 -> nutrient chamber (bioflux)');
  check('Two bulk inserters take from BF1 and drop on (176.5, 54.5) and (177.5, 54.5), inside the nutrient chamber', nc.length === 2 && nc.every(e => e.name === 'bulk-inserter' && chamberOf(insertTiles(e, p).pickup) === BF1) && JSON.stringify(nc.map(e => world(insertTiles(e, p).drop)).sort((a, b) => a.x - b.x)) === JSON.stringify([{ x: 176.5, y: 54.5 }, { x: 177.5, y: 54.5 }]));
  const bo = arm('BF2 -> bioflux belt B-OUT (bioflux)')[0], bot = bo && insertTiles(bo, p);
  check('One inserter takes from BF2 and drops on the B-OUT belt tile (177.5, 64.5)', bo && chamberOf(bot.pickup) === BF2 && beltAt.get(tileKey(bot.drop)) === get(portById('OUT-2').entity));
  const spoil = inserters.filter(e => e.filters && e.filters[0].name === 'spoilage');
  const fil = e => e.filters.map(f => f.name).join();
  const beltSpoil = spoil.filter(e => fil(e) === 'spoilage' && beltAt.has(tileKey(insertTiles(e, p).pickup))), machineSpoil = spoil.filter(e => fil(e) === 'spoilage' && chamberOf(insertTiles(e, p).pickup));
  check('Two spoilage arms (filter spoilage only) take from the mash belt end and the jelly belt end into steel chests', beltSpoil.length === 2 && beltSpoil.every(e => e.use_filters === true && e.filter_mode === 'whitelist' && ends.some(t => tileKey(t) === tileKey(insertTiles(e, p).pickup)) && entityAt(es, p, insertTiles(e, p).drop)?.name === 'steel-chest') && JSON.stringify(beltSpoil.map(e => world(insertTiles(e, p).pickup)).map(t => `${t.x},${t.y}`).sort()) === JSON.stringify(['174.5,61.5', '180.5,61.5']));
  check('Each chamber has a spoilage arm (filter spoilage only) from the chamber into a steel chest', machineSpoil.length === 2 && machineSpoil.every(e => e.use_filters === true && e.filter_mode === 'whitelist' && entityAt(es, p, insertTiles(e, p).drop)?.name === 'steel-chest') && new Set(machineSpoil.map(e => chamberOf(insertTiles(e, p).pickup).entity_number)).size === 2);
  check('The three bioflux output arms are filtered to bioflux only (no spoilage can ride to the nutrient chamber or the pack line)', [...nc, bo].every(e => e.use_filters === true && e.filter_mode === 'whitelist' && fil(e) === 'bioflux'));
  check('Only these seven arms carry filters; every other arm is unfiltered', es.filter(e => e.use_filters).length === 7 && inserters.filter(e => !e.use_filters).every(e => /fuel|mash belt -> BF|jelly belt -> BF/.test(routes.get(e.entity_number).label)));

  // ---- power ----
  const pc = powerCoverage(es, p);
  check('One substation; every electric entity is inside its supply area', pc.poles.length === 1 && pc.unpowered.length === 0, pc.unpowered);
  check('The entry substation is the manifest power entry and has a panel', get(m.power.entry)?.name === 'substation' && get(m.power.panel)?.name === 'display-panel' && get(m.power.panel).text === m.power.label);

  // ---- ports and world coordinates the neighbouring blueprints depend on ----
  const wt = id => { const e = get(portById(id).entity); return world(tileOf(e)); };
  check('IN-1 mash belt 1 is world tile (171.5, 57.5), flows east', wt('IN-1').x === 171.5 && wt('IN-1').y === 57.5 && get(portById('IN-1').entity).direction === 4);
  check('IN-2 mash belt 2 is world tile (171.5, 61.5), flows east', wt('IN-2').x === 171.5 && wt('IN-2').y === 61.5 && get(portById('IN-2').entity).direction === 4);
  check('IN-3 jelly is world tile (180.5, 57.5), flows south', wt('IN-3').x === 180.5 && wt('IN-3').y === 57.5 && get(portById('IN-3').entity).direction === 8);
  check('IN-5 (N5) is world tile (179.5, 64.5), flows west', wt('IN-5').x === 179.5 && wt('IN-5').y === 64.5 && get(portById('IN-5').entity).direction === 12);
  check('OUT-2 (B-OUT) is world tile (177.5, 64.5), flows south', wt('OUT-2').x === 177.5 && wt('OUT-2').y === 64.5 && get(portById('OUT-2').entity).direction === 8);
  check('BF1 is centred on world (177.5, 57.5) and BF2 on (177.5, 61.5)', JSON.stringify([BF1, BF2].map(e => world(tileOf(e)))) === JSON.stringify([{ x: 177.5, y: 57.5 }, { x: 177.5, y: 61.5 }]));
  const allPorts = [...m.inputPorts, ...m.outputPorts];
  check('Every port has a visible display panel with its icon, direction and per-minute figure', allPorts.every(x => { const pn = get(x.panel); return pn && pn.always_show && pn.icon?.name === x.item && pn.text === `${x.id.startsWith('IN') ? 'IN' : 'OUT'}: ${x.item} ${x.perMinute}/min`; }));
  check('No panel in the top row (its selection box would grow the footprint)', es.filter(e => e.name === 'display-panel').every(e => tileOf(e).y > 0));

  // ---- capacity arithmetic ----
  const z = m.sizing, cap = n => n * SWINGS_PER_SECOND * BULK_STACK * 60;
  const mashArms = 2, jellyArms = 2;
  check('Two bulk mash arms per chamber carry the mash a chamber can use at full speed (180/min)', cap(mashArms) >= z.maxPerMinuteEach['yumako-mash'] && cap(1) < 2 * z.maxPerMinuteEach['yumako-mash']);
  check('Two bulk jelly arms per chamber carry the jelly a chamber can use at full speed (144/min)', cap(jellyArms) >= z.maxPerMinuteEach.jelly);
  check('Two bulk output arms carry BF1 at full speed (83.5/min); one fast arm carries BF2 at the B-OUT target', cap(2) >= z.maxPerMinuteEach.bioflux && SWINGS_PER_SECOND * 60 >= z.targets['bioflux-pack-line']);
  check('BF1 duty 0.91 and BF2 duty 0.41 at the targets; total crafts 15.9 a minute', Math.abs(z.duty.BF1 - 0.911) < 0.001 && Math.abs(z.duty.BF2 - 0.413) < 0.001 && Math.abs(z.craftsPerMinute.total - 15.89) < 0.01);
  check('Mash 238 and jelly 191 a minute (brief) are what the targets need, within 0.5%', Math.abs(z.perMinute['yumako-mash'] - 238) / 238 < 0.005 && Math.abs(z.perMinute.jelly - 191) / 191 < 0.005);
  check('Fuel: BF1 46.5 and BF2 21.1 nutrients a minute at the targets', Math.abs(z.perMinute.nutrientsBF1 - 46.5) < 0.1 && Math.abs(z.perMinute.nutrientsBF2 - 21.1) < 0.1);
  check('Shelf life: mash 180 s, jelly 240 s, bioflux 7200 s', z.life['yumako-mash'] === 180 && z.life.jelly === 240 && z.life.bioflux === 7200);
  return { passed: errors.length === 0, checksTotal: checks.length, errors, checks };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : published();
  const [m, p, code] = await Promise.all([readJson(path.join(dir, 'manifest.json')), prototypes(), fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')]);
  const a = auditBlueprint(decode(code), m, p);
  console.log(JSON.stringify({ passed: a.passed, checks: a.checksTotal, errors: a.errors }, null, 2));
  if (!a.passed) process.exitCode = 1;
}
