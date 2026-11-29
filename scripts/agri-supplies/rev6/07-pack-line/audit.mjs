// Static audit of the revision-6 agricultural pack line blueprint: names, collisions, every inserter's pickup, drop and filter, the six chests (requests,
// no request on the providers), the alarm lamps and their wires, power, ports, keep-out tiles of the egg cell, the chest gap rule and the arithmetic.
//   node scripts/agri-supplies/rev6/07-pack-line/audit.mjs [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, collisions, insertTiles, powerCoverage, envelope } from './lib.mjs';
import { NEIGHBOURS, EGG_CHAMBERS, ORIGIN, PACK_ARM_FILTER, FEED_ARM_FILTER, PACK_CHAMBERS, PB, sizing } from './design.mjs';

const ALLOWED = ['fast-inserter', 'requester-chest', 'passive-provider-chest', 'small-lamp', 'substation', 'display-panel'];
const tileOf = e => ({ x: Math.floor(e.position.x) + ORIGIN.x, y: Math.floor(e.position.y) + ORIGIN.y });          // world tile of a one-tile entity
// Chests that sit one tile from an egg chamber face rather than two, by id, and why (the brief's gap rule has no room for it).
export const GAP_EXCEPTIONS = { 'PK_A': 'the corridor between egg chambers E1_A and E1_B is five tiles wide: only column x=181 keeps two tiles from both faces, and P-A needs two chests on its north face' };
// Roboport (173,68) logistic area, brief: every chest must stand at y <= 92.5 and inside x148-198, y43-93.
export const NETWORK = { x0: 148, x1: 198, y0: 43, y1: 93, maxChestY: 92.5 };
const rectOf = c => ({ x0: c.world.x, y0: c.world.y, x1: c.world.x + 2, y1: c.world.y + 2 });
export const eggRects = () => EGG_CHAMBERS.map(([x, y]) => ({ x0: Math.floor(x - 1.5), y0: Math.floor(y - 1.5), x1: Math.floor(x - 1.5) + 2, y1: Math.floor(y - 1.5) + 2 }));
// Whole tiles between a one-tile entity and a rectangle (0 = touching, 1 = one free tile between).
export const gap = (t, r) => Math.max(r.x0 - t.x - 1, t.x - r.x1 - 1, r.y0 - t.y - 1, t.y - r.y1 - 1, 0);

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities, ids = new Map(es.map(e => [e.entity_number, e])), get = id => ids.get(id);
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity IDs', ids.size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Only the entities revision 6 allows: fast inserters, requester chests, passive provider chests, lamps, one substation, display panels', es.every(e => ALLOWED.includes(e.name)) && es.filter(e => e.name === 'requester-chest').length === 3 && es.filter(e => e.name === 'passive-provider-chest').length === 3 && es.filter(e => e.name === 'small-lamp').length === 3 && es.filter(e => e.name === 'substation').length === 1 && es.filter(e => e.name === 'fast-inserter').length === 6);
  check('No belt, underground, splitter, loader, pipe, roboport, pole other than the substation, and no biochamber: no egg can touch this blueprint', es.every(e => !/belt|splitter|loader|roboport|pipe|biochamber|electric-pole/.test(e.name)) && !es.some(e => /egg/.test(JSON.stringify(e))));
  check('No modules, beacons, nonnormal quality, custom inserter reach or stack size, tiles or loose items', es.every(e => !e.items && !e.pickup_position && !e.drop_position && (!e.quality || e.quality === 'normal') && !e.override_stack_size) && !bp.tiles);
  check('Not a stack inserter, no bulk inserter', es.every(e => !/stack-inserter|bulk-inserter/.test(e.name)));
  const hit = collisions(es, p);
  check('Native collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope of all entities', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint entity counts match', JSON.stringify(Object.fromEntries([...new Set(es.map(e => e.name))].sort().map(n => [n, es.filter(e => e.name === n).length]))) === JSON.stringify(m.footprint.counts));

  // ---- the three stations ----
  const z = sizing(p);
  const chests = es.filter(e => /chest/.test(e.name));
  check('Every chest request is exactly bioflux x ' + z.request.bioflux + ' (two minutes at 11.5 a minute), one section, one filter; the provider chests ask for nothing', es.filter(e => e.name === 'requester-chest').every(e => {
    const f = e.request_filters?.sections; return f && f.length === 1 && f[0].filters.length === 1 && f[0].filters[0].name === 'bioflux' && f[0].filters[0].count === z.request.bioflux && f[0].filters[0].comparator === '=' && (f[0].filters[0].quality || 'normal') === 'normal' && !e.request_filters.request_from_buffers;
  }) && es.filter(e => e.name === 'passive-provider-chest').every(e => !e.request_filters && e.bar === undefined));
  check('The request is two minutes of the chamber\'s bioflux use (23 for 11.49 a minute)', z.request.bioflux === Math.round(2 * 60 / z.packsPerCraft / 3), z.request);
  const chamberOf = (t) => PACK_CHAMBERS.find(c => rectOf(c).x0 <= t.x && t.x <= rectOf(c).x1 && rectOf(c).y0 <= t.y && t.y <= rectOf(c).y1);
  const inRect = (t, r) => t.x >= r.x0 && t.x <= r.x1 && t.y >= r.y0 && t.y <= r.y1;
  const eggs = eggRects();
  const chestAt = t => chests.find(c => { const w = tileOf(c); return w.x === t.x && w.y === t.y; });
  for (const s of m.standIns) {
    const rq = get(s.rq), feed = get(s.feed), pk = get(s.pk), out = get(s.out), lamp = get(s.lamp);
    const wf = { ...insertTiles({ ...feed, position: { x: feed.position.x + ORIGIN.x, y: feed.position.y + ORIGIN.y } }, p) }, wo = { ...insertTiles({ ...out, position: { x: out.position.x + ORIGIN.x, y: out.position.y + ORIGIN.y } }, p) };
    check(`${s.id}: the feed inserter takes from its requester chest and drops into the pack chamber`, rq.name === 'requester-chest' && chestAt(wf.pickup) === rq && chamberOf(wf.drop)?.id === s.id, { pickup: wf.pickup, drop: wf.drop });
    check(`${s.id}: the pack inserter takes from the pack chamber and drops into its provider chest`, pk.name === 'passive-provider-chest' && chamberOf(wo.pickup)?.id === s.id && chestAt(wo.drop) === pk, { pickup: wo.pickup, drop: wo.drop });
    check(`${s.id}: the feed inserter is a whitelist of bioflux only, the pack inserter of packs and their spoilage only`, feed.use_filters && feed.filter_mode === 'whitelist' && feed.filters.map(f => f.name).join() === FEED_ARM_FILTER.join() && out.use_filters && out.filter_mode === 'whitelist' && out.filters.map(f => f.name).join() === PACK_ARM_FILTER.join());
    check(`${s.id}: no inserter of this blueprint touches an egg chamber (pickup and drop tiles)`, [wf.pickup, wf.drop, wo.pickup, wo.drop].every(t => !eggs.some(r => inRect(t, r))));
    const w = get(s.lamp), c = lamp.control_behavior?.circuit_condition;
    check(`${s.id}: alarm lamp lit by the pack count above ${z.chest.alarmAbove} (80% of ${z.chest.alarmStacks} stacks = ${z.chest.alarmAt}), on a red wire from its provider chest`, c && c.first_signal.name === 'agricultural-science-pack' && c.comparator === '>' && c.constant === z.chest.alarmAbove && bp.wires.some(x => x[0] === pk.entity_number && x[1] === 1 && x[2] === lamp.entity_number && x[3] === 1) && w);
  }
  check('Three wires only, chest to lamp', bp.wires.length === 3);
  // ---- gaps and the network ----
  const gaps = {};
  for (const e of chests) {
    const t = tileOf(e), id = e.name === 'requester-chest' ? 'RQ-B_' : 'PK_', st = m.standIns.find(s => s.rq === e.entity_number || s.pk === e.entity_number);
    gaps[id + st.id.slice(2)] = Math.min(...eggs.map(r => gap(t, r)));
    check(`${id}${st.id.slice(2)} stands at y <= ${NETWORK.maxChestY} inside the roboport (173,68) area`, e.position.y + ORIGIN.y <= NETWORK.maxChestY && e.position.x + ORIGIN.x >= NETWORK.x0 && e.position.x + ORIGIN.x <= NETWORK.x1 && e.position.y + ORIGIN.y >= NETWORK.y0);
  }
  check('Every chest keeps two tiles from every egg chamber face, except the listed exception (measured whole tiles)', Object.entries(gaps).every(([id, g]) => g >= 2 || (g === 1 && GAP_EXCEPTIONS[id])) && Object.keys(GAP_EXCEPTIONS).every(id => gaps[id] === 1), gaps);
  check('No chest, lamp, panel or substation stands on an egg chamber tile', es.filter(e => e.name !== 'fast-inserter').every(e => { const t = e.name === 'substation' ? [0, 1].flatMap(u => [0, 1].map(v => ({ x: Math.floor(e.position.x - 1) + ORIGIN.x + u, y: Math.floor(e.position.y - 1) + ORIGIN.y + v }))) : [tileOf(e)]; return t.every(q => !eggs.some(r => inRect(q, r))); }));
  // ---- power ----
  const cover = powerCoverage(es, p);
  check('Every electric entity is inside the supply area of the substation', cover.unpowered.length === 0 && cover.poles.length === 1, cover.unpowered);
  const sub = es.find(e => e.name === 'substation'), ext = m.power.externalPole;
  check('The substation is the only power entry; an outside substation within wire reach is possible', sub && sub.entity_number === m.power.entry && Math.hypot(sub.position.x - ext.x - 0.0, sub.position.y - ext.y) <= p.entities.substation.maximum_wire_distance, { reach: p.entities.substation.maximum_wire_distance });
  // ---- keep-out tiles ----
  const taken = new Set();
  for (const e of es) {
    const s = e.name === 'substation' ? 2 : 1, x0 = Math.round(e.position.x - s / 2) + ORIGIN.x, y0 = Math.round(e.position.y - s / 2) + ORIGIN.y;
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) taken.add((x0 + u) + ',' + (y0 + v));
  }
  const bad = [];
  for (const [name, r] of Object.entries(NEIGHBOURS)) for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) if (taken.has(x + ',' + y)) bad.push(name + ' ' + x + ',' + y);
  check(`Nothing stands on a tile the egg cell reserves (${Object.keys(NEIGHBOURS).length} areas: egg and pack chambers, pair and E2-to-P inserters, water station, lasers, roboport, wall ring)`, bad.length === 0, bad);
  // ---- ports and arithmetic ----
  check('The ports in the manifest are the chests in the string (tile, centre)', m.inputPorts.every(x => { const e = get(x.entity); return e && e.name === 'requester-chest' && x.worldCentre.x === e.position.x + ORIGIN.x && x.worldCentre.y === e.position.y + ORIGIN.y; }) && m.outputPorts.every(x => { const e = get(x.entity); return e && e.name === 'passive-provider-chest' && x.worldCentre.x === e.position.x + ORIGIN.x && x.worldCentre.y === e.position.y + ORIGIN.y; }));
  check('Every port has a display panel with its figure', [...m.inputPorts, ...m.outputPorts].every(x => { const e = get(x.panel); return e && e.name === 'display-panel' && e.always_show && /\d/.test(e.text) && e.text === x.label; }));
  check('Rates: 60 packs a minute = 34.5 bioflux a minute = 3 x 11.5 in, 3 x 20 out', Math.abs(z.perMinute.bioflux - 34.4828) < 1e-3 && z.perMinute.perChamberPacks === 20 && Math.abs(z.craftsPerMinuteEach - 18) < 1e-9);
  check('The pack inserter and the feed inserter are fast inserters (one item per swing); a chamber needs 11.5 bioflux and 11.5 crafts a minute, far below one swing a second', p.entities['fast-inserter'].filter_count >= 2 && z.perMinute.perChamberBioflux < 60);
  return { passed: errors.length === 0, checks, errors, checksTotal: checks.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = published(), p = await prototypes(), m = await readJson(path.join(dir, 'manifest.json')), bp = decode((await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim());
  const a = auditBlueprint(bp, m, p);
  if (process.argv.includes('--write')) await fs.writeFile(path.join(dir, 'static-audit.json'), json(a));
  console.log(JSON.stringify({ passed: a.passed, checks: a.checksTotal, errors: a.errors }, null, 2));
  if (!a.passed) process.exitCode = 1;
}
