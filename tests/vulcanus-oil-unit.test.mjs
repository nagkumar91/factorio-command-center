// Oil unit for Vulcanus (blueprint-sources/vulcanus-supplies/oil-unit): petroleum gas on one pipe exit from crude oil barrels and water barrels.
// Needs only the pinned data beside the generators and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, fluidSlots, memberPins, readJson, encode, encodeKeeping, decode, sha, envelope, analyzeFluids, portRules } from '../scripts/vulcanus-supplies/lib.mjs';
import { auditBlueprint } from '../scripts/vulcanus-supplies/audit.mjs';
import { summarize } from '../scripts/vulcanus-supplies/summary.mjs';
import { design, sizing, ID, CHOSEN, LAYOUTS, BARREL } from '../scripts/vulcanus-supplies/oil-unit/design.mjs';
import { readme, candidates } from '../scripts/vulcanus-supplies/oil-unit/readme.mjs';
import { scenarios, FLOOR_SHARE } from '../scripts/vulcanus-supplies/oil-unit/scenario.mjs';

const [p, slots, family, plasticV2Slots] = await Promise.all([prototypes(ID), fluidSlots(ID), prototypes(), fluidSlots('plastic-v2')]);
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json'))), fluidSlotsSha256 = sha(await fs.readFile(path.join(HERE, 'fluid-slots.json')));
const dir = published(ID);
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);
const ns = Object.keys(LAYOUTS).map(Number).sort();

test('oil-unit: the family pins are unchanged; the member pins are the plastic-v2 pins from the same dump plus the chest size', async () => {
  for (const g of ['recipes', 'entities', 'items', 'fluids']) for (const [k, v] of Object.entries(family[g])) assert.deepEqual(p[g][k], v, `${g}.${k}`);
  const sibling = await prototypes('plastic-v2');
  for (const g of ['recipes', 'entities', 'items', 'fluids']) assert.deepEqual(p[g], sibling[g], g);
  assert.deepEqual(slots.slots, plasticV2Slots.slots);
  assert.deepEqual(slots.ports, plasticV2Slots.ports);
  assert.deepEqual(slots.unusedPorts, plasticV2Slots.unusedPorts);
  assert.equal(p.facts['passive-provider-chest'].inventory_size, 48);
  assert.deepEqual(p.recipes['advanced-oil-processing'].results.map(v => [v.name, v.amount]), [['heavy-oil', 25], ['light-oil', 45], ['petroleum-gas', 55]]);
  assert.deepEqual(p.recipes['advanced-oil-processing'].ingredients.map(v => [v.name, v.amount]).sort(), [['crude-oil', 100], ['water', 50]]);
  assert.deepEqual(p.recipes['heavy-oil-cracking'].ingredients.map(v => [v.name, v.amount]).sort(), [['heavy-oil', 40], ['water', 30]]);
  assert.deepEqual(p.recipes['light-oil-cracking'].results.map(v => [v.name, v.amount]), [['petroleum-gas', 20]]);
  assert.deepEqual(p.recipes['empty-crude-oil-barrel'].results.map(v => [v.name, v.amount]), [['crude-oil', 50], ['barrel', 1]]);
  assert.deepEqual(p.recipes['empty-water-barrel'].results.map(v => [v.name, v.amount]), [['water', 50], ['barrel', 1]]);
  assert.equal(p.recipes['empty-crude-oil-barrel'].energy_required, 0.2);
  assert.equal(p.entities['assembling-machine-3'].crafting_speed, 1.25);
  assert.equal(p.items.barrel.stack_size, 10);
});

