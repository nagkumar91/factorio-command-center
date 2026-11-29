// Yumako processing of the agricultural loop (blueprint-sources/agri-supplies/02-yumako-processing, brief 2): two biochambers with four productivity module 2 each.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/02-yumako-processing/lib.mjs';
import { auditBlueprint, BRIEF } from '../scripts/agri-supplies/02-yumako-processing/audit.mjs';
import { design, sizing, ANCHOR, TARGETS, SEED_ARM_FILTER, MASH_ARM } from '../scripts/agri-supplies/02-yumako-processing/design.mjs';
import { readme } from '../scripts/agri-supplies/02-yumako-processing/readme.mjs';
import { scenarios, MASH_RANGE, SEED_RANGE } from '../scripts/agri-supplies/02-yumako-processing/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/02-yumako-processing/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);
const worldOf = e => ({ x: ANCHOR.x + e.position.x, y: ANCHOR.y + e.position.y });

test('agri-02: the pinned recipe, machine, module, inserters and chest are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['yumako-processing'], b = p.entities.biochamber, mod = p.modules['productivity-module-2'];
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'yumako', amount: 1 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'yumako-seed', amount: 1, independent_probability: 0.02 }, { type: 'item', name: 'yumako-mash', amount: 2 }]);
  assert.equal(r.energy_required, 1);
  assert.equal(r.allow_productivity, true);
  assert.equal(b.crafting_speed, 2); assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.deepEqual(b.energy_source.fuel_categories, ['nutrients']); assert.equal(b.energy_usage, '500kW');
  assert.deepEqual(mod.effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.items['yumako-mash'].spoil_ticks, 10800);
  assert.equal(p.items['yumako-seed'].stack_size, 10);
  assert.equal(p.entities['passive-provider-chest'].inventory_size, 48);
  assert.equal(p.entities['medium-electric-pole'].supply_area_distance, 3.5);
  assert.ok(p.entities['bulk-inserter'].filter_count >= 1 && p.entities['fast-inserter'].filter_count >= 2);
});

test('agri-02: the cell figures follow from the recipe, machine and modules (productivity 1.74, speed 1.2, 0.85 nutrients a second)', () => {
  const z = sizing(p);
  assert.ok(Math.abs(1 + z.productivity - 1.74) < 1e-9);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9);
  assert.equal(z.powerWatts, 1.7e6);
  assert.ok(Math.abs(z.nutrientsPerSecondWhileCrafting - 0.85) < 1e-9);
  assert.ok(Math.abs(z.craftsPerMinuteEach - 72) < 1e-9);
  assert.deepEqual(TARGETS, { yumako: 68.5 });
  assert.ok(Math.abs(z.perMinute['yumako-mash'] - 238.38) < 0.01 && Math.abs(z.perMinute['yumako-seed'] - 2.3838) < 0.001 && Math.abs(z.perMinute.nutrients - 48.52) < 0.01 && Math.abs(z.perMinute.nutrientsEach - 24.26) < 0.01);
  assert.ok(Math.abs(z.maxPerMinute['yumako-mash'] - 501.12) < 0.01 && Math.abs(z.maxPerMinuteEach['yumako-mash'] - 250.56) < 0.01);
  assert.ok(z.craftsPerMinuteEach >= TARGETS.yumako, 'one chamber alone carries the fruit (brief case (c))');
  assert.equal(z.mashLifeSeconds, 180);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['IN-FRUIT', 'yumako', 'belt', 'west', 68.5, 144], ['N1', 'nutrients', 'belt', 'north', 24.3, 51], ['N2', 'nutrients', 'belt', 'south', 24.3, 51]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute]), [['M-OUT-1', 'yumako-mash', 'belt', 'east', 119.2], ['M-OUT-2', 'yumako-mash', 'belt', 'east', 119.2], ['SEED-1', 'yumako-seed', 'chest', 'north', 1.2], ['SEED-2', 'yumako-seed', 'chest', 'south', 1.2]]);
});

