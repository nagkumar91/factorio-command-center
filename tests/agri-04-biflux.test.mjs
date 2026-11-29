// Biflux (blueprint-sources/agri-supplies/04-biflux): bioflux from yumako mash and jelly in two biochambers with 4 x productivity-module-2.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope, ORIGIN } from '../scripts/agri-supplies/04-biflux/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/04-biflux/audit.mjs';
import { design, sizing, TARGETS } from '../scripts/agri-supplies/04-biflux/design.mjs';
import { readme } from '../scripts/agri-supplies/04-biflux/readme.mjs';
import { scenarios, FLOOR_SHARE } from '../scripts/agri-supplies/04-biflux/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/04-biflux/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('biflux: the pinned recipe, machine, module and fuel are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes.bioflux, b = p.entities.biochamber, mod = p.items['productivity-module-2'];
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'yumako-mash', amount: 15 }, { type: 'item', name: 'jelly', amount: 12 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'bioflux', amount: 4 }]);
  assert.equal(r.energy_required, 6);
  assert.equal(r.allow_productivity, true);
  assert.equal(r.surface_conditions, undefined, 'the recipe has no surface condition');
  assert.deepEqual(r.categories, ['organic']);
  assert.deepEqual(b.crafting_categories, ['organic']);
  assert.equal(b.crafting_speed, 2);
  assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.deepEqual(b.energy_source.fuel_categories, ['nutrients']);
  assert.equal(b.energy_usage, '500kW');
  assert.deepEqual(mod.effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.items.nutrients.spoil_ticks, 18000);
  assert.equal(p.items['yumako-mash'].spoil_ticks, 10800);
  assert.equal(p.items.jelly.spoil_ticks, 14400);
  assert.equal(p.items.bioflux.spoil_ticks, 432000);
  assert.deepEqual(p.recipes['nutrients-from-bioflux'].ingredients, [{ type: 'item', name: 'bioflux', amount: 5 }]);
  assert.equal(p.entities['bulk-inserter'].bulk, true);
});

test('biflux: two chambers meet the targets; every figure follows from the recipe', () => {
  const z = sizing(p);
  assert.equal(z.machinesNeeded, 2);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9);
  assert.equal(z.power, 1.7e6);
  assert.ok(Math.abs(z.bioPerCraft - 6.96) < 1e-9);
  assert.equal(z.secondsPerCraft, 5);
  assert.equal(z.nutrientsPerCraft, 4.25);
  assert.equal(z.craftsPerMinuteEach, 12);
  assert.deepEqual(TARGETS, { 'bioflux-nutrient-chamber': 76.1, 'bioflux-pack-line': 34.5 });
  assert.ok(Math.abs(z.duty.BF1 - 0.911) < 0.001 && Math.abs(z.duty.BF2 - 0.413) < 0.001);
  assert.ok(Math.abs(z.perMinute.bioflux - 110.6) < 1e-9);
  assert.ok(Math.abs(z.perMinute['yumako-mash'] - 238.36) < 0.01 && Math.abs(z.perMinute.jelly - 190.69) < 0.01);
  assert.ok(Math.abs(z.perMinute.nutrientsBF1 - 46.47) < 0.01 && Math.abs(z.perMinute.nutrientsBF2 - 21.07) < 0.01);
  assert.ok(Math.abs(z.maxPerMinuteEach.bioflux - 83.52) < 0.01);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.perMinute]), [['IN-1', 'yumako-mash', 'belt', 119.2], ['IN-2', 'yumako-mash', 'belt', 119.2], ['IN-3', 'jelly', 'belt', 190.7], ['IN-4', 'nutrients', 'inserter', 46.5], ['IN-5', 'nutrients', 'belt', 21.1]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.perMinute]), [['OUT-1', 'bioflux', 'inserters', 76.1], ['OUT-2', 'bioflux', 'belt', 34.5]]);
});

test('biflux: the ports sit on the world tiles the neighbouring briefs need', () => {
  assert.deepEqual(m.worldOrigin, ORIGIN);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.worldTile.x, x.worldTile.y]), [['IN-1', 171.5, 57.5], ['IN-2', 171.5, 61.5], ['IN-3', 180.5, 57.5], ['IN-4', 178.5, 55.5], ['IN-5', 179.5, 64.5]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.worldTile.x, x.worldTile.y]), [['OUT-1', 176.5, 55.5], ['OUT-2', 177.5, 64.5]]);
  assert.deepEqual(m.machines.map(x => [x.role.split(':')[0], x.worldCentre.x, x.worldCentre.y]), [['BF1', 177.5, 57.5], ['BF2', 177.5, 61.5]]);
});

test('biflux: two biochambers on bioflux with four modules each, bulk and fast arms, belts, four spoilage chests, nothing else', () => {
  assert.deepEqual(m.products, ['bioflux']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe]), [['biochamber', 'bioflux'], ['biochamber', 'bioflux']]);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'bioflux'));
  for (const c of es.filter(e => e.name === 'biochamber')) assert.deepEqual(c.items, [{ id: { name: 'productivity-module-2', quality: 'normal' }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack, count: 1 })) } }]);
  assert.deepEqual(m.footprint.counts, { biochamber: 2, 'bulk-inserter': 10, 'display-panel': 8, 'fast-inserter': 7, 'fast-transport-belt': 21, 'steel-chest': 4, substation: 1 });
  assert.ok(es.every(e => !/beacon|splitter|underground|pipe|stack-inserter/.test(e.name)));
  const filtered = es.filter(e => e.use_filters);
  assert.equal(filtered.length, 7);
  assert.equal(filtered.filter(e => e.filters.map(f => f.name).join() === 'spoilage').length, 4);
  assert.equal(filtered.filter(e => e.filters.map(f => f.name).join() === 'bioflux').length, 3);
  assert.equal(es.filter(e => e.name === 'substation').length, 1);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [10, 11, 110]);
});

test('biflux: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  assert.ok(audit.checksTotal >= 40);
});

test('biflux: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [10, 11, 110]);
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
  if (!proven) assert.ok(/Static only/.test(text), 'without a passing report for this exact string the README says static only');
});

test('biflux: the native report, if present, is for exactly this string and passed every scenario', t => {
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
  assert.ok(report.measured.steady.outputs.total >= 105);
  assert.ok(report.measured.steady.outputs['bioflux to the nutrient chamber (OUT-1)'] >= 74 && report.measured.steady.outputs['bioflux on B-OUT (OUT-2)'] >= 33);
  assert.ok(report.measured.steady.maxAgeSeconds['yumako-mash'] <= 90);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('biflux: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git here'); }
  assert.equal(out.trim(), '');
});
