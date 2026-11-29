// Egg cell, revision 6 (blueprint-sources/agri-supplies/rev6/06-egg-cell): nine biochambers, three sealed pentapod lineages, crates only, 60 agricultural science packs a minute.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/rev6/06-egg-cell/lib.mjs';
import { auditBlueprint, fluidNetwork } from '../scripts/agri-supplies/rev6/06-egg-cell/audit.mjs';
import { design, sizing, TARGETS } from '../scripts/agri-supplies/rev6/06-egg-cell/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/06-egg-cell/readme.mjs';
import { scenarios, PROTOCOL_MODES, FLOOR_SHARE, AGE_LIMIT, EGG_PEAK, CIRCUIT_OVER_PERCENT } from '../scripts/agri-supplies/rev6/06-egg-cell/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/06-egg-cell/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('egg cell rev 6: the pinned recipes, chambers, modules and eggs are what the design assumes (checked against the dump, not the brief)', () => {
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
  assert.equal(p.items.nutrients.fuel_value, '2MJ'); assert.equal(p.items.nutrients.stack_size, 100); assert.equal(p.items.nutrients.spoil_ticks, 18000);
  assert.equal(p.items['agricultural-science-pack'].spoil_ticks, 216000); assert.equal(p.items['agricultural-science-pack'].stack_size, 200);
  assert.equal(p.units['big-wriggler-pentapod-premature'].max_health, 400);
  assert.deepEqual(p.units['big-wriggler-pentapod-premature'].resistances, [{ percent: 50, type: 'laser' }]);
  assert.equal(p.entities['laser-turret'].attack_parameters.range, 24);
  assert.equal(p.entities['storage-tank'].fluid_box.volume, 25000);
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester'); assert.equal(p.entities['passive-provider-chest'].logistic_mode, 'passive-provider');
  assert.equal(p.entities['pipe-to-ground'].fluid_box.pipe_connections.find(c => c.connection_type === 'underground').max_underground_distance, 10);
});

test('egg cell rev 6: the figures follow from the recipes (the brief\'s 6 egg and 3 pack chambers, 60 packs a minute, requests of two minutes)', () => {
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
  assert.deepEqual({ ...z.requests }, { minutes: 2, eggNutrientsPerChest: 100, eggNutrientsTwoMinutes: 268, packNutrients: 66, bioflux: 23 });
  assert.equal(z.eggSpoilMinutes, 15);
  assert.equal(m.inputPorts.length, 18); assert.equal(m.outputPorts.length, 3); assert.equal(m.spoilagePorts.length, 9); assert.equal(m.overflowPorts.length, 3);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.world]), [['PK-A', 'agricultural-science-pack', { x: 182, y: 81 }], ['PK-B', 'agricultural-science-pack', { x: 190, y: 87 }], ['PK-C', 'agricultural-science-pack', { x: 186, y: 92 }]]);
  assert.deepEqual(m.inputPorts.filter(x => x.item === 'bioflux').map(x => [x.id, x.world]), [['RQ-B-A', { x: 181, y: 81 }], ['RQ-B-B', { x: 189, y: 87 }], ['RQ-B-C', { x: 185, y: 92 }]]);
  assert.ok(m.inputPorts.every(x => x.world.y + 0.5 <= 92.5), 'every requester chest stands at y <= 92.5');
  assert.ok(m.outputPorts.concat(m.spoilagePorts).every(x => x.world.y + 0.5 <= 92.5), 'every provider chest stands at y <= 92.5');
});

