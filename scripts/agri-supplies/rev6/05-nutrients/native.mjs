// Native qualification of the revision-6 nutrients blueprint of the agricultural loop (brief 5) (Factorio 2.1.25, Space Age), headless, in a private profile. Never touches
// the player's game data, saves or mod profile. One game process of ours at a time; the machine-wide cap is 4 headless games in total.
//   node scripts/agri-supplies/rev6/05-nutrients/native.mjs                      the full protocol: every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/rev6/05-nutrients/native.mjs --explore [--modes steady,limit]   exploration: writes only to the run folder
// Run folder: $AGRI_RUN_ROOT or .cache/agri6-nutrients/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { HERE, PROJECT, published, prototypes, readJson, json, sha, decode } from './lib.mjs';
import { auditBlueprint } from './audit.mjs';
import { scenarios, HAND } from './scenario.mjs';
import { CAPS } from './design.mjs';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const explore = args.includes('--explore');
const source = published();
const APP = process.env.FACTORIO_APP || path.join(os.homedir(), 'Library/Application Support/Steam/steamapps/common/Factorio/factorio.app');
const GAME_DATA = path.join(APP, 'Contents/data'), BINARY = path.join(APP, 'Contents/MacOS/factorio');
const [manifest, p] = await Promise.all([readJson(path.join(source, 'manifest.json')), prototypes()]);
const code = (await fs.readFile(path.join(source, 'blueprint.txt'), 'utf8')).trim(), bp = decode(code);
assert.equal(sha(code), manifest.candidateSha256, 'manifest does not describe this blueprint string');
assert.equal(sha(await fs.readFile(path.join(HERE, 'prototypes.json'))), manifest.prototypeSha256, 'prototype snapshot mismatch');
const audit = auditBlueprint(bp, manifest, p);
assert.equal(audit.passed, true, 'Static audit is a prerequisite: ' + JSON.stringify(audit.errors));
const all = scenarios(manifest);
const modes = option('--modes') ? option('--modes').split(',') : Object.keys(all);
for (const m of modes) assert(all[m], 'unknown scenario ' + m);
await fs.access(BINARY, fs.constants.X_OK);
const versions = {};
for (const name of Object.keys(p.activeMods)) { versions[name] = JSON.parse(await fs.readFile(path.join(GAME_DATA, name, 'info.json'), 'utf8')).version; assert.equal(versions[name], manifest.requiredGameVersion, `Wrong installed ${name} version`); }
for (const [file, expected] of Object.entries(p.provenance.sourceHashes)) assert.equal(sha(await fs.readFile(path.join(GAME_DATA, file))), expected, `Installed game source differs from the prototype snapshot: ${file}`);

const control = await fs.readFile(path.join(HERE, 'control.lua'), 'utf8');
const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const root = process.env.AGRI_RUN_ROOT ? path.resolve(process.env.AGRI_RUN_ROOT) : path.join(PROJECT, '.cache', 'agri6-nutrients');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const PROTOCOL = Object.freeze({ seed: 21060, externalPowerWatts: 10000000, roboportPowerWatts: 60000000,
  surface: 'gleba (game.planets.gleba.create_surface, ground set to midland-turquoise-bark, all natural entities removed)',
  research: 'exactly manifest.technologyClosure (the recipes and entities of the blueprint, bulk inserter capacity research, worker-robots-speed-1..4, worker-robots-storage-1..2), nothing else',
  stockedIn: 'bioflux comes from the stand-in BF1 (a biochamber with 4 productivity-module-2 on the bioflux recipe, mash and jelly topped up every half second) through brief 4\'s two bulk inserters into NC; BF1 takes its fuel from a requester chest RQ-N4 (request 93) through a fast inserter',
  hand: 'start stock only: 10 nutrients in the fuel slot of NC, SR and BF1, never again',
  consumers: 'requester chests with their requests (RQ-N1 49, RQ-N2 49, RQ-N3 39, RQ-N5 42, six egg chambers 268 and three pack chambers 66 in the yard rows y78-92): a credit of perMinute*4/3600 every four ticks (capped at 8, the excess counted as missed) is taken out of the chest; spoilage that ages in a chest is removed and counted',
  robots: 'the real roboport at (173,68) with its own substation and energy interface, 200 logistic robots inside it, research storage 2 and speed 4; no other roboport or robot',
  spoilage: 'spoilage inserted into a provider chest at (173,58) at the phase\'s per-minute figure (a credit per tick)' });