test('oil-unit: the recipes give 97.5 petroleum gas a refinery craft, 1,170 a minute a refinery, and the barrel, cracker and assembler figures follow', () => {
  const z = sizing(p, 1);
  assert.equal(z.gasPerAopTotal, 97.5);
  assert.ok(Math.abs(z.gasPerMinute - 1170) < 1e-9);
  assert.ok(Math.abs(z.perMinute['crude-oil-barrel'] - 24) < 1e-9, 'a barrel is 50 of the 100 crude a craft, 12 crafts a minute');
  assert.ok(Math.abs(z.perMinute['water-barrel'] - 31.8) < 1e-9, '132.5 water a craft: 50 refinery, 18.75 heavy cracking, 63.75 light cracking');
  assert.equal(z.waterBy['advanced-oil-processing'], 600);
  assert.equal(z.machinesNeeded['empty-crude-oil-barrel'], 1);
  assert.equal(z.machinesNeeded['empty-water-barrel'], 1);
  assert.equal(z.chest.barrels, 480);
  for (const [n, heavy, light] of [[1, 1, 1], [2, 1, 2], [3, 1, 3], [4, 1, 4]]) {
    const zn = sizing(p, n);
    assert.equal(zn.machinesNeeded['advanced-oil-processing'], n);
    assert.equal(zn.machinesNeeded['heavy-oil-cracking'], heavy, `${n} refineries: heavy crackers`);
    assert.equal(zn.machinesNeeded['light-oil-cracking'], light, `${n} refineries: light crackers`);
    assert.ok(Math.abs(zn.gasPerMinute - 1170 * n) < 1e-6);
    assert.deepEqual([zn.machinesNeeded['empty-crude-oil-barrel'], zn.machinesNeeded['empty-water-barrel']], [1, 1]);
  }
  assert.deepEqual(z.limit, { byAssemblerCrude: 15, byAssemblerWater: 11, byInserterCrude: 5, byInserterWater: 4 });
});

test('oil-unit: petroleum gas on one pipe is the only product and exit; the entrances are two belts; the empty barrels stay in the chests; fluids stay inside', () => {
  assert.deepEqual(m.products, ['petroleum-gas']);
  assert.equal(m.outputPorts.length, 1);
  assert.equal(m.outputPorts[0].kind, 'pipe');
  assert.equal(m.outputPorts[0].item, 'petroleum-gas');
  assert.deepEqual(m.inputPorts.map(x => x.item), ['crude-oil-barrel', 'water-barrel']);
  assert.ok(m.inputPorts.every(x => x.kind === 'belt' && x.side === 'west'), 'no pipe entrance: the water is barrels too');
  const z = sizing(p, CHOSEN);
  assert.deepEqual(m.outputPorts.map(x => [x.item, x.perMinute]), [['petroleum-gas', Math.round(z.gasPerMinute)]]);
  for (const x of m.inputPorts) assert.ok(x.perMinute >= z.perMinute[x.item] - 1e-9 && x.perMinute <= z.perMinute[x.item] + 0.1 + 1e-9, x.item);
  const count = recipe => m.machines.filter(x => x.recipe === recipe).length;
  assert.deepEqual([count('advanced-oil-processing'), count('heavy-oil-cracking'), count('light-oil-cracking'), count('empty-crude-oil-barrel'), count('empty-water-barrel')], [CHOSEN, 1, CHOSEN, 1, 1]);
  assert.ok(!/lubricant|coal-liquefaction|calcite|sulfuric|plastic/i.test(JSON.stringify({ ...m, measured: undefined, technologyClosure: undefined, sizing: undefined, collectors: undefined, requirements: undefined })), 'nothing but oil processing');
  assert.ok(m.collectors.length >= 2 && m.collectors.every(c => c.item === 'barrel'));
  assert.equal(es.filter(e => e.name === 'passive-provider-chest').length, m.collectors.length);
  // every network is one fluid and every machine fluid box is connected
  const fluid = analyzeFluids(es, slots);
  assert.deepEqual(fluid.problems, []);
  assert.deepEqual(fluid.components.map(c => c.fluids[0]).sort(), ['crude-oil', 'heavy-oil', 'light-oil', 'petroleum-gas', 'water']);
  assert.ok(es.every(e => !/stack-inserter|bulk-inserter|beacon|foundry|requester|storage-tank|pump|long-handed/.test(e.name)) && es.every(e => !e.items), 'fixed recipes, no modules, no pump');
  // the barrel arms: each assembler is fed by one inserter from its belt and hands its empties to its chests
  assert.equal(m.routes.length, 2 + m.collectors.length);
  assert.equal(es.filter(e => /inserter/.test(e.name)).length, m.routes.length);
});

test('oil-unit: the buffer holds at least ten minutes of empty barrels per assembler, and one chest alone would not', () => {
  const z = sizing(p, CHOSEN);
  const per = kind => m.collectors.filter(c => c.source === kind).length;
  for (const kind of ['crude', 'water']) {
    const minutes = per(kind) * z.chest.barrels / z.perMinute[BARREL[kind]];
    assert.ok(minutes >= 10, `${kind} buffer lasts ${minutes} minutes`);
    assert.ok(per(kind) >= z.chestsFor(z.perMinute[BARREL[kind]]).chests, `${kind}: at least the fewest chests that hold ten minutes`);
  }
  assert.ok(z.chest.barrels / z.emptyBarrelsPerMinute < 10, 'one chest for both assemblers holds fewer than ten minutes, so it is split');
  assert.ok(m.collectors.every(c => es.find(e => e.entity_number === c.entity).name === 'passive-provider-chest'));
});

