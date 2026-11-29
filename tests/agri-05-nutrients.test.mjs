// Agricultural loop 5, nutrients (blueprint-sources/agri-supplies/05-nutrients): one biochamber with 4 productivity-module-2 turns bioflux into nutrients,
// a one-lane turbo trunk carries them to every consumer and the Egg Cell gate, spoilage sinks. Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/05-nutrients/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/05-nutrients/audit.mjs';
import { design, sizing, CONSUMERS, FOREIGN } from '../scripts/agri-supplies/05-nutrients/design.mjs';
import { readme } from '../scripts/agri-supplies/05-nutrients/readme.mjs';
import { scenarios, FLOOR_SHARE, AGE_CEILING, N2_AGE_CEILING, SELF_FEEDING_MINUTES, HAND } from '../scripts/agri-supplies/05-nutrients/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/05-nutrients/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('nutrients: the pinned recipe, chamber, module and belt are what the design assumes (checked against the dump, not the brief)', () => {
  const r = p.recipes['nutrients-from-bioflux'], b = p.entities.biochamber, mod = p.items['productivity-module-2'];
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(r.ingredients, [{ type: 'item', name: 'bioflux', amount: 5 }]);
  assert.deepEqual(r.results, [{ type: 'item', name: 'nutrients', amount: 40 }]);
  assert.equal(r.energy_required, 2);
  assert.equal(r.allow_productivity, true);
  assert.deepEqual(r.categories, ['organic']);
  assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.equal(b.crafting_speed, 2);
  assert.equal(b.energy_usage, '500kW');
  assert.deepEqual(mod.effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.items.nutrients.spoil_ticks, 18000, 'nutrients live 5 minutes');
  assert.equal(p.items.nutrients.spoil_result, 'spoilage');
  assert.equal(p.entities['turbo-transport-belt'].speed, 0.125);
  assert.equal(p.entities['turbo-underground-belt'].max_distance, 11);
  assert.equal(p.entities['passive-provider-chest'].inventory_size, 48);
  assert.ok(p.entities['fast-inserter'].filter_count >= 1 && p.entities['bulk-inserter'].bulk === true);
  assert.ok(p.technologies.bioflux.effects.some(e => e.recipe === 'nutrients-from-bioflux'));
});

test('nutrients: one chamber meets the consumer table; the figures follow from the recipe, the modules and the consumers', () => {
  const z = sizing(p);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9);
  assert.ok(Math.abs(z.productivity - 0.74) < 1e-9);
  assert.ok(Math.abs(z.nutrientsPerCraft - 69.6) < 1e-9);
  assert.ok(Math.abs(z.burnPerSecond - 0.85) < 1e-9);
  assert.deepEqual(CONSUMERS, { N1: 24.2, N2: 24.2, N3: 19.4, N4: 46.5, N5: 21, 'N-GATE': 902 });
  assert.ok(Math.abs(z.perMinute.nutrients - 1058.85) < 0.01);
  assert.ok(Math.abs(z.perMinute.bioflux - 76.07) < 0.01);
  assert.ok(Math.abs(z.perMinute.ownFuel - 21.55) < 0.01);
  assert.ok(z.utilization > 0.4 && z.utilization < 0.45);
  assert.equal(z.beltLanePerMinute, 1800, 'a turbo lane carries 30 a second');
  assert.ok(z.perMinute.gate / 60 < 30, 'the gate takes half a lane');
  assert.equal(m.sizing.perMinute.nutrients, z.perMinute.nutrients);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item, x.perMinute]), [['IN-BF1', 'bioflux', 76.1]]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item, x.perMinute]), [['N1', 'nutrients', 24.2], ['N2', 'nutrients', 24.2], ['N3', 'nutrients', 19.4], ['N4', 'nutrients', 46.5], ['N5', 'nutrients', 21], ['N-GATE', 'nutrients', 902], ['SPOIL', 'spoilage', 0], ['SPOIL-N1', 'spoilage', 0], ['SPOIL-N2', 'spoilage', 0], ['SPOIL-N3', 'spoilage', 0]]);
});

