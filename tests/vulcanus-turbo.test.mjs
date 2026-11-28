// Vulcanus turbo belt blueprint (blueprint-sources/vulcanus-turbo). Needs only the committed files and the pinned data; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { sha, readJson, decode, encode } from '../scripts/vulcanus-circuits/lib.mjs';
import { design, sizing, PRODUCTS, TARGET, DEFAULT_CAPS } from '../scripts/vulcanus-turbo/design.mjs';
import { assemble, audit, measuredOf } from '../scripts/vulcanus-turbo/package.mjs';
import { readme } from '../scripts/vulcanus-turbo/readme.mjs';
import { entry } from '../scripts/vulcanus-turbo/register.mjs';
import { OUT, pins } from '../scripts/vulcanus-turbo/generate.mjs';

const { p, slots, prototypeSha256, fluidSlotsSha256 } = await pins();
const code = (await fs.readFile(path.join(OUT, 'blueprint.txt'), 'utf8')).trim();
const [manifest, ports, report] = await Promise.all(['manifest.json', 'ports.json', 'native-report.json'].map(f => readJson(path.join(OUT, f)).catch(() => null)));
const bp = decode(code).blueprint, E = bp.entities, named = n => E.filter(e => e.name === n);

test('recipes in the pinned 2.1.25 data: turbo belt, underground and splitter are foundry-only, Vulcanus-only, with the listed ingredients', () => {
  assert.equal(p.gameVersion, '2.1.25');
  const want = {
    'turbo-transport-belt': ['express-transport-belt:1', 'lubricant:20', 'tungsten-plate:5'],
    'turbo-underground-belt': ['express-underground-belt:2', 'lubricant:40', 'tungsten-plate:40'],
    'turbo-splitter': ['express-splitter:1', 'lubricant:80', 'processing-unit:2', 'tungsten-plate:15'],
  };
  for (const [name, ing] of Object.entries(want)) {
    const r = p.recipes[name];
    assert.deepEqual(r.categories, ['metallurgy'], name);
    assert.deepEqual(r.ingredients.map(i => `${i.name}:${i.amount}`).sort(), ing, name);
    assert.equal(r.surface_conditions[0].min, 4000);
    assert.ok(!p.entities['assembling-machine-3'].crafting_categories.includes('metallurgy'));
  }
  assert.deepEqual(p.recipes['turbo-underground-belt'].results.map(i => i.amount), [2]);
  assert.deepEqual(p.recipes['tungsten-plate'].ingredients.map(i => `${i.name}:${i.amount}`).sort(), ['molten-iron:10', 'tungsten-ore:4']);
  assert.deepEqual(p.recipes['molten-iron-from-lava'].ingredients.map(i => `${i.name}:${i.amount}`).sort(), ['calcite:1', 'lava:500']);
  for (const [barrel, fluid] of [['empty-lubricant-barrel', 'lubricant'], ['empty-sulfuric-acid-barrel', 'sulfuric-acid']]) {
    const r = p.recipes[barrel];
    assert.deepEqual(r.categories, ['crafting-with-fluid']);
    assert.deepEqual(r.results.map(i => `${i.type}:${i.name}:${i.amount}`).sort(), [`fluid:${fluid}:50`, 'item:barrel:1']);
  }
});

test('the string, manifest, ports file and the pinned data agree', () => {
  assert.equal(sha(code), manifest.candidateSha256);
  assert.equal(ports.candidateSha256, manifest.candidateSha256);
  assert.equal(manifest.prototypeSha256, prototypeSha256);
  assert.equal(manifest.fluidSlotsSha256, fluidSlotsSha256);
  assert.equal(manifest.footprint.entities, E.length);
  assert.deepEqual(manifest.products, PRODUCTS);
  assert.deepEqual(manifest.caps, DEFAULT_CAPS);
  assert.deepEqual(manifest.target, TARGET);
  assert.deepEqual(manifest.footprint.machines, { foundry: 7, 'assembling-machine-3': 16 });
});

test('whitelisted entities only: no modules, beacons, quality, robots, undergrounds or pumps; fixed recipes; hand sizes pinned', () => {
  const allowed = ['foundry', 'assembling-machine-3', 'fast-inserter', 'bulk-inserter', 'fast-transport-belt', 'pipe', 'substation', 'display-panel', 'constant-combinator', 'arithmetic-combinator', 'passive-provider-chest'];
  assert.ok(E.every(e => allowed.includes(e.name)));
  assert.ok(!E.some(e => e.items || e.quality));
  for (const e of [...named('foundry'), ...named('assembling-machine-3')]) assert.ok(e.recipe, 'fixed recipe #' + e.entity_number);
  assert.equal(named('foundry').length, 7);
  assert.equal(named('assembling-machine-3').length, 16);
  for (const e of E.filter(e => /inserter$/.test(e.name))) assert.equal(e.override_stack_size, e.name === 'bulk-inserter' ? 2 : 1);
  for (const e of named('display-panel')) assert.ok(e.always_show && e.text && e.icon);
});

