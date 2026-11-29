// Egg cell (blueprint-sources/agri-supplies/06-egg-cell): nine biochambers, three sealed pentapod lineages, 60 agricultural science packs a minute.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope, allWires } from '../scripts/agri-supplies/06-egg-cell/lib.mjs';
import { auditBlueprint, fluidNetwork } from '../scripts/agri-supplies/06-egg-cell/audit.mjs';
import { design, sizing, TARGETS } from '../scripts/agri-supplies/06-egg-cell/design.mjs';
import { readme } from '../scripts/agri-supplies/06-egg-cell/readme.mjs';
import { scenarios, PROTOCOL_MODES, FLOOR_SHARE, AGE_LIMIT, EGG_PEAK } from '../scripts/agri-supplies/06-egg-cell/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/06-egg-cell/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('egg cell: the pinned recipes, chambers, modules and eggs are what the design assumes (checked against the dump, not the brief)', () => {
  const egg = p.recipes['pentapod-egg'], pack = p.recipes['agricultural-science-pack'], b = p.entities.biochamber;
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(egg.ingredients.map(i => [i.name, i.amount]), [['pentapod-egg', 1], ['nutrients', 30], ['water', 60]]);
  assert.deepEqual(egg.results, [{ type: 'item', name: 'pentapod-egg', amount: 2, ignored_by_stats: 1, ignored_by_productivity: 1, reset_freshness_on_craft: true }]);
  assert.equal(egg.energy_required, 15);
  assert.deepEqual(pack.ingredients.map(i => [i.name, i.amount]), [['bioflux', 1], ['pentapod-egg', 1]]);
  assert.equal(pack.energy_required, 4);
  assert.equal(b.crafting_speed, 2); assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.deepEqual(p.modules['productivity-module-2'].effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items['pentapod-egg'].spoil_ticks, 54000);
  assert.equal(p.items.nutrients.fuel_value, '2MJ'); assert.deepEqual(p.items.nutrients.fuel_categories, ['nutrients']);
  assert.equal(p.units['big-wriggler-pentapod-premature'].max_health, 400);
  assert.deepEqual(p.units['big-wriggler-pentapod-premature'].resistances, [{ percent: 50, type: 'laser' }]);
  assert.equal(p.entities['fast-underground-belt'].max_distance, 7);
  assert.equal(p.entities['laser-turret'].attack_parameters.range, 24);
  assert.equal(p.entities['storage-tank'].fluid_box.volume, 25000);
});

test('egg cell: the figures follow from the recipes (the brief\'s 6 egg and 3 pack chambers, 60 packs a minute)', () => {
  const z = sizing(p);
  assert.deepEqual(TARGETS, { 'agricultural-science-pack': 60 });
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9); assert.ok(Math.abs(z.productivity - 0.74) < 1e-9);
  assert.ok(Math.abs(z.eggCraftSeconds - 12.5) < 1e-9); assert.ok(Math.abs(z.packCraftSeconds - 10 / 3) < 1e-9);
  assert.ok(Math.abs(z.eggsPerCraft - 2.74) < 1e-9); assert.ok(Math.abs(z.netEggsPerCraft - 1.74) < 1e-9);
  assert.deepEqual(z.machines, { 'pentapod-egg': 6, 'agricultural-science-pack': 3 });
  const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
  near(z.duty['pentapod-egg'], 0.69, 0.005); near(z.duty['agricultural-science-pack'], 0.64, 0.005);
  near(z.perMinute.netEggs, 34.5, 0.05); near(z.perMinute.bioflux, 34.5, 0.05); near(z.perMinute.nutrients, 902.8, 0.05); near(z.perMinute.water, 1189, 0.5); near(z.perMinute.waterBarrels, 23.8, 0.05);
  near(z.perChamber.egg.nutrients, 134, 0.5); near(z.perChamber.pack.nutrients, 32.6, 0.05); near(z.perChamber.egg.water, 198, 0.5); near(z.perChamber.egg.waterBarrels, 3.96, 0.01);
  assert.equal(z.eggSpoilMinutes, 15);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute]), [['IN-1', 'bioflux', 'belt', 'north', 34.5], ['IN-2', 'nutrients', 'belt', 'north', 902.8]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute]), [['OUT-1', 'agricultural-science-pack', 'belt', 'east', 60]]);
  assert.deepEqual(m.inputPorts.map(x => x.world), [{ x: 177, y: 74 }, { x: 179, y: 74 }]);
  assert.deepEqual(m.outputPorts.map(x => x.world), [{ x: 194, y: 86 }]);
});

