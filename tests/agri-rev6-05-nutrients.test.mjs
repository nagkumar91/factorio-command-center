// Agricultural loop 5, revision 6, nutrients (blueprint-sources/agri-supplies/rev6/05-nutrients): the nutrient chamber NC and the spoilage recycler SR, belt-free, with their
// requester and provider chests. Needs only the pinned data beside the generator and the committed files; no game.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { HERE, published, prototypes, readJson, encode, encodeKeeping, decode, sha, envelope } from '../scripts/agri-supplies/rev6/05-nutrients/lib.mjs';
import { auditBlueprint } from '../scripts/agri-supplies/rev6/05-nutrients/audit.mjs';
import { design, sizing, FOREIGN, CAPS, REQUESTS } from '../scripts/agri-supplies/rev6/05-nutrients/design.mjs';
import { readme } from '../scripts/agri-supplies/rev6/05-nutrients/readme.mjs';
import { scenarios, FLOOR_SHARE, STOCK_SHARE, SELF_FEEDING_MINUTES, HAND, SINK_FLOOR } from '../scripts/agri-supplies/rev6/05-nutrients/scenario.mjs';
import { summarize } from '../scripts/agri-supplies/rev6/05-nutrients/summary.mjs';

const p = await prototypes();
const prototypeSha256 = sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
const dir = published();
const m = await readJson(path.join(dir, 'manifest.json'));
const code = (await fs.readFile(path.join(dir, 'blueprint.txt'), 'utf8')).trim();
const bp = decode(code), es = bp.blueprint.entities;
const report = await readJson(path.join(dir, 'native-report.json')).catch(() => null);
const status = await readJson(path.join(dir, 'native-status.json')).catch(() => null);

test('rev6 nutrients: the pinned recipes, chamber, module and chests are what the design assumes (checked against the dump, not the brief)', () => {
  const rn = p.recipes['nutrients-from-bioflux'], rs = p.recipes['nutrients-from-spoilage'], b = p.entities.biochamber, mod = p.items['productivity-module-2'];
  assert.equal(p.gameVersion, '2.1.25');
  assert.deepEqual(rn.ingredients, [{ type: 'item', name: 'bioflux', amount: 5 }]);
  assert.deepEqual(rn.results, [{ type: 'item', name: 'nutrients', amount: 40 }]);
  assert.equal(rn.energy_required, 2);
  assert.deepEqual(rs.ingredients, [{ type: 'item', name: 'spoilage', amount: 10 }]);
  assert.deepEqual(rs.results, [{ type: 'item', name: 'nutrients', amount: 1, percent_spoiled: 0.5 }]);
  assert.equal(rs.energy_required, 2);
  assert.equal(rs.allow_productivity, true);
  assert.deepEqual(rs.categories, ['organic', 'crafting']);
  assert.ok(p.technologies.agriculture.effects.some(e => e.recipe === 'nutrients-from-spoilage'));
  assert.equal(b.module_slots, 4);
  assert.deepEqual(b.effect_receiver, { base_effect: { productivity: 0.5 } });
  assert.equal(b.crafting_speed, 2);
  assert.equal(b.energy_usage, '500kW');
  assert.deepEqual(mod.effect, { productivity: 0.06, consumption: 0.6, pollution: 0.07, speed: -0.1 });
  assert.equal(p.items.nutrients.fuel_value, '2MJ');
  assert.equal(p.items.nutrients.stack_size, 100);
  assert.equal(p.items.nutrients.spoil_ticks, 18000, 'nutrients live 5 minutes');
  assert.equal(p.items.spoilage.stack_size, 200);
  assert.equal(p.entities['passive-provider-chest'].inventory_size, 48);
  assert.equal(p.entities['requester-chest'].inventory_size, 48);
  assert.ok(p.entities['fast-inserter'].filter_count >= 1 && p.entities['bulk-inserter'].bulk === true);
  assert.equal(p.entities['logistic-robot'].speed, 0.05);
  assert.equal(p.entities['logistic-robot'].max_payload_size, 1);
});

