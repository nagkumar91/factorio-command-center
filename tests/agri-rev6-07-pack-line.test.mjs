// Agri pack line, revision 6 (blueprint-sources/agri-supplies/rev6/07-pack-line): bioflux requester chests in, 60 agricultural science packs a minute out in three provider chests, robots only.
// Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/rev6/07-pack-line/lib.mjs';
import { auditBlueprint, GAP_EXCEPTIONS } from '../scripts/agri-supplies/rev6/07-pack-line/audit.mjs';
import { design, sizing, ORIGIN, NEIGHBOURS, PACK_ARM_FILTER, FEED_ARM_FILTER, PACK_CHAMBERS, BOT, PB } from '../scripts/agri-supplies/rev6/07-pack-line/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/07-pack-line/readme.mjs';
import { scenarios, FLOOR_SHARE } from '../scripts/agri-supplies/rev6/07-pack-line/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/07-pack-line/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);
const at = (list, x, y, name) => list.find(e => Math.floor(e.position.x) === x - ORIGIN.x && Math.floor(e.position.y) === y - ORIGIN.y && (!name || e.name === name));
const mutate = fn => { const c = JSON.parse(JSON.stringify(bp)); fn(c.blueprint.entities, c); return auditBlueprint(c, m, p); };

test('rev6 pack line: the pinned recipe, machine, modules, chests and inserters are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['agricultural-science-pack'], b = p.entities.biochamber;
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'bioflux', amount: 1 }, { type: 'item', name: 'pentapod-egg', amount: 1 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'agricultural-science-pack', amount: 1 }]);
  assert.equal(r.energy_required, 4); assert.equal(r.allow_productivity, true);
  assert.equal(b.crafting_speed, 2); assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.deepEqual(p.items['productivity-module-2'].effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items['agricultural-science-pack'].stack_size, 200);
  assert.equal(p.items['agricultural-science-pack'].spoil_ticks, 216000, 'packs spoil in 60 minutes');
  assert.equal(p.items.bioflux.spoil_ticks, 432000, 'bioflux spoils in 2 hours');
  assert.equal(p.entities['passive-provider-chest'].inventory_size, 48);
  assert.equal(p.entities['passive-provider-chest'].logistic_mode, 'passive-provider');
  assert.equal(p.entities['requester-chest'].logistic_mode, 'requester');
  assert.ok(p.entities['fast-inserter'].filter_count >= 2);
});

test('rev6 pack line: the figures follow from the recipe (1.74x, speed 1.2, 11.5 bioflux and 20 packs a chamber, request 23, robots 8.25 tiles a second)', () => {
  const z = sizing(p);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9);
  assert.equal(z.craftsPerMinuteEach, 18);
  assert.ok(Math.abs(z.perMinute.bioflux - 34.4828) < 1e-3);
  assert.ok(Math.abs(z.perMinute.perChamberBioflux - 11.4943) < 1e-3);
  assert.equal(z.perMinute.perChamberPacks, 20);
  assert.ok(Math.abs(z.chamberDuty - 0.6386) < 1e-3);
  assert.deepEqual(z.request, { bioflux: 23, minutes: 2, ceilingFactor: 2.2, ceiling: 50 });
  assert.equal(z.chest.capacity, 9600);
  assert.equal(z.chest.alarmCapacity, 2400); assert.equal(z.chest.alarmAt, 1920); assert.equal(z.chest.alarmAbove, 1919);
  assert.ok(Math.abs(BOT.speed - 8.25) < 1e-9 && BOT.payload === 3 && BOT.handling === 4);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.kind, x.request, x.perMinute, x.maxPerMinute]), ['A', 'B', 'C'].map(l => ['RQ-B_' + l, 'bioflux', 'requester chest', 23, 11.5, 18]));
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.kind, x.perMinute, x.maxPerMinute]), ['A', 'B', 'C'].map(l => ['PK_' + l, 'agricultural-science-pack', 'passive provider chest', 20, 31.3]));
});

