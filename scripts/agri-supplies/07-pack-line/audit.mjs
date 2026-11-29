// Static audit of the agricultural pack line blueprint: names, collisions, the two belt lines (undergrounds paired, no leak between them), every
// inserter's pickup, drop and filter, the chest, the alarm lamp and its wire, power, ports, panels, keep-out tiles of the egg cell and the arithmetic.
//   node scripts/agri-supplies/07-pack-line/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, VEC, N, E, S, W, opposite, collisions, insertTiles, powerCoverage, envelope, distance, box, intersects } from './lib.mjs';
import { NEIGHBOURS, ORIGIN, PACK_ARM_FILTER, FEED_ARM_FILTER } from './design.mjs';

const ALLOWED = ['fast-inserter', 'fast-transport-belt', 'fast-underground-belt', 'passive-provider-chest', 'small-lamp', 'substation', 'display-panel'];
// A fast inserter with the pinned rotation and extension speed and no stack bonus moves one item per swing (published chest-to-chest 2.31 a second).
export const ARM_PER_SECOND = 2.31;
const tileOf = e => ({ x: Math.floor(e.position.x), y: Math.floor(e.position.y) });
const keyOf = (x, y) => x + ',' + y;
const sameSet = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities the brief allows: red belts, red underground belts, fast inserters, one passive provider chest, one lamp, one substation, display panels', es.every(e => ALLOWED.includes(e.name)) && es.filter(e => e.name === 'passive-provider-chest').length === 1 && es.filter(e => e.name === 'small-lamp').length === 1 && es.filter(e => e.name === 'substation').length === 1);
  check('No splitter, loader, roboport, other chest or pole, and no biochamber: the pack chambers belong to the egg cell blueprint (no egg can touch this blueprint)', es.every(e => !/splitter|loader|roboport|pole|biochamber|pipe/.test(e.name)) && !es.some(e => /egg/.test(JSON.stringify(e))));
  check('No modules, beacons, nonnormal quality, custom inserter reach or stack size, tiles or loose items', es.every(e => !e.items && !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size) && !bp.tiles);
  check('Not a stack inserter, no bulk inserter', es.every(e => !/stack-inserter|bulk-inserter/.test(e.name)));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));

  // ---- belts: two lines; an underground entrance pairs with the next exit of the same direction on its row or column ----
  const belts = es.filter(e => /belt/.test(e.name)), at = new Map(belts.map(e => [keyOf(tileOf(e).x, tileOf(e).y), e]));
  const dir = e => e.direction || 0;
  const underOk = [];
  const partner = e => {
    const t = tileOf(e), v = VEC[dir(e)];
    for (let k = 1; k <= p.entities['fast-underground-belt'].max_distance; k++) {
      const o = at.get(keyOf(t.x + v[0] * k, t.y + v[1] * k));
      if (o && o.name === 'fast-underground-belt') return o.type === 'output' && dir(o) === dir(e) ? o : null;   // the first underground on the way must be its exit
    }
    return null;
  };
  const next = e => {
    if (e.name === 'fast-underground-belt' && e.type === 'input') { const o = partner(e); return o ? { to: o, via: 'underground' } : { to: null, why: 'no exit' }; }
    const t = tileOf(e), v = VEC[dir(e)], n = at.get(keyOf(t.x + v[0], t.y + v[1]));
    if (!n) return { to: null, why: 'open' };
    if (n.name === 'fast-underground-belt') return n.type === 'input' && dir(n) === dir(e) ? { to: n } : { to: null, why: 'blocked by an underground that does not take it', blocked: n };
    if (dir(n) === opposite(dir(e))) return { to: null, why: 'head-on', blocked: n };
    return { to: n };
  };
  const feeders = new Map(belts.map(e => [e, []]));
  for (const e of belts) { const n = next(e).to; if (n) feeders.get(n).push(e); const b = next(e).blocked; if (b) feeders.get(b).push(e); }
  // a belt tile also feeds the one in front when the front one runs sideways to it (a curve or side-load): counted above because next() ignores sideways entry
  const heads = belts.filter(e => feeders.get(e).length === 0 && !(e.name === 'fast-underground-belt' && e.type === 'output'));
  const trace = start => { const tiles = [start]; let cur = start; for (;;) { const r = next(cur); if (!r.to) return { tiles, end: r.why }; if (tiles.includes(r.to)) return { tiles, end: 'loop' }; tiles.push(r.to); cur = r.to; } };
  const lines = heads.map(h => ({ head: h, ...trace(h) }));
  const [biofluxEntrance] = m.inputPorts, [chestPort] = m.outputPorts;
  const bioLine = lines.find(l => l.head === get(biofluxEntrance.entity)), packLine = lines.find(l => l !== bioLine);
  check('Exactly two belt lines (bioflux, pack collector), every belt entity in exactly one, none shared', lines.length === 2 && bioLine && packLine && new Set(lines.flatMap(l => l.tiles.map(e => e.entity_number))).size === belts.length && belts.length === lines[0].tiles.length + lines[1].tiles.length);
  if (!bioLine || !packLine || lines.length !== 2) return { passed: false, checks, errors, checksTotal: checks.length };
  check('The bioflux line starts at the entrance (flowing south, nothing behind it) and runs unbranched to its end in front of the last pocket inserter', bioLine && dir(get(biofluxEntrance.entity)) === S && bioLine.end === 'open' && JSON.stringify(bioLine.tiles.map(e => e.entity_number)) === JSON.stringify(m.beltOrder.bioflux));
  check('The pack collector starts at the first pack arm and ends at the east gate, flowing east, open ended in front of the chest arm', packLine && packLine.end === 'open' && JSON.stringify(packLine.tiles.map(e => e.entity_number)) === JSON.stringify(m.beltOrder.collector) && packLine.tiles.at(-1) === get(m.gates.east.entity) && dir(packLine.tiles.at(-1)) === E);
  // nothing leaks from one line onto the other: the tile in front of every belt (or exit) is its own line's next tile, an inserter, or empty
  const lineOf = new Map(); for (const l of [bioLine, packLine]) for (const e of l.tiles) lineOf.set(e, l);
  const leaks = belts.filter(e => { const r = next(e); return (r.blocked && true) || (r.to && lineOf.get(r.to) !== lineOf.get(e)); }).map(e => e.entity_number);
  check('No belt feeds a belt of the other line, no belt runs head-on or into a wrong-way underground', leaks.length === 0, leaks);
  const frontTile = e => { const t = tileOf(e), v = VEC[dir(e)]; return keyOf(t.x + v[0], t.y + v[1]); };
  const sideFeeds = belts.filter(e => !(e.name === 'fast-underground-belt' && e.type === 'input') ).filter(e => { const n = at.get(frontTile(e)); return n && lineOf.get(n) !== lineOf.get(e); }).map(e => e.entity_number);
  check('No belt, underground exit included, points at a belt of the other line', sideFeeds.length === 0, sideFeeds);
  const pairs = belts.filter(e => e.name === 'fast-underground-belt' && e.type === 'input').map(e => [e, partner(e)]);
  check('Every underground entrance has its exit in line, same direction, within the pinned reach (7), and the exits are all used', pairs.length === 4 && pairs.every(([a, b]) => b && Math.abs(tileOf(a).x - tileOf(b).x) + Math.abs(tileOf(a).y - tileOf(b).y) <= p.entities['fast-underground-belt'].max_distance) && belts.filter(e => e.name === 'fast-underground-belt' && e.type === 'output').length === 4, pairs.map(([a, b]) => [a.entity_number, b?.entity_number]));
  check('Fast belts carry far more than the line needs (bioflux 54 a minute at most, packs 94 a minute at most)', p.entities['fast-transport-belt'].speed * 60 * 60 * 8 / 2 >= Math.max(m.sizing.maxPerMinute.bioflux, m.sizing.maxPerMinute['agricultural-science-pack']), { itemsPerMinuteOneLane: p.entities['fast-transport-belt'].speed * 60 * 60 * 8 / 2 });

  // ---- inserters ----------------------------------------------------------------------------------------------------
  const inserters = es.filter(e => /inserter/.test(e.name)), byInserter = new Map(m.routes.map(r => [r.inserter, r]));
  check('Every inserter has exactly one declared route', inserters.length === m.routes.length && inserters.every(e => byInserter.has(e.entity_number)) && inserters.length === 7);
  const standOf = t => m.standIns.find(s => t.x >= s.tile.x && t.x < s.tile.x + s.tile.size && t.y >= s.tile.y && t.y < s.tile.y + s.tile.size);
  const belongs = (spec, t) => spec.standIn ? standOf(t)?.id === spec.standIn : spec.belts ? spec.belts.includes(at.get(keyOf(t.x, t.y))?.entity_number) : spec.chest ? tileOf(get(spec.chest)).x === t.x && tileOf(get(spec.chest)).y === t.y : false;
  const problems = [];
  for (const e of inserters) {
    const rt = byInserter.get(e.entity_number); if (!rt) continue;
    const { pickup, drop } = insertTiles(e, p);
    if (!belongs(rt.pickup, pickup) || !belongs(rt.drop, drop)) problems.push({ inserter: e.entity_number, label: rt.label, pickup, drop });
  }
  check('Every inserter picks up from and drops onto exactly the entity (or pack chamber stand-in) of its route', problems.length === 0, problems);
  check('Every feed arm is a whitelist on bioflux only (no egg, no spoilage); every pack arm a whitelist on packs and spoilage; the chest arm has no filter', inserters.every(e => { const rt = byInserter.get(e.entity_number); return rt.filters ? (e.use_filters === true && e.filter_mode === 'whitelist' && e.filters?.length === rt.filters.length && rt.filters.every((n, i) => e.filters[i].name === n && e.filters[i].index === i + 1) && JSON.stringify(rt.filters) === JSON.stringify(rt.kind === 'feed' ? FEED_ARM_FILTER : PACK_ARM_FILTER)) : (!e.use_filters && !e.filters && rt.kind === 'chest'); }) && m.routes.filter(r => r.kind === 'feed').length === 3 && m.routes.filter(r => r.kind === 'pack').length === 3 && p.entities['fast-inserter'].filter_count >= 2);
  check('Each pack chamber has exactly one feed arm (north face, picking from its pocket on the bioflux line) and one pack arm', m.standIns.every(s => m.routes.filter(r => r.chamber === s.id && r.kind === 'feed').length === 1 && m.routes.filter(r => r.chamber === s.id && r.kind === 'pack').length === 1));
  const arm = ARM_PER_SECOND * 60, z = m.sizing;
  check('Arm capacity: a feed arm carries a chamber\'s full bioflux rate, a pack arm its full pack rate, the chest arm the packs of all three at the limit', arm >= z.maxPerMinute.perChamberBioflux && arm >= z.maxPerMinute.perChamberPacks && arm >= z.maxPerMinute['agricultural-science-pack'], { armPerMinute: arm, chestArmNeeds: z.maxPerMinute['agricultural-science-pack'] });
  check('The pocket tiles of the feed arms lie on the bioflux line: P-A and P-B pass-by tiles, P-C the end tile', m.routes.filter(r => r.kind === 'feed').every(r => bioLine.tiles.some(t => t.entity_number === r.pickup.belts[0])) && bioLine.tiles.at(-1).entity_number === m.routes.find(r => r.kind === 'feed' && r.chamber === 'P-C').pickup.belts[0]);

  // ---- the chest and the alarm -----------------------------------------------------------------------------------------------
  const chest = get(chestPort.entity), lamp = get(m.alarm.lamp), ch = p.entities['passive-provider-chest'];
  check('The one chest is a passive provider chest of 48 slots outside the east gate, its tile east of the chest arm', chest.name === 'passive-provider-chest' && ch.logistic_mode === 'passive-provider' && ch.inventory_size === 48 && tileOf(chest).x === tileOf(get(m.routes.find(r => r.kind === 'chest').inserter)).x + 1 && tileOf(chest).y === tileOf(get(m.routes.find(r => r.kind === 'chest').inserter)).y && z.chest.capacity === 9600);
  check('The alarm is the lamp on the chest\'s red wire, lit above 80% of 9,600 packs (more than 7,679), reading the pack count the chest reports', JSON.stringify(object.blueprint.wires) === JSON.stringify([[chest.entity_number, 1, lamp.entity_number, 1]]) && lamp.name === 'small-lamp' && lamp.control_behavior?.circuit_enabled === true && lamp.control_behavior.circuit_condition.first_signal.name === 'agricultural-science-pack' && lamp.control_behavior.circuit_condition.comparator === '>' && lamp.control_behavior.circuit_condition.constant === z.chest.alarmAbove && z.chest.alarmAbove + 1 === Math.ceil(z.chest.capacity * 0.8) && !es.some(e => e.control_behavior && e !== lamp));
  check('Wire distance chest to lamp is within the red wire reach (9)', distance(chest, lamp) <= 9);

  // ---- power ---------------------------------------------------------------------------------------------------------------
  const cover = powerCoverage(es, p);
  check('Every inserter and the lamp are inside the substation supply area', cover.unpowered.length === 0 && cover.electric.length === 8, cover.unpowered);
  const entry = get(m.power.entry), ext = m.power.externalPole, wireMax = p.entities.substation.maximum_wire_distance;
  const extBox = { left: ext.x - 1, right: ext.x + 1, top: ext.y - 1, bottom: ext.y + 1 };
  check('One power connection: the entry substation, labelled by its display panel, with room for the outside substation within wire reach, clear of every entity and of the pack chamber stand-ins', entry?.name === 'substation' && get(m.power.panel)?.text === m.power.label && distance(entry, { position: ext }) <= wireMax && !es.some(e => intersects(box(e, p), extBox)) && !m.standIns.some(s => intersects({ left: s.tile.x, right: s.tile.x + 3, top: s.tile.y, bottom: s.tile.y + 3 }, extBox)) && JSON.stringify(m.power.poles) === JSON.stringify([m.power.entry]));

  // ---- ports, gates, panels ---------------------------------------------------------------------------------------------------
  const inside1 = (e, t) => { const bx = box(e, p); return t.x + 0.5 > bx.left && t.x + 0.5 < bx.right && t.y + 0.5 > bx.top && t.y + 0.5 < bx.bottom; };
  const freeTile = t => !es.some(e => inside1(e, t));
  check('The bioflux entrance is the first belt of the line on the top edge, flowing south; its outside contact (the tile above) is clear', get(biofluxEntrance.entity) && tileOf(get(biofluxEntrance.entity)).x === 0 && tileOf(get(biofluxEntrance.entity)).y === 0 && freeTile(biofluxEntrance.externalContact) && biofluxEntrance.worldTile.x === 177 && biofluxEntrance.worldTile.y === 64);
  const gate = get(m.gates.east.entity), north = get(m.gates.north.entity);
  check('The two gates sit on the egg cell wall tiles: the bioflux belt on (177,74) flowing south, the collector end on (194,86) flowing east', tileOf(north).x + ORIGIN.x === 177 && tileOf(north).y + ORIGIN.y === 74 && dir(north) === S && tileOf(gate).x + ORIGIN.x === 194 && tileOf(gate).y + ORIGIN.y === 86 && dir(gate) === E && bioLine.tiles.includes(north));
  check('The chest port is the chest at world tile (196,86), 60 packs a minute at the target', chestPort.worldTile.x === 196 && chestPort.worldTile.y === 86 && chestPort.perMinute === 60 && chestPort.item === 'agricultural-science-pack');
  const panelOk = (id, text, near, within) => { const pn = get(id); return pn?.name === 'display-panel' && pn.always_show === true && pn.icon?.type === 'item' && pn.text === text && distance(pn, near) <= within; };
  check('The two end ports and the three chamber ports have a display panel with its item icon, the per-minute figure and the figures of the target, within four tiles', panelOk(biofluxEntrance.panel, `IN: bioflux ${biofluxEntrance.perMinute}/min`, get(biofluxEntrance.entity), 4) && panelOk(chestPort.panel, `OUT: agricultural-science-pack ${chestPort.perMinute}/min`, chest, 4) && m.standIns.every(s => panelOk(s.panel, `${s.id}: bioflux ${s.perMinuteBioflux}/min in, packs ${s.perMinutePacks}/min out`, get(s.out), 4)));
  check('The alarm and power panels exist and sit within three tiles of the lamp and the substation', panelOk(m.alarm.panel, m.alarm.label, lamp, 3.2) && distance(get(m.power.panel), entry) <= 3.2);
  // ---- the egg cell's tiles: nothing of this blueprint stands on a tile the brief gives to the cell, the wall or the turrets ------
  const crossings = [];
  for (const e of es) {
    const t = tileOf(e), s = e.name === 'substation' ? 2 : 1;
    const x0 = e.name === 'substation' ? Math.round(e.position.x - 1) : t.x, y0 = e.name === 'substation' ? Math.round(e.position.y - 1) : t.y;
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) { const wx = x0 + u + ORIGIN.x, wy = y0 + v + ORIGIN.y; for (const [name, r] of Object.entries(NEIGHBOURS)) if (wx >= r.x0 && wx <= r.x1 && wy >= r.y0 && wy <= r.y1) crossings.push({ entity: e.entity_number, tile: [wx, wy], with: name }); }
  }
  check('No entity stands on a tile the egg cell brief reserves (chambers and their inserters, pair inserters, water station box, laser turrets, roboport, nutrients gate, wall ring except the two gates, bioflux chamber BF2)', crossings.length === 0, crossings);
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