test('rev6 nutrients: the figures follow from the recipes, the modules and the consumers', () => {
  const z = sizing(p);
  assert.ok(Math.abs(z.speed - 1.2) < 1e-9 && Math.abs(z.productivity - 0.74) < 1e-9 && Math.abs(z.burnPerSecond - 0.85) < 1e-9);
  assert.ok(Math.abs(z.nc.nutrientsPerCraft - 69.6) < 1e-9);
  assert.ok(Math.abs(z.sr.nutrientsPerCraft - 1.74) < 1e-9 && z.sr.percentSpoiled === 0.5);
  assert.equal(z.sr.maxSpoilagePerMinute, 360);
  assert.ok(Math.abs(z.sr.maxMadePerMinute - 62.64) < 1e-9 && Math.abs(z.sr.maxBurnedPerMinute - 51) < 1e-9 && Math.abs(z.sr.max.netPerMinute - 11.64) < 1e-9);
  assert.ok(Math.abs(z.sr.design.madePerMinute - 4.35) < 1e-9 && Math.abs(z.sr.design.burnedPerMinute - 3.5417) < 1e-3 && Math.abs(z.sr.design.netPerMinute - 0.808) < 1e-3);
  assert.ok(Math.abs(z.perMinute.nutrients - 1058.03) < 0.02, 'NC makes 1,058 a minute (the brief rounds to 1,060)');
  assert.ok(Math.abs(z.perMinute.bioflux - 76.01) < 0.01);
  assert.ok(z.utilization > 0.4 && z.utilization < 0.45);
  assert.ok(Math.abs(z.perMinute.yard - 902) < 0.05);
  assert.ok(Math.abs(z.tripsPerMinute - 347) < 1, 'about 6 trips a second');
  assert.equal(m.sizing.perMinute.nutrients, z.perMinute.nutrients);
  assert.deepEqual(m.requests, REQUESTS);
  assert.deepEqual(m.caps, CAPS);
  assert.deepEqual([REQUESTS['RQ-N6'], REQUESTS['RQ-N7'], REQUESTS['RQ-SP']], [44, 8, 720]);
  assert.deepEqual(m.inputPorts.map(x => [x.id, x.item]), [['IN-BF1', 'bioflux'], ['RQ-N6', 'nutrients'], ['RQ-N7', 'nutrients'], ['RQ-SP', 'spoilage']]);
  assert.deepEqual(m.outputPorts.map(x => [x.id, x.item]), [['PN1', 'nutrients'], ['PN2', 'nutrients'], ['PN3', 'nutrients']]);
});

test('rev6 nutrients: the caps are one stack, not the brief\'s 530 (a stale-stack finding of the native test)', () => {
  assert.deepEqual(CAPS, { PN1: 96, PN2: 96, PN3: 63 });
  for (const c of Object.values(CAPS)) assert.ok(c + m.operatingResearch.itemsPerSwing <= p.items.nutrients.stack_size, 'chest cap plus the inserter hand fits one stack');
});

test('rev6 nutrients: the ports are at the tiles the brief names, in world tiles of the save surface', () => {
  const o = m.placement.worldOrigin, all = [...m.inputPorts, ...m.outputPorts], by = id => all.find(x => x.id === id);
  assert.deepEqual(o, { x: 180, y: 53 });
  const world = id => ({ x: by(id).tile.x + o.x, y: by(id).tile.y + o.y });
  assert.deepEqual(world('RQ-N6'), { x: 181, y: 53 });
  assert.deepEqual(by('RQ-N6').inserterWorldCentre, { x: 181.5, y: 54.5 });
  assert.deepEqual(world('RQ-N7'), { x: 185, y: 64 });
  assert.deepEqual(by('RQ-N7').inserterWorldCentre, { x: 185.5, y: 63.5 });
  assert.deepEqual(world('RQ-SP'), { x: 188, y: 61 });
  assert.deepEqual(by('RQ-SP').inserterWorldCentre, { x: 187.5, y: 61.5 });
  assert.deepEqual(world('PN1'), { x: 184, y: 55 });
  assert.deepEqual(by('PN1').inserterWorldCentre, { x: 183.5, y: 55.5 });
  assert.deepEqual(world('PN2'), { x: 184, y: 57 });
  assert.deepEqual(by('PN2').inserterWorldCentre, { x: 183.5, y: 57.5 });
  assert.deepEqual(world('PN3'), { x: 185, y: 58 });
  assert.deepEqual(by('PN3').inserterWorldCentre, { x: 185.5, y: 59.5 });
  assert.deepEqual(by('PN3').worldCentre, { x: 185.5, y: 58.5 });
  assert.deepEqual(m.machines.map(x => [x.worldTile.x, x.worldTile.y, x.recipe]), [[180, 55, 'nutrients-from-bioflux'], [184, 60, 'nutrients-from-spoilage']]);
  assert.deepEqual(by('IN-BF1').worldTiles, [{ x: 179, y: 55 }, { x: 179, y: 57 }]);
  assert.deepEqual(m.power.externalPoleWorld, { x: 192, y: 62 });
  assert.deepEqual([m.footprint.width, m.footprint.height, m.footprint.area], [10, 12, 120]);
});

