// Yumako processing of the agricultural loop, revision 6 (blueprint-sources/agri-supplies/rev6/02-yumako-processing, brief 2, no belts): two biochambers with four
// productivity module 2 each, crates and robots for every hand-off. Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope, allWires } from '../scripts/agri-supplies/rev6/02-yumako-processing/lib.mjs';
import { auditBlueprint, BRIEF } from '../scripts/agri-supplies/rev6/02-yumako-processing/audit.mjs';
import { design, sizing, ANCHOR, TARGETS, SEED_ARM_FILTER, MASH_ARM, MASH_CAP } from '../scripts/agri-supplies/rev6/02-yumako-processing/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/02-yumako-processing/readme.mjs';
import { scenarios, MASH_RANGE, SEED_RANGE, AGE_LIMIT_SECONDS, REQUESTS_ONE_MINUTE } from '../scripts/agri-supplies/rev6/02-yumako-processing/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/02-yumako-processing/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);
const worldOf = e => ({ x: ANCHOR.x + e.position.x, y: ANCHOR.y + e.position.y });

test('agri-rev6-02: the pinned recipe, machine, module, inserters, chests and robot research are what the design assumes (checked against the dump, not the brief)', () => {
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
  assert.equal(p.items.nutrients.fuel_value, '2MJ'); assert.equal(p.items.nutrients.spoil_ticks, 18000);
  assert.equal(p.items['yumako-mash'].spoil_ticks, 10800);
  assert.equal(p.items['yumako-seed'].stack_size, 10);
  assert.equal(p.entities['passive-provider-chest'].inventory_size, 48);
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester');
  assert.equal(p.entities['medium-electric-pole'].supply_area_distance, 3.5);
  assert.ok(p.entities['bulk-inserter'].filter_count >= 1 && p.entities['fast-inserter'].filter_count >= 2);
  const sum = names => names.reduce((a, n) => a + p.technologies[n].effects[0].modifier, 0);
  assert.ok(Math.abs(sum(['worker-robots-speed-1', 'worker-robots-speed-2', 'worker-robots-speed-3', 'worker-robots-speed-4']) - 1.75) < 1e-9, 'speed research 1-4 is +175%: 8.25 tiles a second');
  assert.equal(sum(['worker-robots-storage-1', 'worker-robots-storage-2']), 2, 'storage research 1-2: payload 3');
});

test('agri-rev6-02: the cell figures follow from the recipe, machine and modules (productivity 1.74, speed 1.2, 0.85 nutrients a second)', () => {
  const z = sizing(p);
  assert.ok(Math.abs(1 + z.productivity - 1.74) < 1e-9);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9);
  assert.equal(z.powerWatts, 1.7e6);
  assert.ok(Math.abs(z.nutrientsPerSecondWhileCrafting - 0.85) < 1e-9);
  assert.ok(Math.abs(z.craftsPerMinuteEach - 72) < 1e-9);
  assert.deepEqual(TARGETS, { yumako: 68.5 });
  assert.ok(Math.abs(z.perMinute['yumako-mash'] - 238.38) < 0.01 && Math.abs(z.perMinute['yumako-seed'] - 2.3838) < 0.001 && Math.abs(z.perMinute.nutrients - 48.52) < 0.01 && Math.abs(z.perMinute.nutrientsEach - 24.26) < 0.01);
  assert.ok(z.craftsPerMinuteEach >= TARGETS.yumako, 'one chamber alone carries the fruit (brief case (c))');
  assert.equal(z.mashLifeSeconds, 180);
  assert.equal(MASH_CAP, 120);
  assert.equal(m.sizing.requestNutrients, 49);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute, x.request]), [['IN-FRUIT-1', 'yumako', 'direct', 'west', 34.3, 72, undefined], ['IN-FRUIT-2', 'yumako', 'direct', 'north', 34.3, 72, undefined], ['RQ-N1', 'nutrients', 'requester', 'south', 24.3, 51, 49], ['RQ-N2', 'nutrients', 'requester', 'west', 24.3, 51, 49]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.cap]), [['PM1', 'yumako-mash', 'provider', 'east', 119.2, 120], ['PM2', 'yumako-mash', 'provider', 'east', 119.2, 120], ['S1', 'yumako-seed', 'provider', 'north', 1.2, undefined], ['S2', 'yumako-seed', 'provider', 'south', 1.2, undefined]]);
});

test('agri-rev6-02: robots and requests follow the revision 6 rules (trip = 2 d / 8.25 + 4 s, payload 3, requests two minutes)', () => {
  const rb = m.sizing.robots;
  assert.equal(rb.tilesPerSecond, 8.25); assert.equal(rb.payload, 3);
  assert.deepEqual(Object.values(rb.mash).map(l => l.botsPlanned), [3, 2, 3, 2]);
  assert.deepEqual(Object.values(rb.nutrients).map(l => l.botsPlanned), [2, 2]);
  const l = rb.mash['PM1 -> RQ-M1'];
  assert.ok(Math.abs(l.tripSeconds - (2 * l.distance / 8.25 + 4)) < 1e-9 && Math.abs(l.perBotPerMinute - 180 / l.tripSeconds) < 1e-9);
  assert.ok(Math.abs(l.distance - 5.1) < 0.01 && Math.abs(rb.mash['PM2 -> RQ-M1'].distance - 10.3) < 0.01 && Math.abs(rb.mash['PM1 -> RQ-M2'].distance - 6.4) < 0.01 && Math.abs(rb.mash['PM2 -> RQ-M2'].distance - 9.0) < 0.01);
  assert.deepEqual(REQUESTS_ONE_MINUTE, { 'RQ-M1': 164, 'RQ-M2': 74 });
});

