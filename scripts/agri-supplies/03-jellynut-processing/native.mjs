// Native qualification of the jellynut processing blueprint (Factorio 2.1.25, Space Age), headless, in a private profile. Never touches
// the player's game data, saves or mod profile. One game process of ours at a time; never more than 4 factorio processes on the machine.
//   node scripts/agri-supplies/03-jellynut-processing/native.mjs                      the full protocol: every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/03-jellynut-processing/native.mjs --explore [--modes throttled,ceiling]   exploration: writes only to the run folder
// Run folder: $AGRI03_RUN_ROOT or .cache/agri-03-jellynut-processing/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFile, execFileSync } from 'node:child_process';
import { HERE, PROJECT, published, prototypes, readJson, json, sha, decode } from './lib.mjs';
import { auditBlueprint } from './audit.mjs';
import { scenarios } from './scenario.mjs';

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
const root = process.env.AGRI03_RUN_ROOT ? path.resolve(process.env.AGRI03_RUN_ROOT) : path.join(PROJECT, '.cache', 'agri-03-jellynut-processing');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const PROTOCOL = Object.freeze({ seed: 21031, externalPowerWatts: 10000000, surface: 'gleba (game.planets.gleba.create_surface); ground: the 45 x 45 natural-jellynut-soil square (185,15)-(229,59) at its real world tiles, midland-turquoise-bark elsewhere, all natural entities removed',
  placement: 'the exact string imported with its top-left tile on world (180,53); one jellystem planted in every free plant cell of the tower reach; the existing roboport (173,68) with 4 logistic robots on its own outside substation',
  research: 'exactly manifest.technologyClosure, nothing else; inserter capacity bonus zero; the four productivity-module-2 inserted as the blueprint\'s item request asks',
  feed: 'nutrients: items put on the entrance belt N3 (generous: both lanes kept full); no other entrance', draw: 'jelly exit: items taken off J-OUT every four ticks (all, or a per-minute figure by credit, or none = blocked); fruit sink (ceiling only): every fruit taken off the fruit belt' });

// At most one game of ours at a time, and never more than 4 factorio processes on the machine in total (every builder counts).
function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && !l.includes('/bin/ps')).length; } catch { return 0; } }
async function slot() { while (headless() >= 4) await new Promise(r => setTimeout(r, 4000)); }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    if (process.platform === 'darwin' && child.pid) execFile('/usr/bin/taskpolicy', ['-B', '-p', String(child.pid)], () => {});
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|AGRI03/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

const sz = manifest.sizing;
async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'agri-03-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const entities = bp.blueprint.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, text: e.text, ...(e.filters ? { filters: e.filters.map(f => f.name) } : {}) }));
  const by = (name, n = 0) => bp.blueprint.entities.filter(e => e.name === name)[n].entity_number;
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, entities,
    manifest: { id: manifest.id, machines: manifest.machines.map(m => ({ entity: m.entity, recipe: m.recipe, role: m.role })), routes: manifest.routes,
      inputs: manifest.inputPorts.map(x => ({ id: x.id, item: x.item, entity: x.entity })), outputs: manifest.outputPorts.map(x => ({ id: x.id, item: x.item, entity: x.entity })),
      power: { entry: manifest.power.entry, externalPoleWorld: manifest.power.externalPoleWorld }, footprint: manifest.footprint, worldOrigin: manifest.worldOrigin,
      tower: by('agricultural-tower'), requester: by('requester-chest'), provider: by('passive-provider-chest'), fruitBelts: manifest.lines.fruit,
      jellyEntries: manifest.lines.jellyEntries,
      shift: { x: -190, y: -40 }, modules: { name: 'productivity-module-2', count: 4 }, seedRequest: 30, soil: { x0: 185, y0: 15, x1: 229, y1: 59 }, armFruitPerMinute: sz.armsPerMinute.fruitIn,
      expect: { speed: sz.speed, productivity: sz.productivity } },
    technologyClosure: manifest.technologyClosure,
    recipePrototypes: { 'jellynut-processing': { ingredients: p.recipes['jellynut-processing'].ingredients, results: p.recipes['jellynut-processing'].results.map(v => ({ ...v, probability: v.independent_probability ?? v.probability })), energy: p.recipes['jellynut-processing'].energy_required } },
    protocol: PROTOCOL, scenario,
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'agri-03-validation', version: '1.0.0', title: 'Isolated jellynut processing validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'agri-03-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/agri-03/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  const r2 = v => Math.round(v * 100) / 100;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, planted: report.treesPlanted, transit: report.transit, phases: report.phases.map(ph => `${ph.name}: jelly ${r2(ph.perMinute.jellyDrawn)}, fruit ${r2(ph.perMinute.fruitUsed)}+${r2(ph.perMinute.fruitSunk)}, nutrients ${r2(ph.perMinute.nutrientsUsed)}, seeds ${r2(ph.perMinute.seedsMade)}, trees ${ph.trees.min}-${ph.trees.max}`) }));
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
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/03-jellynut-processing/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined, manifest);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: passed ? 'passed' : 'failed', nativeProductionValidated: passed, report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, Gleba surface and save for every scenario. Only the declared entrance (nutrients on N3), the declared exit (J-OUT) and external power are touched; the existing roboport is a fixture.', scenarios: modes }));
}
console.log(JSON.stringify({ passed, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => f.length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