test('rev6 nutrients: two chambers with four modules, three requesters, three providers, six inserters, one substation, no belt', () => {
  assert.deepEqual(m.products, ['nutrients']);
  assert.deepEqual(m.machines.map(x => [x.name, x.recipe, x.modules]), [['biochamber', 'nutrients-from-bioflux', { 'productivity-module-2': 4 }], ['biochamber', 'nutrients-from-spoilage', { 'productivity-module-2': 4 }]]);
  for (const c of es.filter(e => e.name === 'biochamber')) assert.deepEqual(c.items, [{ id: { name: 'productivity-module-2' }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack })) } }]);
  assert.ok(es.every(e => !/belt|splitter|pipe|loader|roboport|beacon|combinator/.test(e.name)), 'no belt, no roboport');
  assert.deepEqual(m.footprint.counts, { biochamber: 2, 'bulk-inserter': 3, 'display-panel': 8, 'fast-inserter': 3, 'passive-provider-chest': 3, 'requester-chest': 3, substation: 1 });
  const req = es.filter(e => e.name === 'requester-chest').map(e => [e.position.x, e.position.y, e.request_filters.sections[0].filters.map(f => [f.name, f.count])]);
  assert.deepEqual(req.map(r => r[2]), [[['nutrients', 44]], [['spoilage', 720]], [['nutrients', 8]]]);
  const gated = es.filter(e => e.control_behavior);
  assert.equal(gated.length, 3);
  assert.deepEqual(gated.map(e => e.control_behavior.circuit_condition.constant), [96, 96, 63]);
  assert.ok(gated.every(e => e.control_behavior.circuit_enabled === true && e.control_behavior.circuit_condition.first_signal.name === 'nutrients' && e.control_behavior.circuit_condition.comparator === '<'));
  assert.equal(bp.blueprint.wires.length, 3);
  assert.ok(es.filter(e => /inserter/.test(e.name)).every(e => !e.use_filters), 'every source holds one kind of item');
  assert.deepEqual(m.operatingResearch.list.slice(0, 3), ['bulk-inserter', 'inserter-capacity-bonus-1', 'inserter-capacity-bonus-2']);
  assert.equal(m.operatingResearch.itemsPerSwing, 4);
  assert.equal(m.operatingResearch.payload, 3);
  assert.ok(Math.abs(m.operatingResearch.tilesPerSecond - 8.25) < 1e-9);
  for (const name of [...m.operatingResearch.list, 'logistic-system', 'agriculture', 'bioflux', 'circuit-network']) assert.ok(m.technologyClosure.includes(name), name);
});

test('rev6 nutrients: passes the static audit, and the audit catches the faults it exists for', () => {
  const audit = auditBlueprint(bp, m, p);
  assert.equal(audit.passed, true, JSON.stringify(audit.errors));
  const clone = () => JSON.parse(JSON.stringify(bp));
  const fails = (mutate, name) => { const c = clone(); mutate(c.blueprint.entities, c.blueprint); const a = auditBlueprint(c, m, p); assert.equal(a.passed, false, name); return a.errors; };
  fails(e => { e.find(x => x.recipe === 'nutrients-from-spoilage').recipe = 'nutrients-from-bioflux'; }, 'SR on the wrong recipe');
  fails(e => { e.find(x => x.name === 'biochamber').items[0].items.in_inventory.pop(); }, 'three modules instead of four');
  fails(e => { e.find(x => x.name === 'requester-chest').request_filters.sections[0].filters[0].count = 45; }, 'a request that differs from the brief');
  fails(e => { e.find(x => x.control_behavior).control_behavior.circuit_condition.constant = 530; }, 'the brief\'s 530 cap (five stale stacks)');
  fails((e, b) => { b.wires.pop(); }, 'a cap that is not wired');
  fails(e => { e.find(x => x.name === 'bulk-inserter').name = 'fast-inserter'; }, 'a bulk inserter swapped (capacity)');
  fails(e => { e.find(x => x.name === 'bulk-inserter').direction = 0; }, 'an inserter turned the wrong way');
  fails(e => { e.find(x => x.name === 'substation').position.x += 40; }, 'a substation moved away (power)');
  fails(e => { const c = e.find(x => x.name === 'passive-provider-chest'); e.push({ ...c, entity_number: 9999 }); }, 'two chests on one tile');
  fails(e => { e.push({ entity_number: 9998, name: 'transport-belt', position: { x: 20.5, y: 20.5 } }); }, 'a belt (not in the pinned data, not allowed)');
});