test('agri-rev6-02: two chambers, crates and arms at the brief\'s coordinates, no belt anywhere', () => {
  assert.deepEqual(m.products, ['yumako-mash', 'yumako-seed']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe, x.role, x.world, x.modules]), [['biochamber', 'yumako-processing', 'YP1', { x: 166.5, y: 56.5 }, { name: 'productivity-module-2', count: 4 }], ['biochamber', 'yumako-processing', 'YP2', { x: 162.5, y: 60.5 }, { name: 'productivity-module-2', count: 4 }]]);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'yumako-processing'));
  assert.ok(es.filter(e => e.name === 'biochamber').every(e => e.items.length === 1 && e.items[0].id.name === 'productivity-module-2' && e.items[0].items.in_inventory.length === 4));
  assert.ok(es.every(e => !/belt|beacon|splitter|underground|pipe|stack-inserter|substation|roboport/.test(e.name)));
  assert.deepEqual(m.footprint.counts, { biochamber: 2, 'bulk-inserter': 2, 'display-panel': 9, 'fast-inserter': 4, 'medium-electric-pole': 3, 'passive-provider-chest': 4, 'requester-chest': 2 });
  assert.equal(MASH_ARM, 'bulk-inserter');
  const mash = es.filter(e => e.name === 'bulk-inserter'), seeds = es.filter(e => e.filters?.[0]?.name === 'yumako-seed');
  assert.deepEqual(mash.map(e => [worldOf(e), e.filters.map(f => f.name), e.control_behavior.circuit_condition.constant, e.control_behavior.circuit_condition.comparator]), [[{ x: 168.5, y: 56.5 }, ['yumako-mash'], 120, '<'], [{ x: 164.5, y: 60.5 }, ['yumako-mash'], 120, '<']]);
  assert.deepEqual(seeds.map(e => [worldOf(e), e.filters.map(f => f.name)]), [[{ x: 166.5, y: 54.5 }, SEED_ARM_FILTER], [{ x: 162.5, y: 62.5 }, SEED_ARM_FILTER]]);
  const at = Object.fromEntries([...m.inputPorts, ...m.outputPorts].map(x => [x.id, x.world]));
  assert.deepEqual(at, { 'IN-FRUIT-1': { x: 164.5, y: 56.5 }, 'IN-FRUIT-2': { x: 162.5, y: 58.5 }, 'RQ-N1': { x: 166.5, y: 59.5 }, 'RQ-N2': { x: 159.5, y: 60.5 }, PM1: { x: 169.5, y: 56.5 }, PM2: { x: 165.5, y: 60.5 }, S1: { x: 166.5, y: 53.5 }, S2: { x: 162.5, y: 63.5 } });
  const requesters = es.filter(e => e.name === 'requester-chest');
  assert.deepEqual(requesters.map(e => [worldOf(e), e.request_filters.sections[0].filters[0].name, e.request_filters.sections[0].filters[0].count]), [[{ x: 166.5, y: 59.5 }, 'nutrients', 49], [{ x: 159.5, y: 60.5 }, 'nutrients', 49]]);
  assert.equal(allWires(bp.blueprint).length, 4);
  assert.deepEqual(BRIEF.box, { left: 158, right: 172, top: 52, bottom: 65 });
});

test('agri-rev6-02: passes the static audit', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
});

test('agri-rev6-02: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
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
  assert.deepEqual([env.width, env.height, env.area], [11, 11, 121]);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [11, 11, 121]);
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

test('agri-rev6-02: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.robots.count, 30); assert.equal(run.robots.storageBonus, 2); assert.ok(Math.abs(run.robots.speedModifier - 1.75) < 1e-9); }
  const s = report.measured.steady;
  assert.ok(s.outputsPerMinute['yumako-mash'] >= MASH_RANGE[0] && s.outputsPerMinute['yumako-mash'] <= MASH_RANGE[1], 'mash 238 +-5% a minute');
  assert.ok(s.mashDeliveredToBrief4PerMinute >= MASH_RANGE[0] && s.mashDeliveredToBrief4PerMinute <= MASH_RANGE[1], 'mash delivered through crates and robots 238 +-5% a minute');
  assert.ok(s.outputsPerMinute['yumako-seed'] >= SEED_RANGE[0] && s.outputsPerMinute['yumako-seed'] <= SEED_RANGE[1], 'seeds 2.4 +-0.8 a minute');
  assert.ok(s.worstMashAgeAtBioFluxInserterSeconds <= AGE_LIMIT_SECONDS && s.worstMashAgeInCratesSeconds <= AGE_LIMIT_SECONDS);
  assert.ok(Object.values(report.measured.cratesHeld.pmMaxMash).every(n => n >= 119 && n <= 126), 'the crates stop at the cap');
  assert.ok(report.measured.cratesHeld.craftsInLast30s.every(([, n]) => n === 0), 'the chambers stall with full crates');
  assert.ok(report.measured.fuelCut.N1CutMashPerMinute >= MASH_RANGE[0] && report.measured.fuelCut.craftsInLast10Min.YP1 === 0, 'YP2 alone carries the fruit when N1 is cut');
  assert.ok(report.measured.atTheLimit.mashPerChamberPerSecond.YP1 >= 4 && report.measured.atTheLimit.mashPerChamberPerSecond.YP2 >= 4, 'one bulk inserter carries a whole chamber');
  assert.ok(report.measured.twoMinuteRequests.mashDeliveredToBrief4PerMinute < MASH_RANGE[0], 'recorded: two-minute requests lose mash (the reason for the one-minute request)');
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('agri-rev6-02: revision 5 and the other folders are not touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/agri-supplies/02-yumako-processing', 'scripts/agri-supplies/02-yumako-processing', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
