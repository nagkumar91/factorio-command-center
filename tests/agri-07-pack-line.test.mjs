// Agri pack line (blueprint-sources/agri-supplies/07-pack-line): bioflux in, 60 agricultural science packs a minute to one provider chest.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/07-pack-line/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/07-pack-line/audit.mjs';
import { design, sizing, ORIGIN, NEIGHBOURS, PACK_ARM_FILTER, FEED_ARM_FILTER, PACK_CHAMBERS } from '../scripts/agri-supplies/07-pack-line/design.mjs';
import { readme } from '../scripts/agri-supplies/07-pack-line/readme.mjs';
import { scenarios, FLOOR_SHARE } from '../scripts/agri-supplies/07-pack-line/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/07-pack-line/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);
const at = (list, x, y) => list.find(e => Math.floor(e.position.x) === x - ORIGIN.x && Math.floor(e.position.y) === y - ORIGIN.y);
const mutate = fn => { const c = JSON.parse(JSON.stringify(bp)); fn(c.blueprint.entities, c); return auditBlueprint(c, m, p); };

test('pack line: the pinned recipe, machine, modules, chest and belts are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['agricultural-science-pack'], b = p.entities.biochamber;
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'bioflux', amount: 1 }, { type: 'item', name: 'pentapod-egg', amount: 1 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'agricultural-science-pack', amount: 1 }]);
  assert.equal(r.energy_required, 4, 'the pack recipe takes 4 s (3.33 s at speed 1.2)');
  assert.equal(r.allow_productivity, true);
  assert.deepEqual(r.categories, ['organic']);
  assert.deepEqual(b.crafting_categories, ['organic']);
  assert.equal(b.crafting_speed, 2); assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.deepEqual(p.items['productivity-module-2'].effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(b.energy_usage, '500kW');
  assert.equal(p.items['agricultural-science-pack'].stack_size, 200);
  assert.equal(p.items['agricultural-science-pack'].spoil_ticks, 216000, 'packs spoil in 60 minutes');
  assert.equal(p.items.bioflux.spoil_ticks, 432000, 'bioflux spoils in 2 hours');
  assert.equal(p.entities['passive-provider-chest'].inventory_size, 48);
  assert.equal(p.entities['passive-provider-chest'].logistic_mode, 'passive-provider');
  assert.equal(p.entities['fast-underground-belt'].max_distance, 7);
  assert.ok(p.entities['fast-inserter'].filter_count >= 2);
});

test('pack line: the figures follow from the recipe (the brief\'s 1.74x, speed 1.2, 11.5 bioflux and 20 packs a chamber)', () => {
  const z = sizing(p);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9);
  assert.equal(z.craftsPerMinuteEach, 18);
  assert.ok(Math.abs(z.packsPerMinuteEach - 31.32) < 1e-9);
  assert.ok(Math.abs(z.perMinute.bioflux - 34.4828) < 1e-3);
  assert.ok(Math.abs(z.perMinute.perChamberBioflux - 11.4943) < 1e-3);
  assert.equal(z.perMinute.perChamberPacks, 20);
  assert.ok(Math.abs(z.chamberDuty - 0.6386) < 1e-3, 'the brief says duty 0.64');
  assert.ok(Math.abs(z.fuelPerMinuteWhileCrafting - 51) < 1e-9 && Math.abs(z.fuelPerMinuteEachAtTarget - 32.57) < 1e-2, 'the brief says 32.6 nutrients a minute a chamber');
  assert.deepEqual(z.chest, { slots: 48, stack: 200, capacity: 9600, alarmShare: 0.8, alarmAbove: 7679, alarmAt: 7680, minutesToFillAtTarget: 160 });
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['IN-1', 'bioflux', 'belt', 'north', 34.5, 54]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.side, x.perMinute, x.maxPerMinute]), [['OUT-1', 'agricultural-science-pack', 'chest', 'east', 60, 94]]);
});

