// Jellynut processing for the closed agricultural loop (blueprint-sources/agri-supplies/03-jellynut-processing): tower T2 and one biochamber, jelly and seeds.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/03-jellynut-processing/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/03-jellynut-processing/audit.mjs';
import { design, sizing, TARGETS, JELLY_ARM_FILTER, SEED_REQUEST } from '../scripts/agri-supplies/03-jellynut-processing/design.mjs';
import { readme } from '../scripts/agri-supplies/03-jellynut-processing/readme.mjs';
import { scenarios, DRAW_SHARE, FLOOR_SEEDS, RECOVERY_SHARE } from '../scripts/agri-supplies/03-jellynut-processing/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/03-jellynut-processing/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('agri-03: the pinned recipe, machine, module, tower and plant are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['jellynut-processing'], b = p.entities.biochamber;
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'jellynut', amount: 1 }]);
  assert.deepEqual(r.results.map(v => [v.name, v.amount, v.independent_probability]), [['jellynut-seed', 1, 0.02], ['jelly', 4, undefined]], 'a seed is 2% of a craft');
  assert.equal(r.energy_required, 1);
  assert.deepEqual(r.categories, ['organic', 'crafting']);
  assert.equal(r.allow_productivity, true);
  assert.equal(b.crafting_speed, 2);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.equal(b.module_slots, 4);
  assert.equal(b.energy_usage, '500kW');
  assert.deepEqual(p.modules['productivity-module-2'].effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.entities.jellystem.growth_ticks, 18000);
  assert.deepEqual(p.entities.jellystem.minable_results, [{ type: 'item', name: 'jellynut', amount: 50 }]);
  assert.ok(p.entities.jellystem.tile_restriction.includes('natural-jellynut-soil'));
  assert.equal(p.items['jellynut-seed'].plant_result, 'jellystem');
  assert.equal(p.entities['agricultural-tower'].radius, 3);
  assert.equal(p.entities['agricultural-tower'].input_inventory_size, 3);
  assert.equal(p.items.jelly.spoil_ticks, 14400);
  assert.equal(p.items.jellynut.spoil_ticks, 216000);
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester');
  assert.equal(p.entities['passive-provider-chest'].logistic_mode, 'passive-provider');
  assert.ok(p.entities['fast-inserter'].filter_count >= 2);
});

test('agri-03: the figures follow from the recipe and the four modules (speed 1.2, 1.74x, 1.7 MW)', () => {
  const z = sizing(p);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9);
  assert.ok(Math.abs(z.productivity - 0.74) < 1e-9);
  assert.ok(Math.abs(z.powerWatts - 1.7e6) < 1);
  assert.deepEqual(TARGETS, { jelly: 191 });
  assert.ok(Math.abs(z.perMinute.jelly - 191) < 1e-9);
  assert.ok(Math.abs(z.perMinute.jellynut - 27.44) < 0.01);
  assert.ok(Math.abs(z.perMinute['jellynut-seed'] - 0.955) < 1e-9);
  assert.ok(Math.abs(z.perMinute.nutrients - 19.44) < 0.01);
  assert.equal(z.craftsPerMinuteMax, 72);
  assert.ok(Math.abs(z.duty - 0.381) < 0.001);
  assert.ok(Math.abs(z.tree.treesNeeded - 2.744) < 0.001);
  assert.ok(Math.abs(z.tree.seedsNeeded - 0.549) < 0.001);
  assert.equal(z.tree.fruitPerTreeMinute, 10);
  assert.equal(z.maxPerMinute.nutrients, 51);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['IN-1', 'nutrients', 'belt', 'north', 19.4, 51], ['IN-2', 'jellynut-seed', 'requester-chest', 'north', 0.95, 2.51]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['OUT-1', 'jelly', 'belt', 'south', 191, 277.2], ['OUT-2', 'jellynut-seed', 'provider-chest', 'north', 0.95, 2.51]]);
});

test('agri-03: every port stands on the brief\'s world tile', () => {
  const at = id => [...m.inputPorts, ...m.outputPorts].find(x => x.id === id).worldCentre;
  assert.deepEqual(m.worldOrigin, { x: 180, y: 53 });
  assert.deepEqual(at('IN-1'), { x: 185.5, y: 54.5 });
  assert.deepEqual(at('IN-2'), { x: 192.5, y: 53.5 });
  assert.deepEqual(at('OUT-1'), { x: 180.5, y: 57.5 });
  assert.deepEqual(at('OUT-2'), { x: 186.5, y: 54.5 });
  assert.deepEqual(m.tower.world, { x: 192.5, y: 56.5 });
  assert.equal(m.outputPorts[0].flow, 'south');
  assert.equal(m.inputPorts[0].flow, 'south');
  const world = e => ({ x: e.position.x + 180, y: e.position.y + 53 });
  const where = (name, x, y) => es.filter(e => e.name === name && world(e).x === x && world(e).y === y).length;
  assert.equal(where('biochamber', 186.5, 57.5), 1);
  for (const [x, y] of [[190.5, 55.5], [190.5, 57.5], [188.5, 57.5], [184.5, 56.5], [184.5, 58.5], [186.5, 55.5], [185.5, 55.5], [192.5, 54.5]]) assert.equal(where('fast-inserter', x, y), 1, `inserter ${x},${y}`);
  for (const [x, y] of [[189.5, 55.5], [189.5, 56.5], [189.5, 57.5], [183.5, 56.5], [183.5, 58.5], [183.5, 57.5], [180.5, 57.5], [185.5, 54.5]]) assert.equal(where('fast-transport-belt', x, y), 1, `belt ${x},${y}`);
});