// At most one game of ours at a time, and never more than 4 headless games on the machine in total (eight builders share the machine): wait for a free slot before every launch.
function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && l.includes('--config')).length; } catch { return 0; } }
async function slot() { while (headless() >= 4) await new Promise(r => setTimeout(r, 5000)); }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|AGRI6/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'agri6-nutrients-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const entities = bp.blueprint.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, text: e.text, ...(e.items ? { items: true } : {}), ...(e.control_behavior ? { control_behavior: e.control_behavior } : {}), ...(e.request_filters ? { request_filters: e.request_filters } : {}) }));
  const z = manifest.sizing, r = manifest.operatingResearch, f = manifest.testFixtures;
  const recipePrototypes = Object.fromEntries(['nutrients-from-bioflux', 'nutrients-from-spoilage', 'bioflux'].map(n => [n, { ingredients: p.recipes[n].ingredients, results: p.recipes[n].results.map(v => ({ ...v, probability: v.independent_probability ?? v.probability })), energy: p.recipes[n].energy_required }]));
  const portOf = id => [...manifest.inputPorts, ...manifest.outputPorts].find(x => x.id === id);
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, entities,
    manifest: { id: manifest.id, placement: manifest.placement, machines: manifest.machines.map(m => ({ entity: m.entity, recipe: m.recipe, role: m.role })), routes: manifest.routes.map(x => ({ inserter: x.inserter, label: x.label, source: x.source, dest: x.dest })), wires: manifest.wires,
      chests: [...['PN1', 'PN2', 'PN3'].map(id => ({ id, entity: portOf(id).entity, name: 'passive-provider-chest' }))],
      realRequesters: [['RQ-N6', 'nutrients-from-bioflux'], ['RQ-N7', 'nutrients-from-spoilage']].map(([id, recipe]) => ({ id, entity: portOf(id).entity, request: portOf(id).request, holder: manifest.machines.find(m => m.recipe === recipe).entity })),
      power: { entry: manifest.power.entry, externalPole: manifest.power.externalPole }, footprint: manifest.footprint },
    ...(explore && process.env.AGRI6_BULK ? { bulkOverride: Number(process.env.AGRI6_BULK) } : {}), module: 'productivity-module-2', modules: 4, bulkBonus: r.bulkBonus, speedBonus: r.speedBonus, storageBonus: r.storageBonus, productivity: z.productivity, machineSpeed: z.speed,
    // products_finished counts every finished product incl. the productivity bonus, so a finish is worth the recipe's base amount and 1/1.74 of the ingredients
    ncPerFinished: p.recipes['nutrients-from-bioflux'].results[0].amount, ncBiofluxPerFinished: z.nc.biofluxPerCraft / (1 + z.productivity), srPerFinished: p.recipes['nutrients-from-spoilage'].results[0].amount, srSpoilagePerFinished: z.sr.spoilagePerCraft / (1 + z.productivity), caps: CAPS, hand: HAND,
    fixtures: { bf1: f.bf1, rqN4: f.rqN4, consumers: f.consumers, spoilageSource: f.spoilageSource, roboport: f.roboport, chargers: f.chargers, topUp: f.topUp },
    technologyClosure: manifest.technologyClosure, recipePrototypes, protocol: PROTOCOL, scenario,
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'agri6-nutrients-validation', version: '1.0.0', title: 'Isolated nutrients validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'agri6-nutrients-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/agri6-nutrients/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  const n1 = v => Math.round(v * 10) / 10;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, phases: report.phases.map(ph => `${ph.name}: taken ${n1(ph.drawnTotalPerMinute.measured)}/min; NC ${n1(ph.ncNutrientsPerMinute.window ?? ph.ncNutrientsPerMinute.phase)}; SR takes ${n1(ph.srSpoilageTakenPerMinute.window ?? ph.srSpoilageTakenPerMinute.phase)} makes ${n1(ph.srNutrientsPerMinute.window ?? ph.srNutrientsPerMinute.phase)}; sunk ${n1(ph.sunkPerMinute)}; maxPN ${JSON.stringify(ph.maxPN)}; bots in flight ${n1(ph.robots.inFlight.mean ?? 0)}; min stock ${n1(Math.min(...Object.values(ph.minStockShare).map(v => v.share).concat([9])))}`) }, null, 1));
  return report;
}

const started = Date.now();
const reports = {};
for (const m of modes) reports[m] = await runMode(m);
const passed = Object.values(reports).every(r => r.passed === true) && modes.length === Object.keys(all).length;
const first = Object.values(reports)[0];
const combined = {
  schema: 1, passed, exploration: explore || undefined, failures: Object.fromEntries(Object.entries(reports).map(([m, r]) => [m, r.failures])),
  blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, gameVersion: first.gameVersion, activeMods: first.activeMods, nativeControlSha256, runnerSha256,
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/rev6/05-nutrients/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined, manifest);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: passed ? 'passed' : 'failed', nativeProductionValidated: passed, report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, Gleba surface and save for every scenario. Only the declared stand-ins and external power are touched.', scenarios: modes }));
}
console.log(JSON.stringify({ passed, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => Object.keys(f).length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
