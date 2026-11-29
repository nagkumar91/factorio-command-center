// Jellynut processing for the closed agricultural loop, revision 6, belt-free (blueprint-sources/agri-supplies/rev6/03-jellynut-processing): tower T2 and one biochamber,
// jelly and seeds by crates and robots. Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/rev6/03-jellynut-processing/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/rev6/03-jellynut-processing/audit.mjs';
import { design, sizing, TARGETS, JELLY_ARM_FILTER, SEED_REQUEST, FUEL_REQUEST, JELLY_CAP } from '../scripts/agri-supplies/rev6/03-jellynut-processing/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/03-jellynut-processing/readme.mjs';
import { scenarios, DRAW_SHARE, FLOOR_SEEDS, RECOVERY_SHARE } from '../scripts/agri-supplies/rev6/03-jellynut-processing/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/03-jellynut-processing/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('agri6-03: the pinned recipe, machine, module, tower, plant, chests and bulk inserter are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['jellynut-processing'], b = p.entities.biochamber;
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'jellynut', amount: 1 }]);
  assert.deepEqual(r.results.map(v => [v.name, v.amount, v.independent_probability]), [['jellynut-seed', 1, 0.02], ['jelly', 4, undefined]], 'a seed is 2% of a craft');
  assert.equal(r.energy_required, 1);
  assert.equal(r.allow_productivity, true);
  assert.equal(b.crafting_speed, 2);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.equal(b.module_slots, 4);
  assert.deepEqual(p.modules['productivity-module-2'].effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.entities.jellystem.growth_ticks, 18000);
  assert.deepEqual(p.entities.jellystem.minable_results, [{ type: 'item', name: 'jellynut', amount: 50 }]);
  assert.equal(p.entities['agricultural-tower'].radius, 3);
  assert.equal(p.items.jelly.spoil_ticks, 14400);
  assert.equal(p.items.jelly.stack_size, 100, 'a jelly stack holds 100: a requester above 100 holds a second stack');
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester');
  assert.equal(p.entities['passive-provider-chest'].logistic_mode, 'passive-provider');
  assert.ok(p.entities['fast-inserter'].filter_count >= 2 && p.entities['bulk-inserter'].filter_count >= 2);
  assert.equal(p.entities['bulk-inserter'].circuit_wire_max_distance, 9);
  assert.ok(p.recipes['bulk-inserter'] && p.items['bulk-inserter']);
});

test('agri6-03: the figures follow from the recipe and the four modules (speed 1.2, 1.74x, 1.7 MW), the robot trips from the brief\'s arithmetic', () => {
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
  assert.ok(Math.abs(z.tree.treesNeeded - 2.744) < 0.001);
  assert.equal(z.maxPerMinute.nutrients, 51);
  assert.equal(SEED_REQUEST, 30); assert.equal(FUEL_REQUEST, 39);
  assert.equal(z.robots.speedTilesPerSecond, 8.25);
  const l = Object.fromEntries(z.robots.links.map(x => [x.name, x]));
  assert.equal(l['S3 -> RQ-S2'].distance, 4); assert.ok(l['S3 -> RQ-S2'].busyBots < 1);
  assert.equal(l['nutrient provider -> RQ-N3'].distance, 5); assert.ok(l['nutrient provider -> RQ-N3'].perBotMinute > 30);
  assert.ok(z.robots.links.filter(x => x.item === 'jelly').every(x => x.distance > 10.9 && x.distance < 13.1));
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.request, x.perMinute, x.maxPerMinute]), [['IN-1', 'nutrients', 'requester-chest', 39, 19.4, 51], ['IN-2', 'jellynut-seed', 'requester-chest', 30, 0.95, 2.51]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.perMinute, x.maxPerMinute]), [['OUT-1', 'jelly', 'provider-chest', 95.5, 138.6], ['OUT-2', 'jelly', 'provider-chest', 95.5, 138.6], ['OUT-3', 'jellynut-seed', 'provider-chest', 0.95, 2.51]]);
});

test('agri6-03: every port and crate stands on the brief\'s world tile', () => {
  const at = id => [...m.inputPorts, ...m.outputPorts].find(x => x.id === id).worldCentre;
  assert.deepEqual(m.worldOrigin, { x: 184, y: 53 });
  assert.deepEqual(at('IN-1'), { x: 188.5, y: 59.5 });
  assert.deepEqual(at('IN-2'), { x: 192.5, y: 53.5 });
  assert.deepEqual(at('OUT-1'), { x: 185.5, y: 55.5 });
  assert.deepEqual(at('OUT-2'), { x: 185.5, y: 57.5 });
  assert.deepEqual(at('OUT-3'), { x: 188.5, y: 53.5 });
  assert.deepEqual(m.tower.world, { x: 192.5, y: 56.5 });
  const world = e => ({ x: e.position.x + 184, y: e.position.y + 53 });
  const where = (name, x, y) => es.filter(e => e.name === name && world(e).x === x && world(e).y === y).length;
  assert.equal(where('biochamber', 188.5, 56.5), 1);
  for (const [x, y] of [[190.5, 56.5], [188.5, 54.5], [192.5, 54.5], [188.5, 58.5]]) assert.equal(where('fast-inserter', x, y), 1, `inserter ${x},${y}`);
  for (const [x, y] of [[186.5, 55.5], [186.5, 57.5]]) assert.equal(where('bulk-inserter', x, y), 1, `bulk inserter ${x},${y}`);
});