test('ports: lava is the only pipe input; seven belt inputs, two of them barrels; two exits; three labelled capped chests; per-minute figures on every panel', () => {
  const ins = manifest.inputPorts;
  assert.equal(ins.length, 8);
  assert.deepEqual(ins.filter(q => q.kind === 'pipe').map(q => q.item), ['lava']);
  assert.deepEqual(ins.filter(q => q.kind === 'belt').map(q => q.item).sort(), ['calcite', 'copper-plate', 'iron-plate', 'lubricant-barrel', 'plastic-bar', 'sulfuric-acid-barrel', 'tungsten-ore']);
  assert.ok(ins.filter(q => q.item.endsWith('barrel')).every(q => /barrels\/min/.test(q.label)));
  assert.deepEqual(manifest.exitPorts.map(q => q.item).sort(), ['barrel', 'stone']);
  const text = n => E[n - 1].text;
  for (const q of [...ins, ...manifest.exitPorts]) assert.ok(text(q.panel) === q.label && /\/min/.test(q.label), q.id);
  assert.equal(manifest.outputPorts.length, 3);
  for (const o of manifest.outputPorts) {
    assert.equal(E[o.chest - 1].name, 'passive-provider-chest');
    assert.match(text(o.panel), new RegExp(`^OUT: ${o.item}, cap ${DEFAULT_CAPS[o.item]}$`));
  }
  assert.deepEqual(ports.inputs.map(q => q.id), ins.map(q => q.id));
});

test('the figures follow the recipes: tungsten plate and gears are cast with the foundry bonus, lubricant 480 a minute, 70 plates', () => {
  const z = sizing(p);
  assert.ok(Math.abs(z.raw['tungsten-ore'] - 186.67) < 0.01);
  assert.ok(Math.abs(z.raw.lubricant - 480) < 1e-9);
  assert.ok(Math.abs(z.raw['sulfuric-acid'] - 10) < 1e-9);
  assert.ok(Math.abs(z.raw['copper-plate'] - 152.5) < 1e-9);
  assert.ok(Math.abs(z.crafts['advanced-circuit'] - 14) < 1e-9);
  assert.ok(Math.abs(z.crafts['tungsten-plate'] * 1.5 - 70) < 1e-9);
  assert.equal(manifest.figures['lubricant-barrel'], 9.6);
  // the request's default 10 / 5 / 5 needs more than this blueprint has
  const big = sizing(p, { 'turbo-transport-belt': 10, 'turbo-underground-belt': 5, 'turbo-splitter': 5 });
  assert.ok(big.crafts['tungsten-plate'] / big.utilisation['tungsten-plate'].perMachine > 6);
  assert.ok(big.crafts['advanced-circuit'] / big.utilisation['advanced-circuit'].perMachine > 4.5);
});

test('static audit passes on the committed string', () => {
  const a = audit(code, manifest, p, slots);
  assert.equal(a.passed, true, JSON.stringify(a.errors));
  assert.ok(a.checksTotal >= 45);
});

test('the caps wiring: one constant combinator (three signals), one negating combinator, chests on its input, collectors and the constant on its output', () => {
  const cc = named('constant-combinator'), neg = named('arithmetic-combinator');
  assert.equal(cc.length, 1); assert.equal(neg.length, 1);
  assert.deepEqual(cc[0].control_behavior.sections.sections[0].filters.map(f => [f.name, f.count]).sort(), [['turbo-splitter', 50], ['turbo-transport-belt', 100], ['turbo-underground-belt', 50]]);
  assert.equal(neg[0].control_behavior.arithmetic_conditions.second_constant, -1);
  const w = bp.wires, has = (a, ca, b, cb) => w.some(([x, xa, y, yb]) => (x === a && xa === ca && y === b && yb === cb) || (x === b && xa === cb && y === a && yb === ca));
  const chests = named('passive-provider-chest');
  assert.equal(chests.length, 3);
  assert.ok(chests.every(c => w.some(([a, ca, b, cb]) => (a === c.entity_number && ca === 1) || (b === c.entity_number && cb === 1))));
  const collectors = E.filter(e => e.control_behavior?.circuit_condition?.comparator === '>');
  assert.equal(collectors.length, 3);
  assert.ok(collectors.every(c => c.control_behavior.circuit_condition.constant === 0));
  assert.ok(has(neg[0].entity_number, 4, collectors[0].entity_number, 2) || w.some(([a, ca, b, cb]) => [a, b].includes(neg[0].entity_number) && [a, b].includes(collectors[0].entity_number)));
});