test('rev6 pack line: the ports are where the plan puts them (world tile centres) and bots match the brief\'s arithmetic', () => {
  assert.deepEqual(m.site.originWorldTile, { x: 179, y: 80 });
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.worldCentre, x.inserter.worldCentre]), [
    ['RQ-B_A', { x: 181.5, y: 81.5 }, { x: 181.5, y: 82.5 }], ['RQ-B_B', { x: 189.5, y: 81.5 }, { x: 189.5, y: 82.5 }], ['RQ-B_C', { x: 185.5, y: 92.5 }, { x: 185.5, y: 91.5 }]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.worldCentre, x.inserter.worldCentre, x.lamp.worldCentre]), [
    ['PK_A', { x: 180.5, y: 81.5 }, { x: 180.5, y: 82.5 }, { x: 180.5, y: 80.5 }], ['PK_B', { x: 192.5, y: 83.5 }, { x: 191.5, y: 83.5 }, { x: 192.5, y: 82.5 }], ['PK_C', { x: 188.5, y: 89.5 }, { x: 187.5, y: 89.5 }, { x: 189.5, y: 89.5 }]]);
  assert.deepEqual(PB, { x: 180.5, y: 61.5 });
  assert.deepEqual(m.inputPorts.map(x => [x.bots.distance, x.bots.tripSeconds, x.bots.botsPlanned]), [[20, 8.9, 1], [21.9, 9.3, 1], [31.4, 11.6, 1]]);
  assert.ok(m.inputPorts.every(x => x.worldCentre.y <= 92.5), 'every chest at y <= 92.5');
  assert.ok(m.outputPorts.every(x => x.worldCentre.y <= 92.5));
  assert.deepEqual(PACK_CHAMBERS.map(c => c.id), ['P-A', 'P-B', 'P-C']);
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [14, 13, 182]);
  assert.deepEqual(m.power.externalPole, { x: 16, y: 8 });
  const sub = es.find(e => e.name === 'substation');
  assert.deepEqual([sub.position.x + ORIGIN.x, sub.position.y + ORIGIN.y], [188, 87]);
});

test('rev6 pack line: no belt, filtered inserters, three requests of 23, no request on the providers, one lamp each on a wire, no egg anywhere', () => {
  assert.deepEqual(m.products, ['agricultural-science-pack']);
  assert.ok(es.every(e => !e.recipe && !e.items && !/belt|biochamber|beacon|splitter|loader|pipe|roboport|stack-inserter|bulk-inserter/.test(e.name)));
  assert.ok(!JSON.stringify(es).includes('egg'), 'no egg appears on any entity');
  const arms = es.filter(e => e.use_filters);
  assert.equal(arms.length, 6);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === FEED_ARM_FILTER.join()).length, 3);
  assert.equal(arms.filter(e => e.filters.map(f => f.name).join() === PACK_ARM_FILTER.join()).length, 3);
  assert.deepEqual(FEED_ARM_FILTER, ['bioflux']);
  assert.deepEqual(PACK_ARM_FILTER, ['agricultural-science-pack', 'spoilage']);
  const rq = es.filter(e => e.name === 'requester-chest'), pk = es.filter(e => e.name === 'passive-provider-chest'), lamps = es.filter(e => e.name === 'small-lamp');
  assert.equal(rq.length, 3); assert.equal(pk.length, 3); assert.equal(lamps.length, 3); assert.equal(es.filter(e => e.name === 'substation').length, 1);
  for (const e of rq) assert.deepEqual(e.request_filters, { sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: 'bioflux', quality: 'normal', comparator: '=', count: 23 }] }] });
  for (const e of pk) { assert.equal(e.request_filters, undefined); assert.equal(e.bar, undefined); }
  assert.equal(bp.blueprint.wires.length, 3);
  for (const l of lamps) assert.deepEqual(l.control_behavior.circuit_condition, { first_signal: { type: 'item', name: 'agricultural-science-pack', quality: 'normal' }, comparator: '>', constant: 1919 });
  assert.deepEqual(m.footprint.counts, { 'display-panel': 4, 'fast-inserter': 6, 'passive-provider-chest': 3, 'requester-chest': 3, 'small-lamp': 3, substation: 1 });
});

test('rev6 pack line: nothing stands on a tile the egg cell keeps; every chest keeps its gap to the egg chambers', () => {
  const taken = new Set();
  for (const e of es) {
    const s = e.name === 'substation' ? 2 : 1, x0 = Math.round(e.position.x - s / 2) + ORIGIN.x, y0 = Math.round(e.position.y - s / 2) + ORIGIN.y;
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) taken.add((x0 + u) + ',' + (y0 + v));
  }
  for (const [name, r] of Object.entries(NEIGHBOURS)) for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) assert.ok(!taken.has(x + ',' + y), `${name} at ${x},${y}`);
  const gaps = auditBlueprint(bp, m, p).checks.find(c => /Every chest keeps/.test(c.name)).detail;
  assert.deepEqual(gaps, { 'RQ-B_A': 2, PK_A: 1, 'RQ-B_B': 2, PK_B: 5, 'RQ-B_C': 2, PK_C: 3 });
  assert.deepEqual(Object.keys(GAP_EXCEPTIONS), ['PK_A']);
});

