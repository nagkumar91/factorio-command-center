// Native qualification of the agricultural-loop yumako processing blueprint (brief 2; Factorio 2.1.25, Space Age), headless, in a private profile. Never touches
// the player's game data, saves or mod profile. One game process at a time.
//   node scripts/agri-supplies/rev6/02-yumako-processing/native.mjs                      the full protocol: every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/rev6/02-yumako-processing/native.mjs --explore [--modes throttled,overfed]   exploration: writes only to the run folder
// Run folder: $AGRI6_02_RUN_ROOT or .cache/agri-6-02-yumako-processing/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { HERE, PROJECT, published, prototypes, readJson, json, sha, decode, filters } from './lib.mjs';
import { auditBlueprint } from './audit.mjs';
import { scenarios } from './scenario.mjs';
import { ROBOT_TECHNOLOGIES } from './design.mjs';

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
const root = process.env.AGRI6_02_RUN_ROOT ? path.resolve(process.env.AGRI6_02_RUN_ROOT) : path.join(PROJECT, '.cache', 'agri-6-02-yumako-processing');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const PROTOCOL = Object.freeze({ seed: 21026, externalPowerWatts: 10000000, surface: 'gleba (game.planets.gleba.create_surface, ground set to midland-turquoise-bark, all natural entities removed)', research: 'manifest.technologyClosure plus worker-robots-speed-1..4 and worker-robots-storage-1..2 (8.25 tiles a second, payload 3); inserter capacity bonus zero; 30 logistic robots in the roboport at (173, 68)',
  modules: 'the four productivity module 2 the string requests are inserted into each biochamber by script, the item-request proxies removed; 10 nutrients hand-inserted into each biochamber before the first fruit (the brief\'s bootstrap)',
  feed: 'fruit: items put in the two stand-in chests behind the tower inserters (a credit of perMinute/3600 per tick, never more than 8 ahead per chest; generous: kept at 40); nutrients: a stand-in provider chest kept at 300; seeds: RQ-S starts with its 30', draw: 'brief 4 stand-ins: RQ-M1 and RQ-M2 emptied at 164 and 74 a minute, first stack first (or held); RQ-S at 1.37 seeds a minute; everything else moves by the real robots' });

// At most one game of ours at a time, and never more than 4 headless games on the machine in total (the cap across the eight parallel builders): wait,
// recount after a random pause (two builders may see the same free place) and only then launch.
const HEADLESS_CAP = 4;
function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && l.includes('--config')).length; } catch { return 0; } }
async function slot() { for (;;) { while (headless() >= HEADLESS_CAP) await new Promise(r => setTimeout(r, 3000 + Math.random() * 4000)); await new Promise(r => setTimeout(r, 1500 + Math.random() * 3500)); if (headless() < HEADLESS_CAP) return; } }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|AGRI6_02/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'agri6-02-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const entities = bp.blueprint.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, text: e.text, ...(e.filters ? { filters: e.filters.map(f => f.name) } : {}) }));
  const z = manifest.sizing, modEffect = p.modules[manifest.machines[0].modules.name];
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, entities,
    manifest: { id: manifest.id, mashLifeSeconds: z.mashLifeSeconds, anchor: manifest.anchor, machines: manifest.machines.map(m => ({ entity: m.entity, recipe: m.recipe, role: m.role })), routes: manifest.routes.map(r => ({ inserter: r.inserter, label: r.label, sourceEntity: r.sourceEntity, destEntity: r.destEntity })),
      ports: Object.fromEntries([...manifest.inputPorts, ...manifest.outputPorts].map(x => [x.id, { entity: x.entity, kind: x.kind, item: x.item, ...(x.request ? { request: x.request } : {}), ...(x.cap ? { cap: x.cap } : {}) }])),
      caps: manifest.routes.filter(r => r.cap).map(r => ({ inserter: r.inserter, crate: r.destEntity, cap: r.cap })),
      requesters: manifest.inputPorts.filter(x => x.kind === 'requester').map(x => ({ id: x.id, entity: x.entity, item: x.item, request: x.request })),
      robots: { technologies: ROBOT_TECHNOLOGIES, speedBonus: z.robots.speedBonus, storageBonus: z.robots.storageBonus },
      neighbours: manifest.neighbours, power: { entry: manifest.power.entry, externalWorld: { x: manifest.anchor.x + manifest.power.externalPole.x, y: manifest.anchor.y + manifest.power.externalPole.y } }, footprint: manifest.footprint },
    technologyClosure: manifest.technologyClosure,
    recipePrototypes: { 'yumako-processing': { ingredients: p.recipes['yumako-processing'].ingredients, results: p.recipes['yumako-processing'].results.map(v => ({ ...v, probability: v.independent_probability ?? v.probability })), energy: p.recipes['yumako-processing'].energy_required } },
    machineSpeed: z.speed, productivity: z.productivity, consumption: manifest.machines[0].modules.count * modEffect.effect.consumption, module: manifest.machines[0].modules,
    protocol: PROTOCOL, scenario,
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'agri6-02-validation', version: '1.0.0', title: 'Isolated yumako processing validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'agri6-02-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  const output = await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/agri-6-02-yumako-processing/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, phases: report.phases.map(ph => `${ph.name}: mash ${Math.round(ph.perMinute.mashDelivered * 10) / 10}, made ${Math.round(ph.perMinute['made:yumako-mash'] * 10) / 10}, seeds ${Math.round(ph.perMinute['made:yumako-seed'] * 100) / 100}, fruit ${Math.round(ph.perMinute.fruitTaken * 10) / 10}, crafts ${ph.machines.map(m => m.role + ' ' + Math.round(m.craftsPerMinuteMeasured * 10) / 10).join(' / ')}`) }));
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
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/rev6/02-yumako-processing/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore && passed) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined, manifest);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: 'passed', nativeProductionValidated: true, report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, Gleba surface and save for every scenario. Only the declared ports, the stand-ins of the neighbouring briefs and external power are touched.', scenarios: modes }));
} else if (!explore) {
  // only a passing report is kept for the exact string: a failed run leaves nothing beside the blueprint
  await fs.rm(path.join(source, 'native-report.json'), { force: true }); await fs.rm(path.join(source, 'native-status.json'), { force: true });
}
console.log(JSON.stringify({ passed, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => Object.keys(f).length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