test('agri-03: one tower, one chamber on the fixed recipe with four modules requested, filtered arms, two chests, nothing else', () => {
  assert.deepEqual(m.products, ['jelly', 'jellynut-seed']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe]), [['biochamber', 'jellynut-processing']]);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'jellynut-processing'));
  assert.deepEqual(m.footprint.counts, { 'agricultural-tower': 1, biochamber: 1, 'display-panel': 5, 'fast-inserter': 8, 'fast-transport-belt': 10, 'passive-provider-chest': 1, 'requester-chest': 1, substation: 1 });
  const chamber = es.find(e => e.name === 'biochamber');
  assert.deepEqual(chamber.items.map(i => [i.id.name, i.items.in_inventory.map(s => [s.inventory, s.stack, s.count])]), [['productivity-module-2', [[4, 0, 1], [4, 1, 1], [4, 2, 1], [4, 3, 1]]]]);
  const arms = es.filter(e => e.use_filters);
  assert.equal(arms.length, 4);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === JELLY_ARM_FILTER.join()).length, 2);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === 'jellynut-seed').length, 1);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === 'nutrients').length, 1);
  const req = es.find(e => e.name === 'requester-chest');
  assert.deepEqual(req.request_filters, { sections: [{ index: 1, filters: [{ index: 1, name: 'jellynut-seed', quality: 'normal', comparator: '=', count: 30 }] }] });
  assert.equal(SEED_REQUEST, 30);
  assert.equal(es.filter(e => e.name === 'substation').length, 1);
  assert.ok(es.every(e => !/beacon|splitter|underground|pipe|stack-inserter|bulk-inserter|roboport/.test(e.name)));
});

test('agri-03: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
});

test('agri-03: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [14, 8, 112]);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [14, 8, 112]);
  assert.deepEqual(m.footprint.worldBounds, { x0: 180, y0: 53, x1: 193, y1: 60 });
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.item, x.tile, x.worldTile]), m.inputPorts.map(x => [x.id, x.item, x.tile, x.worldTile]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.item, x.tile, x.worldTile]), m.outputPorts.map(x => [x.id, x.item, x.tile, x.worldTile]));
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only/i.test(text), 'without a passing report for this exact string the README says static only');
});

test('agri-03: the scenarios are the brief\'s (a) steady and blocked, (c) fuel cut, (d) ceiling, plus cold loop, bootstrap and long block', () => {
  const want = scenarios(m);
  assert.deepEqual(Object.keys(want), ['throttled', 'fuel cut', 'cold loop', 'bootstrap', 'long block', 'ceiling']);
  const steady = want.throttled.phases.find(ph => ph.name === 'steady');
  assert.equal(steady.ticks, 30 * 3600);
  assert.equal(steady.draw, 191);
  assert.deepEqual(steady.expect.drawRange, { min: 181.45, max: 200.55 });
  assert.equal(DRAW_SHARE, 0.05); assert.equal(FLOOR_SEEDS, 0.5); assert.equal(RECOVERY_SHARE, 0.95);
  assert.equal(steady.expect.minSeeds, 0.5);
  assert.ok(want.throttled.phases.some(ph => ph.draw === 'none' && ph.expect.stopped && ph.expect.towerStopped && ph.expect.noLoss));
  assert.ok(want['fuel cut'].phases.some(ph => ph.nutrients === 'none' && ph.expect.stopped && ph.expect.maxDrawn === 0));
  assert.ok(want.ceiling.phases.some(ph => ph.fruitSink && ph.topUpSeeds && ph.nutrients === 'none'));
  assert.equal(want['cold loop'].plant, 3);
});

test('agri-03: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.blueprintSha256, m.candidateSha256); }
  const ms = report.measured;
  assert.ok(Math.abs(ms.steady.jellyPerMinute - 191) <= 191 * 0.05);
  assert.ok(ms.steady.seedsPerMinute >= 0.5);
  assert.ok(ms.transitSeconds <= 60);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('agri-03: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
