// Agricultural lab link (blueprint-sources/agri-supplies/rev6/08-lab-link): three requester chests for agricultural science packs at the labs.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/rev6/08-lab-link/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/rev6/08-lab-link/audit.mjs';
import { design, sizing, TARGET, ANCHOR, PROVIDER, PROVIDERS, ROBOPORTS } from '../scripts/agri-supplies/rev6/08-lab-link/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/08-lab-link/readme.mjs';
import { scenarios, FLOOR } from '../scripts/agri-supplies/rev6/08-lab-link/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/08-lab-link/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('lab link rev 6: the pinned bot, technologies, chest and pack are what the design assumes', () => {
  assert.equal(p.gameVersion, '2.1.25');
  const bot = p.entities['logistic-robot'];
  assert.equal(bot.speed, 0.05); assert.equal(bot.max_energy, '1.5MJ'); assert.equal(bot.energy_per_move, '5kJ'); assert.equal(bot.max_payload_size, 1); assert.equal(bot.speed_multiplier_when_out_of_energy, 0.2);
  assert.equal(p.entities.roboport.logistics_radius, 25); assert.equal(p.entities.roboport.construction_radius, 55);
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester'); assert.equal(p.entities['requester-chest'].inventory_size, 48);
  assert.equal(p.items['agricultural-science-pack'].stack_size, 200);
  const effect = n => p.technologies[n].effects.map(e => [e.type, e.modifier]);
  assert.deepEqual(effect('worker-robots-storage-1'), [['worker-robot-storage', 1]]);
  assert.deepEqual(effect('worker-robots-storage-3'), [['worker-robot-storage', 1]]);
  assert.deepEqual(effect('worker-robots-speed-6'), [['worker-robot-speed', 0.65]]);
});

test('lab link rev 6: the robot arithmetic of the brief follows from the pinned data', () => {
  const z = sizing(p);
  assert.equal(z.payload, 3);
  assert.ok(Math.abs(z.speedBonus - 1.75) < 1e-9);
  assert.ok(Math.abs(z.tilesPerSecond - 8.25) < 1e-9);
  assert.equal(z.tripsNeededPerMinute, 20);
  // the brief's 160 tiles: 42.8 s a trip, 4.2 packs per bot-minute, 14.3 bots, 15 planned
  assert.ok(Math.abs(z.brief.tripSeconds - 42.79) < 0.01);
  assert.ok(Math.abs(z.brief.packsPerMinuteEach - 4.2) < 0.01);
  assert.ok(Math.abs(z.brief.botsExact - 14.3) < 0.05);
  assert.equal(z.brief.bots, 15); assert.equal(z.botsPlanned, 15);
  assert.ok(z.capacityPlanned >= TARGET);
  assert.ok(z.roundTripEnergyJ > z.batteryJ * 0.9, 'a round trip costs about one battery');
  assert.equal(z.requestTotal, 120); assert.deepEqual(z.requests, { N: 30, W: 30, E: 60 });
  assert.ok(z.distanceMin > 130 && z.distanceMax < 165);
  assert.equal(TARGET, 60);
  assert.ok(PROVIDERS.length === 3 && PROVIDERS.every(q => q.y <= 92.5) && PROVIDER.y <= 92.5);
});

test('lab link rev 6: three requester chests, each one request, nothing else', () => {
  assert.equal(es.length, 3);
  assert.ok(es.every(e => e.name === 'requester-chest'));
  assert.deepEqual(m.footprint.counts, { 'requester-chest': 3 });
  const want = { N: 30, W: 30, E: 60 };
  const ids = ['N', 'W', 'E'];
  es.forEach((e, i) => assert.deepEqual(e.request_filters.sections, [{ index: 1, filters: [{ index: 1, type: 'item', name: 'agricultural-science-pack', quality: 'normal', comparator: '=', count: want[ids[i]] }] }]));
  assert.deepEqual(m.requests.map(r => [r.chest, r.amount, r.world.x, r.world.y]), [['N', 30, 81.5, 181.5], ['W', 30, 74.5, 188.5], ['E', 60, 81.5, 188.5]]);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.chest]), [['IN-1', 'agricultural-science-pack', 'logistic network', 'PK_A'], ['IN-2', 'agricultural-science-pack', 'logistic network', 'PK_B'], ['IN-3', 'agricultural-science-pack', 'logistic network', 'PK_C']]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.chest, x.tile.x, x.tile.y, x.request]), [['OUT-1', 'N', 7, 0, 30], ['OUT-2', 'W', 0, 7, 30], ['OUT-3', 'E', 7, 7, 60]]);
  assert.equal(m.roboports.length, ROBOPORTS.length);
});

test('lab link rev 6: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
});

test('lab link rev 6: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [8, 8, 64]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.outputs.map(x => [x.id, x.world]), m.outputPorts.map(x => [x.id, x.world]));
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  const exact = report && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, exact));
  if (!proven) assert.ok(/Static only|Partially native-tested/.test(text), 'without a passing report for this exact string the README says so');
});

test('lab link rev 6: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.scenario.bots, want[mode].bots); }
  assert.equal(FLOOR, 58);
  assert.ok(report.measured.steady.deliveredPerMinute >= FLOOR);
  assert.equal(report.measured.battery.zeroEnergySamples, 0);
  assert.equal(report.measured.labsBlocked.conservation.fed, report.measured.labsBlocked.conservation.provider + report.measured.labsBlocked.conservation.chests + report.measured.labsBlocked.conservation.inRobots + report.measured.labsBlocked.conservation.taken);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('lab link rev 6: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