test('agri-02: two chambers with four prod-2 each, the brief\'s coordinates, filters and ports', () => {
  assert.deepEqual(m.products, ['yumako-mash', 'yumako-seed']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe, x.role, x.world, x.modules]), [['biochamber', 'yumako-processing', 'YP1', { x: 168.5, y: 57.5 }, { name: 'productivity-module-2', count: 4 }], ['biochamber', 'yumako-processing', 'YP2', { x: 168.5, y: 61.5 }, { name: 'productivity-module-2', count: 4 }]]);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'yumako-processing'));
  assert.ok(es.filter(e => e.name === 'biochamber').every(e => e.items.length === 1 && e.items[0].id.name === 'productivity-module-2' && e.items[0].items.in_inventory.length === 4));
  assert.ok(es.every(e => !/beacon|splitter|underground|pipe|stack-inserter|substation/.test(e.name)));
  assert.deepEqual(m.footprint.counts, { biochamber: 2, 'bulk-inserter': 2, 'display-panel': 8, 'fast-inserter': 6, 'medium-electric-pole': 2, 'passive-provider-chest': 2, 'transport-belt': 11 });
  assert.equal(MASH_ARM, 'bulk-inserter');
  const mash = es.filter(e => e.name === 'bulk-inserter'), seeds = es.filter(e => e.filters?.[0]?.name === 'yumako-seed');
  assert.deepEqual(mash.map(e => [worldOf(e), e.filters.map(f => f.name)]), [[{ x: 170.5, y: 57.5 }, ['yumako-mash']], [{ x: 170.5, y: 61.5 }, ['yumako-mash']]]);
  assert.deepEqual(seeds.map(e => [worldOf(e), e.filters.map(f => f.name)]), [[{ x: 169.5, y: 55.5 }, SEED_ARM_FILTER], [{ x: 169.5, y: 63.5 }, SEED_ARM_FILTER]]);
  const at = Object.fromEntries([...m.inputPorts, ...m.outputPorts].map(x => [x.id, x.world]));
  assert.deepEqual(at, { 'IN-FRUIT': { x: 165.5, y: 55.5 }, N1: { x: 167.5, y: 54.5 }, N2: { x: 167.5, y: 64.5 }, 'M-OUT-1': { x: 171.5, y: 57.5 }, 'M-OUT-2': { x: 171.5, y: 61.5 }, 'SEED-1': { x: 169.5, y: 54.5 }, 'SEED-2': { x: 169.5, y: 64.5 } });
  const fruit = es.filter(e => e.name === 'transport-belt' && ANCHOR.x + e.position.x === 165.5);
  assert.deepEqual(fruit.map(e => ANCHOR.y + e.position.y), [55.5, 56.5, 57.5, 58.5, 59.5, 60.5, 61.5]);
  assert.ok(fruit.every(e => e.direction === 8));
  assert.deepEqual(BRIEF.box, { left: 164, right: 175, top: 53, bottom: 66 });
});

test('agri-02: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
});

test('agri-02: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [7, 11, 77]);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [7, 11, 77]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.item, x.tile, x.world]), m.inputPorts.map(x => [x.id, x.item, x.tile, x.world]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.item, x.tile, x.world]), m.outputPorts.map(x => [x.id, x.item, x.tile, x.world]));
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only/.test(text), 'without a passing report for this exact string the README says static only');
});

test('agri-02: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); }
  const s = report.measured.steady.outputsPerMinute;
  assert.ok(s['yumako-mash'] >= MASH_RANGE[0] && s['yumako-mash'] <= MASH_RANGE[1], 'mash 238 +-5% a minute');
  assert.ok(s['yumako-seed'] >= SEED_RANGE[0] && s['yumako-seed'] <= SEED_RANGE[1], 'seeds 2.4 +-0.8 a minute');
  assert.ok(report.measured.fuelCut.N1CutMashPerMinute >= MASH_RANGE[0], 'YP2 alone carries the fruit when N1 is cut');
  assert.ok(report.measured.atTheLimit.mashPerChamberPerSecond['M-OUT-1'] >= 4 && report.measured.atTheLimit.mashPerChamberPerSecond['M-OUT-2'] >= 4, 'one bulk inserter carries a whole chamber');
  assert.ok(report.measured.steady.worstMashAgeAtMashTilesSeconds <= 20);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('agri-02: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