test('oil-unit: all three candidates pass the static audit, port rules included, and the table is by footprint and gas a tile', () => {
  assert.deepEqual(ns, [1, 2, 3]);
  const rows = candidates(p, slots);
  for (const c of rows) {
    const audit = auditBlueprint(c.d.blueprint, c.d.manifest, p, slots);
    assert.equal(audit.passed, true, `${c.n} refineries: ${JSON.stringify(audit.errors)}`);
    const rules = portRules(c.d.blueprint.blueprint.entities, slots);
    assert.deepEqual([rules.wrong, rules.unconnected, rules.faced], [[], [], []], `${c.n} refineries`);
    assert.equal(rules.unused.length, 2, 'only the two barrel assemblers have an unused port; refineries and crackers use every port');
    assert.equal(c.refineries, c.n);
    assert.equal(c.crackers, 1 + c.n);
    assert.equal(c.assemblers, 2);
    assert.ok(Math.abs(c.gas - 1170 * c.n) < 1e-6);
    assert.equal(c.footprint.area, c.footprint.width * c.footprint.height);
    assert.ok(c.minutes >= 10, `${c.n} refineries: the buffer lasts ${c.minutes} minutes`);
    const env = envelope(c.d.blueprint.blueprint.entities, p);
    assert.deepEqual([env.width, env.height, env.area], [c.footprint.width, c.footprint.height, c.footprint.area]);
  }
  const chosen = rows.find(c => c.n === CHOSEN);
  assert.ok(rows.every(c => chosen.perTile >= c.perTile - 1e-9), 'the chosen design has the most gas a tile');
});

test('oil-unit: passes the static audit as published', () => {
  const audit = auditBlueprint(bp, m, p, slots);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  const rules = portRules(es, slots);
  assert.deepEqual([rules.wrong, rules.unconnected, rules.faced], [[], [], []]);
});

test('oil-unit: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(m.fluidSlotsSha256, fluidSlotsSha256);
  const pins = await memberPins(ID);
  assert.deepEqual(Object.keys(pins).sort(), ['memberFluidSlotsSha256', 'memberPrototypeSha256']);
  assert.deepEqual(pins, { memberPrototypeSha256: m.memberPrototypeSha256, memberFluidSlotsSha256: m.memberFluidSlotsSha256 });
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, slots, { prototypeSha256, fluidSlotsSha256, ...pins, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [env.width, env.height, env.area]);
  const foot = await readJson(path.join(dir, 'footprint.json'));
  assert.deepEqual(foot, m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => x.id), ['IN-1', 'IN-2']);
  assert.deepEqual(ports.outputs.map(x => [x.id, x.kind]), [['OUT-1', 'pipe']]);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p, slots), proven, p, report, slots));
  assert.ok(proven ? !/static only/i.test(text) : /static only/i.test(text), 'the README states the native status that the files show');
});

test('oil-unit: the native report, if present, is for exactly this string and passed every scenario at the 95% floor', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) {
    assert.equal(run.passed, true, mode);
    assert.ok(run.checks.every(c => c.passed));
    for (const ph of run.phases) { assert.equal(ph.mixedSeconds, 0, `${mode}/${ph.name} held a foreign fluid`); assert.equal(Object.keys(ph.foreign).length, 0, 'an empty Lua table is written as {}'); }
  }
  assert.equal(FLOOR_SHARE, 0.95);
  assert.ok(report.measured.steady.throttled.outputsPerMinute['petroleum-gas'] >= m.targets['petroleum-gas'] * 0.95);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('oil-unit: the other blueprint folders and generators are untouched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/vulcanus-supplies/plastic-only', 'blueprint-sources/vulcanus-supplies/plastic-v2', 'blueprint-sources/vulcanus-supplies/coal-plastic-lubricant', 'blueprint-sources/vulcanus-supplies/rocket-fuel', 'blueprint-sources/vulcanus-supplies/tungsten-carbide', 'scripts/vulcanus-supplies/plastic-only', 'scripts/vulcanus-supplies/plastic-v2', 'scripts/vulcanus-supplies/coal-plastic-lubricant', 'scripts/vulcanus-supplies/rocket-fuel', 'scripts/vulcanus-supplies/tungsten-carbide'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