test('the audit really checks: each of these faults in the committed blueprint is caught', () => {
  const broken = mutate => {
    const copy = JSON.parse(JSON.stringify(decode(code)));
    mutate(copy.blueprint);
    const text = encode(copy), m = { ...manifest, candidateSha256: sha(text) };
    try { return audit(text, m, p, slots); } catch (error) { return { errors: ['the audit refused: ' + error.message] }; }
  };
  const failing = result => result.errors.length > 0;
  assert.ok(failing(broken(b => { b.entities.find(e => e.control_behavior?.circuit_condition?.comparator === '<').control_behavior.circuit_condition.constant += 1; })), 'a ring cap changed');
  assert.ok(failing(broken(b => { b.entities = b.entities.filter(e => !(e.name === 'pipe' && e.position.x === 30.5 && e.position.y === 4.5)); })), 'the acid pipe removed');
  assert.ok(failing(broken(b => { b.entities.find(e => e.name === 'foundry' && e.recipe === 'tungsten-plate').recipe = 'casting-iron'; })), 'a recipe changed');
  assert.ok(failing(broken(b => { const e = b.entities.find(e => e.name === 'fast-inserter' && e.filters?.[0]?.name === 'tungsten-plate'); e.filters[0].name = 'iron-plate'; })), 'a filter changed');
  assert.ok(failing(broken(b => { b.entities.find(e => e.name === 'passive-provider-chest').bar = 11; })), 'a chest bar changed');
  assert.ok(failing(broken(b => { b.entities.find(e => e.name === 'constant-combinator').control_behavior.sections.sections[0].filters[0].count = 7; })), 'a cap differs from the manifest');
  assert.ok(failing(broken(b => { b.wires = b.wires.filter(w => !(w[1] === 4 || w[3] === 4)); })), 'the caps output wire removed');
  assert.ok(failing(broken(b => { b.entities.push({ entity_number: b.entities.length + 1, name: 'pipe', position: { x: 12.5, y: -0.5 } }); })), 'a stray pipe and a collision');
  assert.ok(failing(broken(b => { b.entities = b.entities.filter(e => e.name !== 'substation' || e.position.x < 10); })), 'substations removed');
});

test('generator reproduces every committed file from the pinned data', async () => {
  const d = assemble(design(p, slots), p, slots, { prototypeSha256, fluidSlotsSha256, committedCode: code });
  assert.equal(d.code, code);
  const result = audit(d.code, d.manifest, p, slots);
  const proven = report && report.blueprintSha256 === d.hash && report.passed === true ? report : null;
  if (proven) d.manifest.measured = measuredOf(proven);
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), manifest);
  assert.equal(await fs.readFile(path.join(OUT, 'README.md'), 'utf8'), readme(d, result, proven, p));
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(OUT, 'static-audit.json'), 'utf8')), JSON.parse(JSON.stringify(result)));
});

test('a native report, if present, is for exactly this string and passed; the README states it; otherwise it says static only', async () => {
  const text = await fs.readFile(path.join(OUT, 'README.md'), 'utf8');
  if (report) {
    assert.equal(report.blueprintSha256, sha(code));
    assert.equal(report.passed, true);
    assert.ok(text.includes(sha(code)));
    for (const name of PRODUCTS) {
      assert.ok(report.rate.outputsPerMinute[name] >= report.protocol.targetFloor * TARGET[name], 'target rate of ' + name);
      assert.equal(report.phases.find(x => x.phase === 'fill').stock[name], DEFAULT_CAPS[name]);
      assert.equal(report.phases.find(x => x.phase === 'hold').stock[name], DEFAULT_CAPS[name]);
    }
    assert.deepEqual(report.phases.find(x => x.phase === 'recap').stock, Object.fromEntries(PRODUCTS.map((n, i) => [n, report.protocol.recapCaps[i]])));
    assert.ok(report.ringPeakTotal <= report.ringBound);
    assert.ok(report.checks.every(c => c.passed));
  } else assert.match(text, /static only/i);
});

test('the catalogue record is built from the exact-hash native report', async () => {
  const read = async f => JSON.parse(await fs.readFile(path.join(OUT, '../..', f), 'utf8'));
  const r = await entry(read, 'collection');
  if (!report) return assert.equal(r, null);
  assert.equal(r.info.blueprintSha256, sha(code));
  assert.deepEqual(r.outputs, PRODUCTS);
  assert.ok(r.proof.passed && r.proof.blueprintSha256 === sha(code));
  assert.equal(r.info.outputs.length, 3);
});