test('pack line: the ports are where the brief puts them (world tiles)', () => {
  assert.deepEqual(m.site.originWorldTile, { x: 177, y: 64 });
  assert.deepEqual(m.inputPorts[0].worldCentre, { x: 177.5, y: 64.5 }, 'B-OUT');
  assert.deepEqual(m.outputPorts[0].worldCentre, { x: 196.5, y: 86.5 }, 'provider chest');
  assert.deepEqual(m.chamberPorts.map(c => [c.id, c.bioflux.worldCentre, c.packs.worldCentre]), [
    ['P-A', { x: 181.5, y: 82.5 }, { x: 181.5, y: 86.5 }], ['P-B', { x: 189.5, y: 82.5 }, { x: 189.5, y: 86.5 }], ['P-C', { x: 181.5, y: 90.5 }, { x: 180.5, y: 90.5 }]]);
  assert.deepEqual(m.chamberPorts.map(c => c.standIn.worldCentre), [{ x: 181.5, y: 84.5 }, { x: 189.5, y: 84.5 }, { x: 181.5, y: 92.5 }]);
  assert.deepEqual(PACK_CHAMBERS.map(c => c.id), ['P-A', 'P-B', 'P-C']);
  const chestArm = es.find(e => e.name === 'fast-inserter' && !e.use_filters);
  assert.deepEqual([chestArm.position.x + ORIGIN.x, chestArm.position.y + ORIGIN.y], [195.5, 86.5], 'inserter (195.5,86.5)');
  assert.deepEqual(m.gates, { north: { entity: m.gates.north.entity, world: { x: 177, y: 74 } }, east: { entity: m.gates.east.entity, world: { x: 194, y: 86 } } });
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [20, 28, 560]);
});

test('pack line: filtered arms, one chest, one lamp on a wire, no egg anywhere, nothing else', () => {
  assert.deepEqual(m.products, ['agricultural-science-pack']);
  assert.ok(es.every(e => !e.recipe && !e.items && !/biochamber|beacon|splitter|loader|pipe|roboport|stack-inserter|bulk-inserter/.test(e.name)));
  assert.ok(!JSON.stringify(es).includes('egg'), 'no egg appears on any entity');
  const arms = es.filter(e => e.use_filters);
  assert.equal(arms.length, 6);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === FEED_ARM_FILTER.join()).length, 3);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === PACK_ARM_FILTER.join()).length, 3);
  assert.deepEqual(FEED_ARM_FILTER, ['bioflux']);
  assert.deepEqual(PACK_ARM_FILTER, ['agricultural-science-pack', 'spoilage']);
  assert.equal(es.filter(e => e.name === 'passive-provider-chest').length, 1);
  assert.equal(es.filter(e => e.name === 'substation').length, 1);
  const lamp = es.find(e => e.name === 'small-lamp'), chest = es.find(e => e.name === 'passive-provider-chest');
  assert.deepEqual(bp.blueprint.wires, [[chest.entity_number, 1, lamp.entity_number, 1]]);
  assert.deepEqual(lamp.control_behavior.circuit_condition, { first_signal: { type: 'item', name: 'agricultural-science-pack', quality: 'normal' }, comparator: '>', constant: 7679 });
  assert.deepEqual(m.footprint.counts, { 'display-panel': 7, 'fast-inserter': 7, 'fast-transport-belt': 56, 'fast-underground-belt': 8, 'passive-provider-chest': 1, 'small-lamp': 1, substation: 1 });
});

