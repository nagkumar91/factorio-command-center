// Yumako processing line for Gleba (blueprint-sources/gleba-supplies/processing): yumako mash and seeds from yumako fruit, one biochamber.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/gleba-supplies/processing/lib.mjs';
import { auditBlueprint } from '../scripts/gleba-supplies/processing/audit.mjs';
import { design, sizing, TARGETS, MASH_ARM_FILTER } from '../scripts/gleba-supplies/processing/design.mjs';
import { readme } from '../scripts/gleba-supplies/processing/readme.mjs';
import { scenarios, FLOOR_SHARE } from '../scripts/gleba-supplies/processing/scenario.mjs';
import { summarize } from '../scripts/gleba-supplies/processing/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('processing: the pinned recipe, machine and fuel are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['yumako-processing'], b = p.entities.biochamber;
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'yumako', amount: 1 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'yumako-seed', amount: 1, independent_probability: 0.02 }, { type: 'item', name: 'yumako-mash', amount: 2 }], 'a seed is 2% of a craft, not one per fruit');
  assert.equal(r.energy_required, 1);
  assert.deepEqual(r.categories, ['organic', 'crafting']);
  assert.deepEqual(b.crafting_categories, ['organic']);
  assert.equal(b.crafting_speed, 2);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.deepEqual(b.energy_source, { type: 'burner', fuel_categories: ['nutrients'], burner_usage: 'nutrients', effectivity: 1, fuel_inventory_size: 1 });
  assert.equal(b.energy_usage, '500kW');
  assert.deepEqual(p.items.nutrients.fuel_categories, ['nutrients']);
  for (const n of ['yumako', 'yumako-mash', 'yumako-seed']) assert.deepEqual(p.items[n].fuel_categories, ['chemical'], n + ' cannot fuel a biochamber');
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.items['yumako-mash'].spoil_ticks, 10800);
  assert.deepEqual(p.recipes['carbon-fiber'].ingredients.find(v => v.name === 'yumako-mash'), { type: 'item', name: 'yumako-mash', amount: 10 });
  assert.ok(p.entities['fast-inserter'].filter_count >= 2);
});

test('processing: one biochamber meets the target; the figures follow from the recipe', () => {
  const z = sizing(p);
  assert.deepEqual(z.machinesNeeded, { 'yumako-processing': 1 });
  assert.deepEqual(z.requiredCraftsPerMinute, { 'yumako-processing': 100 });
  assert.deepEqual(z.craftsPerMinuteEach, { 'yumako-processing': 120 });
  assert.deepEqual(z.perMinute, { yumako: 100, 'yumako-mash': 300, 'yumako-seed': 3, nutrients: 12.5 });
  assert.equal(z.maxPerMinute.yumako, 120);
  assert.equal(z.maxPerMinute['yumako-mash'], 360);
  assert.equal(z.maxPerMinute.nutrients, 15);
  assert.ok(Math.abs(z.maxPerMinute['yumako-seed'] - 3.6) < 1e-9);
  assert.equal(z.fruitIfNoBaseProductivity, 150, 'without the base productivity it would take 150 fruit a minute, as the brief assumed');
  assert.equal(z.carbonFiberPerMinute, 30);
  assert.deepEqual(TARGETS, { 'yumako-mash': 300 });
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['IN-1', 'yumako', 'belt', 'west', 100, 120], ['IN-2', 'nutrients', 'belt', 'south', 12.5, 15]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['OUT-1', 'yumako-mash', 'belt', 'east', 300, 360], ['OUT-2', 'yumako-seed', 'belt', 'south', 3, 3.6]]);
});

test('processing: one recipe, one machine, filtered output arms, nothing else', () => {
  assert.deepEqual(m.products, ['yumako-mash', 'yumako-seed']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe]), [['biochamber', 'yumako-processing']]);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'yumako-processing'));
  assert.ok(es.every(e => !e.items && !/beacon|splitter|underground|chest|pipe|stack-inserter|bulk-inserter/.test(e.name)));
  assert.deepEqual(m.footprint.counts, { biochamber: 1, 'display-panel': 5, 'fast-inserter': 7, 'fast-transport-belt': 11, substation: 1 });
  const arms = es.filter(e => e.use_filters);
  assert.equal(arms.length, 4);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === 'yumako-mash,spoilage').length, 3);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === 'yumako-seed').length, 1);
  assert.equal(es.filter(e => e.name === 'substation').length, 1);
});

test('processing: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
});

test('processing: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [8, 6, 48]);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [8, 6, 48]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.item, x.tile]), m.inputPorts.map(x => [x.id, x.item, x.tile]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.item, x.tile]), m.outputPorts.map(x => [x.id, x.item, x.tile]));
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only/.test(text), 'without a passing report for this exact string the README says static only');
});

test('processing: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); }
  assert.equal(FLOOR_SHARE, 0.95);
  assert.ok(report.measured.steady.outputsPerMinute['yumako-mash'] >= 285);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('processing: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