test('nutrients: the ports are at the tiles the brief names, in world tiles of the save surface', () => {
  const o = m.placement.worldOrigin, all = [...m.inputPorts, ...m.outputPorts], by = id => all.find(x => x.id === id);
  assert.deepEqual(o, { x: 165, y: 50 });
  const world = id => ({ x: by(id).tile.x + o.x, y: by(id).tile.y + o.y });
  assert.deepEqual(world('N1'), { x: 167, y: 54 });
  assert.deepEqual(world('N2'), { x: 167, y: 64 });
  assert.deepEqual(world('N3'), { x: 185, y: 54 });
  assert.deepEqual(world('N-GATE'), { x: 179, y: 74 });
  assert.deepEqual(by('N-GATE').worldCentre, { x: 179.5, y: 74.5 });
  assert.deepEqual(world('N4'), { x: 178, y: 55 });
  assert.deepEqual(world('N5'), { x: 178, y: 63 });
  assert.deepEqual(m.machines.map(x => [x.worldTile.x, x.worldTile.y, x.recipe]), [[176, 52, 'nutrients-from-bioflux']]);
  assert.deepEqual(by('IN-BF1').worldTiles, [{ x: 176, y: 55 }, { x: 177, y: 55 }]);
  assert.deepEqual(m.power.externalPoleWorld, { x: 190, y: 64 });
});

test('nutrients: one recipe, one chamber with four modules, five bulk inserters, filtered sinks, nothing else', () => {
  assert.deepEqual(m.products, ['nutrients', 'spoilage']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe, x.modules]), [['biochamber', 'nutrients-from-bioflux', { 'productivity-module-2': 4 }]]);
  assert.ok(es.filter(e => e.recipe).every(e => e.recipe === 'nutrients-from-bioflux'));
  const mods = es.find(e => e.name === 'biochamber').items;
  assert.deepEqual(mods, [{ id: { name: 'productivity-module-2' }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack })) } }]);
  assert.ok(es.every(e => !/pipe|loader|roboport|beacon|constant|decider|arithmetic/.test(e.name)));
  assert.deepEqual(m.footprint.counts, { biochamber: 1, 'bulk-inserter': 5, 'display-panel': 12, 'fast-inserter': 8, 'passive-provider-chest': 4, substation: 4, 'turbo-splitter': 3, 'turbo-transport-belt': 56, 'turbo-underground-belt': 4 });
  const arms = es.filter(e => e.use_filters);
  assert.equal(arms.length, 4);
  assert.ok(arms.every(e => e.filters.map(f => f.name).join() === 'spoilage'));
  const splitters = es.filter(e => e.name === 'turbo-splitter');
  assert.equal(splitters.filter(e => e.filter).length, 1, 'only the tail splitter carries a filter: a splitter filter sends every item of the kind to one side and every other item to the other');
  assert.equal(splitters.find(e => e.filter).filter.name, 'spoilage');
  assert.equal(es.filter(e => e.name === 'substation').length, 4);
  assert.ok(es.filter(e => /belt/.test(e.name)).every(e => e.name.startsWith('turbo-')));
});

test('nutrients: passes the static audit, and the audit catches the faults it exists for', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  const clone = () => JSON.parse(JSON.stringify(bp));
  const fails = (mutate, name) => { const c = clone(); mutate(c.blueprint.entities); const a = auditBlueprint(c, m, p); assert.equal(a.passed, false, name); return a.errors; };
  fails(e => { e.find(x => x.name === 'turbo-splitter' && x.filter).filter = undefined; }, 'the tail splitter loses its spoilage filter');
  fails(e => { const s = e.find(x => x.name === 'turbo-splitter' && !x.filter); s.filter = { name: 'spoilage', quality: 'normal', comparator: '=' }; s.output_priority = 'left'; }, 'a branch splitter gets a filter');
  fails(e => { e.find(x => x.name === 'biochamber').recipe = 'bioflux'; }, 'the wrong recipe');
  fails(e => { e.find(x => x.name === 'biochamber').items[0].items.in_inventory.pop(); }, 'three modules instead of four');
  fails(e => { e.find(x => x.use_filters).filters[0].name = 'nutrients'; }, 'a sink arm that takes nutrients');
  fails(e => { const b = e.find(x => x.name === 'turbo-transport-belt' && x.direction === 8); b.direction = 12; }, 'a belt turned the wrong way');
  fails(e => { e.splice(e.findIndex(x => x.name === 'turbo-underground-belt' && x.type === 'output'), 1); }, 'a tunnel without its exit');
  fails(e => { e.find(x => x.name === 'bulk-inserter').name = 'fast-inserter'; }, 'a bulk inserter swapped (capacity)');
  fails(e => { e.find(x => x.name === 'substation').position.x += 40; }, 'a substation moved away (power)');
  fails(e => { const b = e.find(x => x.name === 'turbo-transport-belt'); e.push({ ...b, entity_number: 9999, position: { ...b.position, x: b.position.x + 0.0 } }); }, 'two belts on one tile');
});