test('agri6-03: one tower, one chamber on the fixed recipe with four modules requested, filtered arms, wired and gated jelly arms, five chests, no belt', () => {
  assert.deepEqual(m.products, ['jelly', 'jellynut-seed']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe]), [['biochamber', 'jellynut-processing']]);
  assert.deepEqual(m.footprint.counts, { 'agricultural-tower': 1, biochamber: 1, 'bulk-inserter': 2, 'display-panel': 6, 'fast-inserter': 4, 'passive-provider-chest': 3, 'requester-chest': 2, substation: 1 });
  assert.ok(es.every(e => !/belt|underground|splitter|pipe|stack-inserter|roboport|beacon/.test(e.name)), 'no belt');
  const chamber = es.find(e => e.name === 'biochamber');
  assert.deepEqual(chamber.items.map(i => [i.id.name, i.items.in_inventory.map(s => [s.inventory, s.stack, s.count])]), [['productivity-module-2', [[4, 0, 1], [4, 1, 1], [4, 2, 1], [4, 3, 1]]]]);
  const arms = es.filter(e => e.use_filters);
  assert.equal(arms.length, 4);
  assert.equal(arms.filter(e => e.name === 'bulk-inserter' && e.filters.map(f => f.name).join() === JELLY_ARM_FILTER.join()).length, 2);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === 'jellynut-seed').length, 1);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === 'nutrients').length, 1);
  const gated = es.filter(e => e.control_behavior);
  assert.equal(gated.length, 2);
  assert.ok(gated.every(e => e.name === 'bulk-inserter' && e.control_behavior.circuit_enabled === true && e.control_behavior.circuit_condition.first_signal.name === 'jelly' && e.control_behavior.circuit_condition.comparator === '<' && e.control_behavior.circuit_condition.constant === JELLY_CAP));
  assert.equal(JELLY_CAP, 20, 'the native findings: the cap is 20, not the brief\'s 95');
  const wires = es.flatMap(e => e.wires || []);
  assert.equal(wires.length, 2);
  for (const [a, ac, b, bc] of wires) { assert.equal(ac, 1); assert.equal(bc, 1); assert.equal(es[a - 1].name, 'passive-provider-chest'); assert.equal(es[b - 1].name, 'bulk-inserter'); }
  const requests = es.filter(e => e.name === 'requester-chest').map(e => e.request_filters.sections[0].filters.map(f => [f.name, f.count]));
  assert.deepEqual(requests, [[['jellynut-seed', 30]], [['nutrients', 39]]]);
  assert.equal(es.filter(e => e.name === 'substation').length, 1);
});

test('agri6-03: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
});

test('agri6-03: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(m.revision, 6);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [10, 8, 80]);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [10, 8, 80]);
  assert.deepEqual(m.footprint.worldBounds, { x0: 184, y0: 53, x1: 193, y1: 60 });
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
  if (!proven) assert.ok(/static only/i.test(text), 'without a passing report for this exact string the README says static only');
});

test('agri6-03: the scenarios are the brief\'s (a)(d) steady, (b) full chests, (c) fuel cut, (e) ceiling, plus cold loop, bootstrap and the three measured variants', () => {
  const want = scenarios(m);
  assert.deepEqual(Object.keys(want), ['throttled', 'full chests', 'fuel cut', 'cold loop', 'bootstrap', 'ceiling', 'cap 95', 'requests 262-119', 'requests 131-60']);
  const steady = want.throttled.phases.find(ph => ph.name === 'steady');
  assert.equal(steady.ticks, 30 * 3600);
  assert.equal(steady.draw, 191);
  assert.deepEqual(steady.expect.drawRange, { min: 181.45, max: 200.55 });
  assert.equal(DRAW_SHARE, 0.05); assert.equal(FLOOR_SEEDS, 0.5); assert.equal(RECOVERY_SHARE, 0.95);
  assert.equal(steady.expect.minSeeds, 0.5);
  assert.equal(steady.expect.maxAge, 3);
  assert.deepEqual(want.throttled.requests, [100, 100]);
  assert.deepEqual(want['requests 262-119'].requests, [262, 119]);
  assert.equal(want['cap 95'].cap, 95);
  assert.ok(want['full chests'].phases.some(ph => ph.draw === 'none' && ph.expect.stopped && ph.expect.towerStopped && ph.expect.noLoss && ph.expect.pjFull === JELLY_CAP));
  assert.ok(want['fuel cut'].phases.some(ph => ph.nutrients === 'none' && ph.expect.stopped && ph.expect.maxDrawn === 0 && ph.expect.noSpoilageAtEnd));
  assert.ok(want.ceiling.phases.some(ph => ph.fruitSink && ph.topUpSeeds && ph.nutrients === 'none'));
  assert.equal(want['cold loop'].plant, 3);
});

test('agri6-03: the native report, if present, is for exactly this string and passed every scenario', t => {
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
  assert.ok(ms.steady.maxAgeAtDrawMinutes <= 3);
  assert.ok(ms.steady.providerChestMax <= JELLY_CAP + 12);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('agri6-03: no other revision or blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/agri-supplies/03-jellynut-processing', 'scripts/agri-supplies/03-jellynut-processing', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