test('egg cell: nine chambers on the fixed recipes with four productivity-module-2 each; the containment rules hold in the string', () => {
  assert.deepEqual(m.products, ['agricultural-science-pack']);
  const ch = es.filter(e => e.name === 'biochamber');
  assert.equal(ch.length, 9); assert.equal(ch.filter(e => e.recipe === 'pentapod-egg').length, 6); assert.equal(ch.filter(e => e.recipe === 'agricultural-science-pack').length, 3);
  for (const e of ch) { assert.equal(e.items[0].id.name, 'productivity-module-2'); assert.equal(e.items[0].items.in_inventory.length, 4); assert.equal(e.control_behavior.read_contents, true); }
  assert.equal(es.filter(e => e.name === 'stone-wall').length, 93);
  assert.equal(es.filter(e => e.name === 'laser-turret').length, 8);
  assert.ok(es.every(e => !/roboport|loader|stack-inserter|bulk-inserter|logistic|requester|provider/.test(e.name)));
  const eggArms = es.filter(e => e.use_filters && e.filters.some(f => f.name === 'pentapod-egg'));
  assert.equal(eggArms.length, 10);
  assert.ok(eggArms.every(e => e.override_stack_size === 1 && e.filters.length === 1));
  const spoil = es.filter(e => e.use_filters && e.filters.some(f => f.name === 'spoilage'));
  assert.equal(spoil.length, 8);
  assert.equal(es.filter(e => e.name === 'steel-chest').length, 3 + 3 + 6, 'three barrel chests, three return chests, six spoilage chests');
  assert.equal(es.filter(e => e.name === 'fast-inserter').length, m.routes.length);
  assert.equal(m.footprint.entities, es.length);
  assert.equal(m.footprint.counts['biochamber'], 9); assert.equal(m.footprint.counts['laser-turret'], 8); assert.equal(m.footprint.counts['stone-wall'], 93); assert.equal(m.footprint.counts['storage-tank'], 1); assert.equal(m.footprint.counts['assembling-machine-3'], 1);
});

test('egg cell: passes the static audit; one water network joins the tank, every egg chamber, the unbarreler and the boiler', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  const net = fluidNetwork(es, p), tank = es.find(e => e.name === 'storage-tank');
  assert.ok(es.filter(e => e.recipe === 'pentapod-egg').every(e => net.find(e.entity_number) === net.find(tank.entity_number)));
  assert.equal(net.pairs.length, es.filter(e => e.name === 'pipe-to-ground').length, 'every underground pipe piece finds its partner in line');
});

test('egg cell: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [25, 25, 625]);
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
  else assert.ok(/Partially native-tested/.test(text) && /did \*\*not\*\* pass/.test(text), 'the README states the partial native status and the failed stall test');
});

test('egg cell: the native report, if present, is for exactly this string and passed every protocol scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), [...PROTOCOL_MODES].sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(PROTOCOL_MODES.map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); }
  assert.equal(FLOOR_SHARE, 0.95); assert.equal(AGE_LIMIT, 0.8); assert.equal(EGG_PEAK, 24);
  assert.ok(report.measured.steady.packsPerMinute >= 57 && report.measured.steady.packsPerMinute <= 63);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('egg cell: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