test('rev6 nutrients: nothing stands on a tile the neighbouring blueprints of the loop use', () => {
  const o = m.placement.worldOrigin, foreign = new Set(FOREIGN.flatMap(([, tiles]) => tiles.map(([x, y]) => x + ',' + y)));
  assert.ok(foreign.size > 100);
  assert.ok(foreign.has('179,55') && foreign.has('180,61') && foreign.has('185,55') && foreign.has('185,57') && foreign.has('188,59') && foreign.has('173,68'));
  const bad = [];
  for (const e of es) { const [tw, th] = e.name === 'biochamber' ? [3, 3] : e.name === 'substation' ? [2, 2] : [1, 1]; for (let u = 0; u < tw; u++) for (let v = 0; v < th; v++) { const x = Math.round(e.position.x - tw / 2) + u + o.x, y = Math.round(e.position.y - th / 2) + v + o.y; if (foreign.has(x + ',' + y)) bad.push([e.entity_number, x, y]); } }
  assert.deepEqual(bad, []);
  for (const e of es.filter(x => /chest$/.test(x.name))) assert.ok(e.position.y + o.y <= 92.5 && e.position.x + o.x >= 148 && e.position.x + o.x <= 198, 'inside the roboport logistic area');
});

test('rev6 nutrients: string, manifest and pinned data identify the same exact blueprint; the generator reproduces it', async () => {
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

test('rev6 nutrients: the native report, if present, is for exactly this string and passed every scenario', t => {
  if (!report) return t.skip('static only: no native report');
  assert.equal(report.blueprintSha256, m.candidateSha256);
  assert.equal(report.passed, true);
  assert.equal(status.candidateSha256, m.candidateSha256);
  assert.equal(status.status, 'passed');
  const want = scenarios(m);
  assert.deepEqual(Object.keys(report.runs).sort(), Object.keys(want).sort());
  assert.equal(report.scenarioSha256, sha(JSON.stringify(Object.fromEntries(Object.keys(want).map(k => [k, want[k]])))));
  for (const [mode, run] of Object.entries(report.runs)) { assert.equal(run.passed, true, mode); assert.ok(run.checks.every(c => c.passed)); assert.equal(run.handFedNutrients, HAND.NC + HAND.SR + HAND.BF1); }
  assert.equal(FLOOR_SHARE, 0.99);
  assert.equal(STOCK_SHARE, 0.5);
  const s = report.measured.steady;
  assert.ok(s.nutrientsMadePerMinute >= 1005 && s.nutrientsMadePerMinute <= 1111, 'nutrients made within 5% of 1,058 (the brief: 1,060 +-5%)');
  assert.ok(s.takenPerMinute >= 990 * FLOOR_SHARE);
  assert.ok(s.lowestRequester.share >= STOCK_SHARE, 'every requester above half its request over 30 minutes');
  assert.equal(s.spoiledAtConsumers, 0);
  assert.ok(report.measured.blackStart.selfFeedingMinute <= SELF_FEEDING_MINUTES);
  const sp = report.measured.spoilage;
  assert.ok(sp.design.srTakesPerMinute >= 20 && sp.design.srTakesPerMinute <= 30 && sp.design.srMakesPerMinute >= 3.5 && sp.design.srMakesPerMinute <= 5.3 && sp.design.sourceAtEnd <= 40);
  assert.ok(sp.maximum.srTakesPerMinute >= 330 && sp.maximum.srMakesPerMinute >= 56 && sp.maximum.srMakesPerMinute <= 63.3 && sp.maximum.srFuelEmptySeconds === 0);
  assert.ok(sp.drainedSourceAtEnd <= 3);
  const c = report.measured.capped;
  assert.ok(c.maxHeld.PN1 <= CAPS.PN1 + 12 && c.maxHeld.PN2 <= CAPS.PN2 + 12 && c.takenWhileStopped === 0 && c.ncStatusAtEnd !== 'working' && c.recoverySeconds <= 240);
  const l = report.measured.limit;
  assert.ok(l.insertersAlonePerMinute >= SINK_FLOOR, 'the two bulk inserters carry 18 a second');
  assert.ok(l.robotsDeliveredPerMinute >= 990.8 && l.robotsTripsPerMinute >= 330, 'the robots carry the loop with one charging stand-in');
  assert.ok(report.measured.findings.insertersFirstStack.spoiledInConsumerChestsPerMinute > 50, 'the stale-stack finding is recorded');
  assert.deepEqual(m.measured, report.measured);
  assert.equal(JSON.stringify(summarize(report, m)), JSON.stringify(report.measured));
});

test('rev6 nutrients: no other blueprint folder is touched', async t => {
  const { execFileSync } = await import('node:child_process');
  let out;
  try { out = execFileSync('git', ['status', '--porcelain', '--', 'blueprint-sources/vulcanus-supplies', 'scripts/vulcanus-supplies', 'scripts/vulcanus-foundry-builds.mjs', 'site/vulcanus-foundry-builds', 'package.json', 'package-lock.json', 'blueprint-sources/gleba-supplies', 'scripts/gleba-supplies', 'blueprint-sources/agri-supplies/05-nutrients', 'scripts/agri-supplies/05-nutrients'], { encoding: 'utf8' }); } catch { return t.skip('no git'); }
  assert.equal(out.trim(), '');
});