test('nutrients: nothing stands on a tile the neighbouring blueprints of the loop use', () => {
  const o = m.placement.worldOrigin, foreign = new Set(FOREIGN.flatMap(([, tiles]) => tiles.map(([x, y]) => x + ',' + y)));
  assert.ok(foreign.size > 150);
  assert.ok(foreign.has('177,64') && foreign.has('180,57') && foreign.has('176,55') && foreign.has('173,68'));
  const bad = [];
  for (const e of es) { const w = e.name === 'biochamber' ? 3 : e.name === 'substation' ? 2 : e.name === 'turbo-splitter' ? ((e.direction === 4 || e.direction === 12) ? [1, 2] : [2, 1]) : 1, [tw, th] = Array.isArray(w) ? w : [w, w]; for (let u = 0; u < tw; u++) for (let v = 0; v < th; v++) { const x = Math.round(e.position.x - tw / 2) + u + o.x, y = Math.round(e.position.y - th / 2) + v + o.y; if (foreign.has(x + ',' + y)) bad.push([e.name, x, y]); } }
  assert.deepEqual(bad, []);
});

test('nutrients: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
  assert.equal(sha(code), m.candidateSha256);
  assert.equal(m.prototypeSha256, prototypeSha256);
  assert.equal(JSON.stringify(decode(encode(bp))), JSON.stringify(bp));
  assert.equal(encodeKeeping(bp, code), code);
  const d = design(p, { prototypeSha256, committedCode: code + '\n' });
  assert.equal(d.code, code); assert.equal(d.hash, m.candidateSha256);
  const { measured, outputsPerMinute, inputsPerMinute, ...rest } = m;
  assert.deepEqual(JSON.parse(JSON.stringify(d.manifest)), rest);
  const env = envelope(es, p);
  assert.deepEqual([env.width, env.height, env.area], [m.footprint.width, m.footprint.height, m.footprint.area]);
  assert.deepEqual([m.footprint.width, m.footprint.height], [22, 25]);
  assert.deepEqual(await readJson(path.join(dir, 'footprint.json')), m.footprint);
  const ports = await readJson(path.join(dir, 'ports.json'));
  assert.equal(ports.candidateSha256, m.candidateSha256);
  assert.deepEqual(ports.worldOrigin, m.placement.worldOrigin);
  assert.deepEqual(ports.inputs.map(x => [x.id, x.item, x.tile]), m.inputPorts.map(x => [x.id, x.item, x.tile]));
  assert.deepEqual(ports.outputs.map(x => [x.id, x.item, x.tile]), m.outputPorts.map(x => [x.id, x.item, x.tile]));
  assert.equal(ports.power.entry, m.power.entry);
  const text = await fs.readFile(path.join(dir, 'README.md'), 'utf8');
  assert.ok(text.includes(m.candidateSha256));
  const proven = report && report.passed && report.blueprintSha256 === m.candidateSha256 ? report : null;
  assert.equal(text, readme(d, auditBlueprint(d.blueprint, d.manifest, p), proven, p, report));
  if (!proven) assert.ok(/Static only|partially native-tested/.test(text), 'without a passing report for this exact string the README says so');
});

test('nutrients: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.handFedNutrients, HAND.NC + HAND.BF1 + HAND.BF2); }
  assert.equal(FLOOR_SHARE, 0.99);
  const s = report.measured.steady;
  assert.ok(s.nutrientsMadePerMinute >= 1006 && s.nutrientsMadePerMinute <= 1112, 'nutrients made within 5% of 1,059');
  for (const [id, v] of Object.entries(m.outputPorts.filter(x => /^N(\d|-GATE)/.test(x.id)).reduce((a, x) => ({ ...a, [x.id]: x.perMinute }), {})).filter(([id]) => ['N1', 'N2', 'N3', 'N-GATE'].includes(id))) assert.ok(s.takenPerMinute[id] >= v * FLOOR_SHARE - 1e-9, id);
  assert.equal(s.chamberFuelEmptySeconds, 0);
  for (const id of ['N1', 'N3', 'N-GATE', 'trunk']) assert.ok(s.ageSeconds[id].p95 <= AGE_CEILING, id);
  assert.ok(s.ageSeconds.N2.p95 <= N2_AGE_CEILING);
  assert.ok(report.measured.blackStart.selfFeedingMinute <= SELF_FEEDING_MINUTES);
  assert.ok(report.measured.gateStalled.spoilageInChestsAfterStop > 0 && report.measured.gateStalled.recoverySeconds <= 120);
  assert.deepEqual(report.measured.consumersStalled.standingSpoilageAtEnd, { N1: 0, N2: 0, N3: 0 });
  assert.ok(report.measured.atTheLimit.gatePerMinute > CONSUMERS['N-GATE'] * 1.2);
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('nutrients: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
