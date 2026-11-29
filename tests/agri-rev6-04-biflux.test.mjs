// Biflux revision 6 (blueprint-sources/agri-supplies/rev6/04-biflux): bioflux from yumako mash and jelly in two biochambers with 4 x productivity-module-2,
// belt-free (robots, requester and passive provider chests). Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope, ORIGIN } from '../scripts/agri-supplies/rev6/04-biflux/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/rev6/04-biflux/audit.mjs';
import { design, sizing, TARGETS, REQUESTS, PB_CAP } from '../scripts/agri-supplies/rev6/04-biflux/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/04-biflux/readme.mjs';
import { scenarios, FLOOR_SHARE } from '../scripts/agri-supplies/rev6/04-biflux/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/04-biflux/summary.mjs';
import { entry } from '../scripts/agri-supplies/rev6/04-biflux/register.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('biflux rev 6: the pinned recipe, machine, module, fuel and robots are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes.bioflux, b = p.entities.biochamber, mod = p.items['productivity-module-2'];
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'yumako-mash', amount: 15 }, { type: 'item', name: 'jelly', amount: 12 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'bioflux', amount: 4 }]);
  assert.equal(r.energy_required, 6);
  assert.equal(r.allow_productivity, true);
  assert.deepEqual(b.crafting_categories, ['organic']);
  assert.equal(b.crafting_speed, 2);
  assert.equal(b.module_slots, 4);
  assert.deepEqual(b.energy_source.fuel_categories, ['nutrients']);
  assert.deepEqual(mod.effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items['yumako-mash'].spoil_ticks, 10800);
  assert.equal(p.items.jelly.spoil_ticks, 14400);
  assert.equal(p.items.nutrients.spoil_ticks, 18000);
  assert.equal(p.items['yumako-mash'].stack_size, 100);
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester');
  assert.equal(p.entities['passive-provider-chest'].logistic_mode, 'passive-provider');
  assert.equal(p.entities['logistic-robot'].speed, 0.05);
  assert.equal(p.entities['bulk-inserter'].bulk, true);
});

test('biflux rev 6: two chambers meet the targets; every figure follows from the recipe and the robots from the technologies', () => {
  const z = sizing(p);
  assert.equal(z.machinesNeeded, 2);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9);
  assert.ok(Math.abs(z.bioPerCraft - 6.96) < 1e-9);
  assert.equal(z.nutrientsPerCraft, 4.25);
  assert.deepEqual(TARGETS, { 'bioflux-nutrient-chamber': 76.1, 'bioflux-pack-line': 34.5 });
  assert.ok(Math.abs(z.duty.BF1 - 0.911) < 0.001 && Math.abs(z.duty.BF2 - 0.413) < 0.001);
  assert.ok(Math.abs(z.perMinute.bioflux - 110.6) < 1e-9);
  assert.ok(Math.abs(z.perMinute['yumako-mash'] - 238.36) < 0.01 && Math.abs(z.perMinute.jelly - 190.69) < 0.01);
  assert.ok(Math.abs(z.perMinute.nutrientsBF1 - 46.47) < 0.01 && Math.abs(z.perMinute.nutrientsBF2 - 21.07) < 0.01);
  assert.deepEqual([z.robots.speedBonus, z.robots.storageBonus, z.robots.tilesPerSecond, z.robots.payload], [1.75, 2, 8.25, 3]);
  assert.deepEqual(Object.fromEntries(Object.entries(REQUESTS).map(([k, v]) => [k, [v.amount, v.brief]])), { 'RQ-M1': [100, 327], 'RQ-J1': [100, 262], 'RQ-N4': [93, 93], 'RQ-M2': [100, 149], 'RQ-J2': [100, 119], 'RQ-N5': [42, 42] });
  assert.equal(PB_CAP, 300);
});

