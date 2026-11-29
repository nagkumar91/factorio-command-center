// Static audit of the yumako processing blueprint (brief 2): names, collisions, the machines, their recipe, modules and fuel, belts, every inserter's
// pickup, drop and filter, power, ports (including their world coordinates), panels and the capacity arithmetic.
//   node scripts/agri-supplies/02-yumako-processing/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, E, S, MACHINES, collisions, insertTiles, entityAt, powerCoverage, envelope, distance, box, intersects } from './lib.mjs';
import { ANCHOR, MODULE, MODULES, MODULE_INVENTORY, SEED_ARM_FILTER, MASH_ARM, ARMS_PER_CHAMBER } from './design.mjs';

const ALLOWED = ['biochamber', 'fast-inserter', 'bulk-inserter', 'transport-belt', 'medium-electric-pole', 'passive-provider-chest', 'display-panel'];
// A fast inserter with the pinned rotation speed and no stack bonus moves one item a swing; its published chest-to-chest rate is 2.31 swings a second.
// The native run measures the real rate; this is only the static floor.
export const ARM_PER_SECOND = 2.31;
const tileOf = e => ({ x: Math.floor(e.position.x), y: Math.floor(e.position.y) });
const keyOf = (x, y) => x + ',' + y;
// The brief's tile centres (world), the ports and entities it names.
export const BRIEF = {
  chambers: [{ x: 168.5, y: 57.5 }, { x: 168.5, y: 61.5 }],
  fruitBelt: { x: 165.5, rows: [55.5, 61.5] },
  fruitInserters: [{ x: 166.5, y: 57.5 }, { x: 166.5, y: 61.5 }],
  nutrientPorts: { N1: { x: 167.5, y: 54.5 }, N2: { x: 167.5, y: 64.5 } },
  nutrientInserters: [{ x: 167.5, y: 55.5 }, { x: 167.5, y: 63.5 }],
  mashPorts: { 'M-OUT-1': { x: 171.5, y: 57.5 }, 'M-OUT-2': { x: 171.5, y: 61.5 } },
  seedInserters: [{ x: 169.5, y: 55.5 }, { x: 169.5, y: 63.5 }],
  seedChests: [{ x: 169.5, y: 54.5 }, { x: 169.5, y: 64.5 }],
  roboportKeepClear: { left: 171, right: 175, top: 66, bottom: 70 },
  box: { left: 164, right: 175, top: 53, bottom: 66 },
};
const same = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities the brief allows: biochambers, fast inserters (input and seed arms), bulk inserters (the mash arms, only), yellow belts, medium poles, passive provider chests, display panels', es.every(e => ALLOWED.includes(e.name)) && es.filter(e => e.name === 'bulk-inserter').every(e => e.filters?.[0]?.name === 'yumako-mash'));
  check('No underground belt, pipe, splitter, loader, robot, beacon, circuit wire, tile, nonnormal quality or custom inserter reach', es.every(e => !/underground|pipe|splitter|loader|roboport|beacon/.test(e.name)) && es.every(e => !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.control_behavior && !e.wires && !e.override_stack_size) && !bp.tiles && !bp.wires);
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities, with its top-left tile at the anchor', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0 && m.anchor.x === ANCHOR.x && m.anchor.y === ANCHOR.y, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));
  const wb = { left: ANCHOR.x + env.bounds.left, right: ANCHOR.x + env.bounds.right, top: ANCHOR.y + env.bounds.top, bottom: ANCHOR.y + env.bounds.bottom };
  check('In world tiles the footprint lies inside the brief\'s box x164-175, y53-66 and clear of the roboport (171-175, 66-70)', wb.left >= BRIEF.box.left && wb.right <= BRIEF.box.right && wb.top >= BRIEF.box.top && wb.bottom <= BRIEF.box.bottom && !intersects(wb, BRIEF.roboportKeepClear), wb);
  const worldOf = e => ({ x: ANCHOR.x + e.position.x, y: ANCHOR.y + e.position.y });

  // ---- the machines -----------------------------------------------------------------------------------------------------
  const machines = es.filter(e => MACHINES.includes(e.name));
  check('Machines are exactly the manifest list (entity, name, recipe, direction)', JSON.stringify(machines.map(e => [e.entity_number, e.name, e.recipe, e.direction || 0])) === JSON.stringify(m.machines.map(x => [x.entity, x.name, x.recipe, x.direction])));
  check('Two biochambers on the fixed recipe yumako-processing, centred where the brief says (world (168.5, 57.5) and (168.5, 61.5)); the recipe is makeable in a biochamber', machines.length === 2 && machines.every(e => e.recipe === 'yumako-processing') && machines.every((e, i) => same(worldOf(e), BRIEF.chambers[i])) && p.recipes['yumako-processing'].categories.some(c => p.entities.biochamber.crafting_categories.includes(c)));
  const wantModules = JSON.stringify([{ id: { name: MODULE }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: MODULE_INVENTORY, stack })) } }]);
  check(`Each biochamber requests exactly ${MODULES} ${MODULE} (it has ${p.entities.biochamber.module_slots} slots, allows productivity, and the recipe allows productivity); no other entity carries items`, machines.every(e => JSON.stringify(e.items) === wantModules) && es.filter(e => !MACHINES.includes(e.name)).every(e => !e.items) && p.entities.biochamber.module_slots === MODULES && p.entities.biochamber.allowed_effects.includes('productivity') && p.recipes['yumako-processing'].allow_productivity === true);
  const z = m.sizing, r = p.recipes['yumako-processing'], b = p.entities.biochamber, mod = p.modules[MODULE];
  const productivity = b.effect_receiver.base_effect.productivity + MODULES * mod.effect.productivity, speed = b.crafting_speed * (1 + MODULES * mod.effect.speed);
  check('The brief\'s cell: productivity 1.74 (base 0.5 plus four modules), crafting speed 1.2, 1.7 MW = 0.85 nutrients a second while crafting', Math.abs(1 + productivity - 1.74) < 1e-9 && Math.abs(speed - 1.2) < 1e-9 && Math.abs(z.powerWatts - 1.7e6) < 1 && Math.abs(z.nutrientsPerSecondWhileCrafting - 0.85) < 1e-9, { productivity, speed, power: z.powerWatts });
  const crafts = 60 * speed / r.energy_required;
  check('One chamber alone can carry the target (case (c)): 68.5 fruit a minute <= 72; two chambers have 2.1 times the need', Math.abs(z.craftsPerMinuteEach - crafts) < 1e-9 && z.craftsPerMinuteEach >= m.targets.yumako && z.craftsPerMinuteEach * 2 >= m.targets.yumako, { craftsPerMinuteEach: crafts });
  check('Figures follow from the recipe: mash 2 x 1.74 = 3.48 and seeds 0.02 x 1.74 per craft; 68.5 fruit a minute give 238.4 mash, 2.38 seeds, 48.5 nutrients', Math.abs(z.perCraft['yumako-mash'] - 3.48) < 1e-9 && Math.abs(z.perCraft['yumako-seed'] - 0.0348) < 1e-9 && Math.abs(z.perMinute['yumako-mash'] - 238.38) < 0.01 && Math.abs(z.perMinute['yumako-seed'] - 2.3838) < 0.001 && Math.abs(z.perMinute.nutrients - 48.5) < 0.1, z.perMinute);
  check('The biochamber burns nutrients (its only fuel, so each fuel arm has a nutrients belt tile); yumako, mash and seeds are chemical fuel and cannot', b.energy_source.type === 'burner' && b.energy_source.fuel_categories.join() === 'nutrients' && p.items.nutrients.fuel_categories.join() === 'nutrients' && ['yumako', 'yumako-mash', 'yumako-seed'].every(n => !p.items[n].fuel_categories.includes('nutrients')) && m.inputPorts.filter(x => x.item === 'nutrients').length === 2);

  // ---- belts ---------------------------------------------------------------------------------------------------------
  const belts = es.filter(e => e.name === 'transport-belt'), at = new Map(belts.map(e => [keyOf(tileOf(e).x, tileOf(e).y), e]));
  const front = e => { const t = tileOf(e), v = VEC[e.direction || 0]; return at.get(keyOf(t.x + v[0], t.y + v[1])); };
  const feeders = e => belts.filter(o => front(o) === e);
  const trace = start => { const tiles = [start]; let cur = start; for (;;) { const nx = front(cur); if (!nx) return { tiles, end: 'open' }; if (tiles.includes(nx)) return { tiles, end: 'loop' }; tiles.push(nx); cur = nx; } };
  const heads = belts.filter(e => feeders(e).length === 0), lines = heads.map(h => ({ head: h, ...trace(h) }));
  check('Five separate belt lines and no belt outside them: the fruit column (7 tiles), two single nutrients tiles, two single mash tiles; no line joins another', lines.length === 5 && lines.every(l => l.end === 'open') && new Set(lines.flatMap(l => l.tiles.map(e => e.entity_number))).size === belts.length && JSON.stringify(lines.map(l => l.tiles.length).sort()) === '[1,1,1,1,7]', lines.map(l => [l.end, l.tiles.length]));
  const fruitLine = lines.find(l => l.tiles.length === 7);
  check('The mash tiles are the footprint\'s east column, flowing east, open ended', m.outputPorts.filter(x => x.item === 'yumako-mash').every(x => (get(x.entity).direction || 0) === E && tileOf(get(x.entity)).x === env.bounds.right - 1));
  check('The fruit belt is world x 165.5, y 55.5-61.5, flowing south, the first tile its head (brief 1 drops on y 55.5 and 57.5)', !!fruitLine && fruitLine.tiles.every((e, i) => (e.direction || 0) === S && same(worldOf(e), { x: BRIEF.fruitBelt.x, y: BRIEF.fruitBelt.rows[0] + i })) && get(m.inputPorts[0].entity) === fruitLine.head);
  
  // ---- inserters -----------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(rt => [rt.inserter, rt]));
  check('Every inserter has exactly one declared route; a fruit, a fuel, a seed and a mash arm for each chamber', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)) && inserters.length === 6 + 2 * ARMS_PER_CHAMBER);
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p), src = entityAt(es, p, pickup), dst = entityAt(es, p, drop);
    const okSrc = rt.sourceEntity ? src?.entity_number === rt.sourceEntity : rt.sourceBelts?.includes(src?.entity_number), okDst = rt.destEntity ? dst?.entity_number === rt.destEntity : rt.destBelts?.includes(dst?.entity_number);
    if (!okSrc || !okDst) problems.push({ inserter: e.entity_number, label: rt.label, pickup: src && [src.entity_number, src.name], drop: dst && [dst.entity_number, dst.name] });
  }
  check('Every inserter picks up from and drops onto exactly the entities of its route', problems.length === 0, problems);
  const armsOf = name => inserters.filter(e => e.filters?.[0]?.name === name);
  check('Input arms are where the brief puts them (fruit (166.5, 57.5), (166.5, 61.5); fuel (167.5, 55.5), (167.5, 63.5)) and carry no filter', [...BRIEF.fruitInserters, ...BRIEF.nutrientInserters].every(w => inserters.some(e => same(worldOf(e), w) && !e.use_filters && !e.filters)) && inserters.filter(e => !e.use_filters).length === 4);
  const seedOk = (w, i) => { const e = inserters.find(x => same(worldOf(x), w)), rt = e && byInserter.get(e.entity_number); return !!e && e.use_filters === true && e.filter_mode === 'whitelist' && JSON.stringify(e.filters.map(f => f.name)) === JSON.stringify(SEED_ARM_FILTER) && !!rt.destEntity && same(worldOf(get(rt.destEntity)), BRIEF.seedChests[i]); };
  check('Seed arms are the brief\'s (169.5, 55.5) and (169.5, 63.5): whitelist yumako-seed and spoilage, into the chests (169.5, 54.5) and (169.5, 64.5)', BRIEF.seedInserters.every(seedOk));
  const mashArms = armsOf('yumako-mash');
  check(`Mash arms: ${ARMS_PER_CHAMBER} bulk inserter a chamber on the east face (world x 170.5), whitelist filter yumako-mash only (nothing but mash leaves a chamber on the mash belt)`, mashArms.length === 2 * ARMS_PER_CHAMBER && mashArms.every(e => e.use_filters === true && e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].index === 1 && e.name === MASH_ARM && worldOf(e).x === 170.5 && p.entities[e.name].filter_count >= 2));
  // ---- chests --------------------------------------------------------------------------------------------------------
  const chests = es.filter(e => e.name === 'passive-provider-chest');
  check('Two passive provider chests (48 slots, seeds stack 10) at the brief\'s (169.5, 54.5) and (169.5, 64.5); no inserter takes from them', chests.length === 2 && chests.every((e, i) => same(worldOf(e), BRIEF.seedChests[i])) && p.entities['passive-provider-chest'].inventory_size === 48 && p.entities['passive-provider-chest'].logistic_mode === 'passive-provider' && inserters.every(e => !chests.includes(entityAt(es, p, insertTiles(e, p).pickup))));
  // ---- power -----------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every inserter is inside a medium pole\'s supply area (the biochambers burn nutrients and need no power)', cover.unpowered.length === 0 && cover.poles.length === 2, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, mp = p.entities['medium-electric-pole'];
  check('Two medium poles within wire reach of each other; one is the entry, labelled by its display panel; room outside for an external pole within wire reach', entry?.name === 'medium-electric-pole' && distance(cover.poles[0], cover.poles[1]) <= mp.maximum_wire_distance && get(m.power.panel)?.text === m.power.label && distance(entry, { position: ext }) <= mp.maximum_wire_distance && !es.some(e => intersects(box(e, p), { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 })) && JSON.stringify(m.power.poles) === JSON.stringify(cover.poles.map(e => e.entity_number)));
  // ---- ports, panels -----------------------------------------------------------------------------------------------------
  const ports = [...m.inputPorts, ...m.outputPorts], byId = Object.fromEntries(ports.map(x => [x.id, x]));
  check('Port world coordinates are the brief\'s: nutrients N1 (167.5, 54.5), N2 (167.5, 64.5); mash (171.5, 57.5), (171.5, 61.5); seed chests (169.5, 54.5), (169.5, 64.5); fruit belt head (165.5, 55.5)', same(byId.N1.world, BRIEF.nutrientPorts.N1) && same(byId.N2.world, BRIEF.nutrientPorts.N2) && same(byId['M-OUT-1'].world, BRIEF.mashPorts['M-OUT-1']) && same(byId['M-OUT-2'].world, BRIEF.mashPorts['M-OUT-2']) && same(byId['SEED-1'].world, BRIEF.seedChests[0]) && same(byId['SEED-2'].world, BRIEF.seedChests[1]) && same(byId['IN-FRUIT'].world, { x: 165.5, y: 55.5 }), ports.map(x => [x.id, x.world]));
  const inside1 = (e, t) => { const bx = box(e, p); return t.x + 0.5 > bx.left && t.x + 0.5 < bx.right && t.y + 0.5 > bx.top && t.y + 0.5 < bx.bottom; };
  const freeTile = t => !es.some(e => inside1(e, t)) && !intersects({ left: t.x, right: t.x + 1, top: t.y, bottom: t.y + 1 }, { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 });
  check('The mash ports face east and their outside contact tile is clear (brief 4 continues the belt there); the nutrients tiles have a free approach on the outside', ['M-OUT-1', 'M-OUT-2'].every(id => (get(byId[id].entity).direction || 0) === E && freeTile(byId[id].externalContact)) && freeTile(byId.N1.externalContact) && freeTile(byId.N2.externalContact));
  const panelOk = x => { const pn = get(x.panel); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.name === x.item && pn.icon.type === 'item' && pn.text === x.label && pn.text.startsWith(m.inputPorts.includes(x) ? 'IN: ' : 'OUT: ') && pn.text.endsWith(` ${x.perMinute}/min`) && distance(pn, get(x.entity)) <= 3.2; };
  check('Every port has a display panel with its item icon, "IN:"/"OUT:" text and the per-minute figure, within three tiles', ports.every(panelOk), ports.filter(x => !panelOk(x)).map(x => x.id));
  check('The port set is exactly: fruit and nutrients (N1, N2) in; mash (two belt tiles) and seeds (two chests) out; eight panels in all (seven ports and the power label)', JSON.stringify(m.inputPorts.map(x => x.item)) === '["yumako","nutrients","nutrients"]' && JSON.stringify(m.outputPorts.map(x => x.item)) === '["yumako-mash","yumako-mash","yumako-seed","yumako-seed"]' && es.filter(e => e.name === 'display-panel').length === 8);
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
