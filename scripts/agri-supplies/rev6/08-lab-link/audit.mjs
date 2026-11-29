// Static audit of the lab link blueprint: names, collisions, the requests, the footprint, the arithmetic.
//   node scripts/agri-supplies/08-lab-link/audit.mjs [folder] [--write]
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprintVersion, published, prototypes, readJson, json, decode, box, intersects, envelope, ITEM } from './lib.mjs';
import { TARGET, REQUEST_MINUTES, ANCHOR, CHESTS } from './design.mjs';

export function auditBlueprint(object, m, p) {
  const checks = [], errors = [];
  const check = (name, ok, detail = null) => { checks.push({ name, passed: !!ok, ...(detail === null ? {} : { detail }) }); if (!ok) errors.push(name); };
  const bp = object.blueprint, es = bp.entities;
  check('All entity names exist in the pinned prototypes', es.every(e => p.entities[e.name]));
  if (!es.every(e => p.entities[e.name])) return { passed: false, checks, errors, checksTotal: checks.length };
  check('Unique entity ids', new Set(es.map(e => e.entity_number)).size === es.length);
  check(`Blueprint version is ${p.gameVersion}`, bp.version === blueprintVersion(p.gameVersion) && m.requiredGameVersion === p.gameVersion);
  check('Exactly three entities, all requester chests (no inserter, roboport, robot, lab, belt or pole: the brief allows only the chest setup)', es.length === 3 && es.every(e => e.name === 'requester-chest'));
  check('The pack is a real item and the chest is a requester', p.items[ITEM] && p.entities['requester-chest'].logistic_mode === 'requester');
  let hit = [];
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) if (intersects(box(es[i], p), box(es[j], p))) hit.push([i, j]);
  check('Collision boxes do not overlap', hit.length === 0, hit);
  const env = envelope(es, p);
  check('Published footprint is the selection-box envelope', env.width === m.footprint.width && env.height === m.footprint.height && env.area === m.footprint.area && env.bounds.left === 0 && env.bounds.top === 0, env);
  check('Footprint counts match', JSON.stringify(m.footprint.counts) === JSON.stringify({ 'requester-chest': 3 }));
  const only = es.every(e => !e.items && !e.control_behavior && !e.wires && (!e.quality || e.quality === 'normal') && !e.bar && !e.direction) && !bp.tiles && !bp.wires;
  check('No modules, circuit wires, bar, tiles or nonnormal quality', only);
  const requestOk = (e, amount) => { const s = e.request_filters?.sections; if (!s || s.length !== 1 || s[0].index !== 1 || s[0].filters.length !== 1) return false; const f = s[0].filters[0]; return f.name === ITEM && f.type === 'item' && f.quality === 'normal' && f.comparator === '=' && f.count === amount && f.index === 1; };
  check('Every chest has exactly one request: the agricultural science pack, normal quality, E 60 and N, W 30 each', es.every((e, i) => requestOk(e, CHESTS[i].request)) && JSON.stringify(CHESTS.map(c => [c.id, c.request])) === JSON.stringify([['N', 30], ['W', 30], ['E', 60]]), CHESTS.map(c => c.request));
  check('The requests total two minutes of the target (60 a minute x 2 = 120) and every chest holds its request in far fewer than 48 stacks', CHESTS.reduce((a, c) => a + c.request, 0) === TARGET * REQUEST_MINUTES && CHESTS.every(c => c.request <= p.items[ITEM].stack_size * p.entities['requester-chest'].inventory_size), { total: m.sizing.requestTotal });
  const tiles = es.map(e => [e.position.x - 0.5, e.position.y - 0.5]);
  const want = CHESTS.map(c => [c.col, c.row]);
  check('The chests stand at the three tiles of the design (N (7,0), W (0,7), E (7,7))', JSON.stringify(tiles) === JSON.stringify(want));
  const world = es.map((e, i) => ({ x: ANCHOR.x + (e.position.x - 7.5), y: ANCHOR.y + (e.position.y - 7.5), id: CHESTS[i].id }));
  check('Anchored on the existing requester (81.5,188.5), the others fall on (81.5,181.5) and (74.5,188.5)', world.find(w => w.id === 'E').x === 81.5 && world.find(w => w.id === 'E').y === 188.5 && world.find(w => w.id === 'N').x === 81.5 && world.find(w => w.id === 'N').y === 181.5 && world.find(w => w.id === 'W').x === 74.5 && world.find(w => w.id === 'W').y === 188.5, world);
  const z = m.sizing;
  check('Robot arithmetic: speed 4 (8.25 tiles a second) and payload 3 from the pinned technologies; the brief\'s 160 tiles give 14.3 bots, 15 planned; the planned bots carry at least the target over the real distance', Math.abs(z.tilesPerSecond - 8.25) < 1e-9 && z.payload === 3 && z.brief.bots === 15 && Math.abs(z.brief.botsExact - 14.3) < 0.05 && z.botsPlanned === 15 && z.capacityPlanned >= TARGET && (z.botsMinimum - 1) * z.packsPerMinuteEach < TARGET, { packsPerMinuteEach: z.packsPerMinuteEach, capacity: z.capacityPlanned, botsMinimum: z.botsMinimum });
  check('A round trip costs more than one battery (so top-up on the way matters)', z.roundTripEnergyJ > z.batteryJ, { roundTripJ: z.roundTripEnergyJ, batteryJ: z.batteryJ });
  check('Ports: three logistic-network inputs (the pack line\'s PK_A, PK_B, PK_C, all at y <= 92.5) and three chest outputs, all the pack', m.inputPorts.length === 3 && m.inputPorts.every(x => x.world.y <= 92.5) && m.outputPorts.length === 3 && [...m.inputPorts, ...m.outputPorts].every(x => x.item === ITEM) && m.outputPorts.every((o, i) => es[i].entity_number === o.entity));
  check('Blueprint label and description are set, two icons', !!bp.label && !!bp.description && bp.icons.length === 2);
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