test('biflux rev 6: the ports sit on the world tiles the brief names', () => {
  assert.deepEqual(m.worldOrigin, ORIGIN);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.chest, x.item, x.kind, x.worldTile.x, x.worldTile.y, x.request]), [
    ['IN-1', 'RQ-M1', 'yumako-mash', 'requester-chest', 174.5, 55.5, 100], ['IN-2', 'RQ-J1', 'jelly', 'requester-chest', 174.5, 57.5, 100], ['IN-3', 'RQ-N4', 'nutrients', 'requester-chest', 177.5, 53.5, 93],
    ['IN-4', 'RQ-M2', 'yumako-mash', 'requester-chest', 174.5, 60.5, 100], ['IN-5', 'RQ-J2', 'jelly', 'requester-chest', 174.5, 62.5, 100], ['IN-6', 'RQ-N5', 'nutrients', 'requester-chest', 177.5, 64.5, 42]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.kind, x.worldTile.x, x.worldTile.y]), [['OUT-1', 'direct', 179.5, 55.5], ['OUT-2', 'passive-provider-chest', 180.5, 61.5]]);
  assert.deepEqual(m.outputPorts[0].worldTiles, [{ x: 179.5, y: 55.5 }, { x: 179.5, y: 57.5 }]);
  assert.deepEqual(m.spoilagePorts.map(x => [x.chest, x.worldTile.x, x.worldTile.y]), [['SP-M1', 172.5, 55.5], ['SP-J1', 172.5, 57.5], ['SP-M2', 172.5, 60.5], ['SP-J2', 172.5, 62.5], ['SP-B1', 174.5, 56.5], ['SP-B2', 174.5, 61.5]]);
  assert.deepEqual(m.machines.map(x => [x.role.split(':')[0], x.worldCentre.x, x.worldCentre.y]), [['BF1', 177.5, 56.5], ['BF2', 177.5, 61.5]]);
});

test('biflux rev 6: two biochambers, six requesters, seven providers, the PB cap circuit, no belt, nothing else', () => {
  assert.deepEqual(m.products, ['bioflux']);
  assert.equal(m.revision, 6);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'bioflux'));
  for (const c of es.filter(e => e.name === 'biochamber')) assert.deepEqual(c.items, [{ id: { name: 'productivity-module-2', quality: 'normal' }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack, count: 1 })) } }]);
  assert.deepEqual(m.footprint.counts, { biochamber: 2, 'bulk-inserter': 6, 'display-panel': 13, 'fast-inserter': 9, 'passive-provider-chest': 7, 'requester-chest': 6, substation: 1 });
  assert.ok(es.every(e => !/belt|beacon|splitter|underground|pipe|stack-inserter/.test(e.name)));
  const filtered = es.filter(e => e.use_filters);
  assert.equal(filtered.length, 9);
  assert.equal(filtered.filter(e => e.filters.map(f => f.name).join() === 'spoilage').length, 6);
  assert.equal(filtered.filter(e => e.filters.map(f => f.name).join() === 'bioflux').length, 3);
  assert.deepEqual(bp.blueprint.wires.length, 1);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [9, 12, 108]);
});

test('biflux rev 6: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  assert.ok(audit.checksTotal >= 45);
});

test('biflux rev 6: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [9, 12, 108]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.item, x.tile, x.worldTile]), m.inputPorts.map(x => [x.id, x.item, x.tile, x.worldTile]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.item, x.tile, x.worldTile]), m.outputPorts.map(x => [x.id, x.item, x.tile, x.worldTile]));
  assert.deepEqual(ports.spoilage.map(x => [x.id, x.tile, x.worldTile]), m.spoilagePorts.map(x => [x.id, x.tile, x.worldTile]));
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only/.test(text), 'without a passing report for this exact string the README says static only');
});

test('biflux rev 6: the native report, if present, is for exactly this string and passed every scenario', t => {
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
  const s = report.measured.steady;
  assert.ok(s.outputs.total >= 105 && s.outputs['bioflux to NC (OUT-1)'] >= 74 && s.outputs['bioflux into PB (OUT-2)'] >= 33);
  assert.ok(report.measured.requesterOverRequestWorstRatio <= 2.2);
  assert.ok(report.measured.ample.maxAgeSeconds['yumako-mash'] <= 150 && report.measured.ample.maxAgeSeconds.jelly <= 180);
  assert.ok(report.measured.pbBlocked.pbMax <= PB_CAP + 2);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('biflux rev 6: the catalogue record is only made from this exact string and its passing report', async () => {
  const read = async f => JSON.parse(await fs.readFile(f, 'utf8'));
  const rec = await entry(read, 'agri');
  if (!report) return assert.equal(rec, null);
  assert.equal(rec.info.blueprintSha256, m.candidateSha256);
  assert.equal(rec.file, 'blueprint-sources/agri-supplies/rev6/04-biflux/blueprint.txt');
  assert.equal(rec.report, 'blueprint-sources/agri-supplies/rev6/04-biflux/native-report.json');
});

test('biflux rev 6: no other blueprint folder or revision is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/agri-supplies/01-yumako-farm', 'blueprint-sources/agri-supplies/02-yumako-processing', 'blueprint-sources/agri-supplies/03-jellynut-processing', 'blueprint-sources/agri-supplies/04-biflux', 'blueprint-sources/agri-supplies/05-nutrients', 'scripts/agri-supplies/04-biflux', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git here'); }
  assert.equal(out.trim(), '');
});