test('rev6 pack line: passes the static audit, and the audit catches what it is meant to catch', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  assert.ok(audit.checksTotal >= 40);
  const fails = (a, part) => { assert.equal(a.passed, false); assert.ok(a.errors.some(e => e.includes(part)), part + ' in ' + JSON.stringify(a.errors)); };
  fails(mutate(l => { const a = at(l, 181, 82, 'fast-inserter'); delete a.use_filters; delete a.filters; delete a.filter_mode; }), 'whitelist');
  fails(mutate(l => { at(l, 181, 82, 'fast-inserter').direction = 8; }), 'takes from');
  fails(mutate(l => { l.push({ entity_number: 999, name: 'biochamber', position: { x: 15.5, y: 15.5 }, recipe: 'agricultural-science-pack' }); }), 'allows');
  fails(mutate(l => { l.push({ entity_number: 999, name: 'fast-transport-belt', position: { x: 15.5, y: 15.5 } }); }), 'pinned prototypes');
  fails(mutate(l => { at(l, 189, 86, 'display-panel').position = { x: -1.5, y: 0.5 }; }), 'reserves');
  fails(mutate(l => { l.find(e => e.name === 'small-lamp').control_behavior.circuit_condition.constant = 7000; }), 'alarm');
  fails(mutate(l => { l.find(e => e.name === 'requester-chest').request_filters.sections[0].filters[0].count = 46; }), 'request');
  fails(mutate(l => { at(l, 188, 89, 'passive-provider-chest').position = { x: 9.5, y: 13.5 }; }), 'y <=');
  fails(mutate(l => { l.splice(l.indexOf(at(l, 188, 87, 'substation')), 1); }), 'allows');
});

test('rev6 pack line: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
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
  assert.deepEqual([env.width, env.height, env.area], [14, 13, 182]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.worldTile]), m.inputPorts.map(x => [x.id, x.worldTile]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.worldTile]), m.outputPorts.map(x => [x.id, x.worldTile]));
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only/.test(text), 'without a passing report for this exact string the README says static only');
});

test('rev6 pack line: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.foreignTotal, 0, mode + ': no item but bioflux and packs ever stood in a chest, hand or robot'); assert.equal(run.eggsPutIn > 0, true); }
  assert.equal(FLOOR_SHARE, 0.95);
  const ms = report.measured;
  assert.ok(ms.steady.outputsPerMinute === undefined && ms.outputsPerMinute['agricultural-science-pack'] >= 57 && ms.outputsPerMinute['agricultural-science-pack'] <= 63);
  for (const [id, v] of Object.entries(ms.steady.chamberCraftsPerMinute)) assert.ok(v >= 0.9 * 11.49 - 0.05, id + ' gets its share');
  assert.ok(ms.requesterMaxOverAllScenarios <= 50, 'a requester never holds more than 2.2 x 23');
  assert.ok(ms.robotsTake.labsPerMinute >= 57);
  for (const v of Object.values(ms.robotsTake.providerChange)) assert.ok(Math.abs(v) <= 60);
  assert.equal(Object.values(ms.alarm.below).every(a => !a.lit), true); assert.equal(Object.values(ms.alarm.atThreshold).every(a => a.lit), true);
  assert.equal(Object.values(ms.alarm.whenFull).every(a => a.lit), true); assert.equal(Object.values(ms.alarm.afterEmptied).every(a => !a.lit), true);
  assert.deepEqual(Object.values(ms.chestFull.providersEnd), [9600, 9600, 9600]);
  assert.ok(ms.chestFull.craftsInLast5.every(v => v === 0));
  assert.ok(ms.stalled.craftsInLast5.every(v => v === 0));
  assert.ok(ms.atTheLimit.packsMadePerMinute >= 90);
  for (const c of Object.values(ms.conservation)) assert.ok(c.biofluxUnaccounted === 0 && c.packsUnaccounted === 0);
  assert.deepEqual(m.measured, ms);
  assert.equal(JSON.stringify(summarize(report)), JSON.stringify(ms));
});

test('rev6 pack line: no other blueprint folder or protected file is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/agri-supplies/01-yumako-farm', 'blueprint-sources/agri-supplies/07-pack-line', 'scripts/agri-supplies/07-pack-line', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json'], { encoding: 'utf8', cwd: path.resolve(HERE, '../../../..') }); } catch { return t.skip('not a git checkout'); }
  assert.equal(out.trim(), '');
});