test('egg cell rev 6: nine chambers on the fixed recipes with four productivity-module-2 each; the containment rules hold in the string', () => {
  assert.deepEqual(m.products, ['agricultural-science-pack']);
  const ch = es.filter(e => e.name === 'biochamber');
  assert.equal(ch.length, 9); assert.equal(ch.filter(e => e.recipe === 'pentapod-egg').length, 6); assert.equal(ch.filter(e => e.recipe === 'agricultural-science-pack').length, 3);
  for (const e of ch) { assert.equal(e.items[0].id.name, 'productivity-module-2'); assert.equal(e.items[0].items.in_inventory.length, 4); assert.equal(e.control_behavior.read_contents, true); }
  assert.deepEqual(ch.map(e => [e.position.x + 170, e.position.y + 74]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), [[177.5, 80.5], [177.5, 84.5], [177.5, 89.5], [181.5, 84.5], [181.5, 89.5], [185.5, 80.5], [185.5, 84.5], [185.5, 89.5], [189.5, 84.5]], 'the brief\'s nine centres');
  assert.equal(es.filter(e => e.name === 'stone-wall').length, 96, 'closed ring');
  assert.equal(es.filter(e => e.name === 'laser-turret').length, 8);
  assert.ok(es.every(e => !/belt|splitter|roboport|loader|stack-inserter|bulk-inserter|active-provider|buffer|storage-chest/.test(e.name)), 'no belt, no roboport, no active provider');
  const eggArms = es.filter(e => e.use_filters && e.filters.some(f => f.name === 'pentapod-egg'));
  assert.equal(eggArms.length, 10);
  assert.ok(eggArms.every(e => e.override_stack_size === 1 && e.filters.length === 1));
  assert.equal(es.filter(e => e.use_filters && e.filters.some(f => f.name === 'spoilage')).length, 9);
  assert.equal(es.filter(e => e.use_filters && e.filters.some(f => f.name === 'agricultural-science-pack')).length, 6, 'pack arms and overflow arms are filtered');
  assert.equal(es.filter(e => e.name === 'requester-chest').length, 18);
  assert.equal(es.filter(e => e.name === 'passive-provider-chest').length, 12);
  assert.equal(es.filter(e => e.name === 'steel-chest').length, 3 + 3 + 3, 'three barrel chests, three return chests, three overflow chests');
  assert.ok(es.filter(e => e.name === 'requester-chest').every(e => e.request_filters.sections[0].filters.length === 1 && e.request_filters.sections[0].filters[0].count <= 100));
  assert.ok(es.filter(e => e.name === 'passive-provider-chest' && m.roles[e.entity_number].role === 'pack-chest').every(e => e.bar === 3));
  assert.equal(es.filter(e => e.name === 'fast-inserter').length, m.routes.length);
  assert.equal(m.footprint.entities, es.length);
  assert.equal(m.footprint.counts['biochamber'], 9); assert.equal(m.footprint.counts['laser-turret'], 8); assert.equal(m.footprint.counts['stone-wall'], 96); assert.equal(m.footprint.counts['storage-tank'], 1); assert.equal(m.footprint.counts['assembling-machine-3'], 1);
});

test('egg cell rev 6: passes the static audit; one water network joins the tank, every egg chamber, the unbarreler and the boiler', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  const net = fluidNetwork(es, p), tank = es.find(e => e.name === 'storage-tank');
  assert.ok(es.filter(e => e.recipe === 'pentapod-egg').every(e => net.find(e.entity_number) === net.find(tank.entity_number)));
  assert.equal(net.pairs.length, es.filter(e => e.name === 'pipe-to-ground').length, 'every underground pipe piece finds its partner in line');
});

test('egg cell rev 6: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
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
  else assert.ok(/Native-tested/.test(text) && /What did not meet the brief/.test(text), 'the README states the native status and what did not meet the brief');
});

test('egg cell rev 6: the native report, if present, is for exactly this string and passed every protocol scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), [...PROTOCOL_MODES].sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(PROTOCOL_MODES.map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); }
  assert.equal(FLOOR_SHARE, 0.95); assert.equal(AGE_LIMIT, 0.8); assert.equal(EGG_PEAK, 16); assert.equal(CIRCUIT_OVER_PERCENT, 1);
  const me = report.measured;
  assert.ok(me.steady.packsPerMinute >= 57 && me.steady.packsPerMinute <= 63);
  assert.equal(me.eggSweep.eggsFound, 0); assert.ok(me.eggSweep.sweeps > 10000);
  assert.equal(me.stall.wrigglers, 0); assert.equal(me.stall.chambersStanding, 9);
  assert.ok(me.robots.packsPerMinute >= 57 && me.robotsOne.packsPerMinute < me.robots.packsPerMinute);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('egg cell rev 6: the previous revision and the other families are not touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/agri-supplies/06-egg-cell', 'scripts/agri-supplies/06-egg-cell', 'tests/agri-06-egg-cell.test.mjs', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