test('pack line: nothing stands on a tile the egg cell, the wall, the turrets or the roboport keep', () => {
  const taken = new Set();
  for (const e of es) {
    const s = e.name === 'substation' ? 2 : 1, x0 = Math.round(e.position.x - s / 2) + ORIGIN.x, y0 = Math.round(e.position.y - s / 2) + ORIGIN.y;
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) taken.add((x0 + u) + ',' + (y0 + v));
  }
  for (const [name, r] of Object.entries(NEIGHBOURS)) for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) assert.ok(!taken.has(x + ',' + y), `${name} at ${x},${y}`);
  assert.ok(taken.has('177,74') && taken.has('194,86'), 'the two gate tiles are the two the line uses');
  for (const x of [179, 183, 191]) for (let y = 75; y <= 86; y++) assert.ok(!taken.has(x + ',' + y), `column x=${x} stays free of this blueprint at y=${y}`);
  for (let y = 87; y <= 89; y++) assert.ok(!taken.has('179,' + y), 'column x=179 stays free down to y=89');
});

test('pack line: passes the static audit, and the audit catches what it is meant to catch', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  assert.ok(audit.checksTotal >= 30);
  const fails = (a, part) => { assert.equal(a.passed, false); assert.ok(a.errors.some(e => e.includes(part)), part + ' in ' + JSON.stringify(a.errors)); };
  fails(mutate(l => { const a = at(l, 181, 82); delete a.use_filters; delete a.filters; delete a.filter_mode; }), 'whitelist');
  fails(mutate(l => { at(l, 182, 81).type = 'output'; }), 'underground');
  fails(mutate(l => { at(l, 181, 89).direction = 12; }), 'belt lines');
  fails(mutate(l => { l.push({ entity_number: 999, name: 'biochamber', position: { x: 15.5, y: 15.5 }, recipe: 'agricultural-science-pack' }); }), 'allows');
  fails(mutate(l => { const pn = at(l, 182, 88); pn.position = { x: ORIGIN.x ? 4.5 : 0, y: 20.5 }; }), 'reserves');
  fails(mutate((l, c) => { l.find(e => e.name === 'small-lamp').control_behavior.circuit_condition.constant = 7000; }), 'alarm');
  fails(mutate(l => { at(l, 181, 86).direction = 8; }), 'picks up');
  fails(mutate(l => { l.splice(l.indexOf(at(l, 188, 81)), 1); }), 'belt');
});

test('pack line: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [20, 28, 560]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.item, x.worldTile]), m.inputPorts.map(x => [x.id, x.item, x.worldTile]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.item, x.worldTile]), m.outputPorts.map(x => [x.id, x.item, x.worldTile]));
  assert.deepEqual(ports.chamberPorts.map(x => x.id), ['P-A', 'P-B', 'P-C']);
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only/.test(text), 'without a passing report for this exact string the README says static only');
});

test('pack line: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.foreignTotal, 0, mode + ': no item but bioflux and packs ever stood on the blueprint'); }
  assert.equal(FLOOR_SHARE, 0.95);
  const ms = report.measured;
  assert.ok(ms.steady.outputsPerMinute['agricultural-science-pack'] >= 57 && ms.steady.outputsPerMinute['agricultural-science-pack'] <= 63);
  for (const [id, v] of Object.entries(ms.steady.chamberCraftsPerMinute)) assert.ok(v >= 0.9 * 11.49, id + ' gets its share');
  assert.equal(ms.alarm.below.lit, false); assert.equal(ms.alarm.atThreshold.lit, true); assert.equal(ms.alarm.whenFull.lit, true); assert.equal(ms.alarm.afterEmptied.lit, false);
  assert.equal(ms.chestFull.chestAtEnd, 9600);
  assert.ok(Math.abs(ms.chestEmptied.levelChangeOverWindow) <= 60);
  assert.ok(ms.stalled.chamberCraftsInLast5.every(v => v === 0));
  assert.ok(ms.atTheLimit.outputsPerMinute['agricultural-science-pack'] >= 90);
  assert.deepEqual(m.measured, ms);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(ms));
});

test('pack line: no other blueprint folder or protected file is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8', cwd: path.resolve(HERE, '../../..') }); } catch { return t.skip('not a git checkout'); }
  assert.equal(out.trim(), '');
});
