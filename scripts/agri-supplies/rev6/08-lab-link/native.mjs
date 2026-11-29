// Native qualification of the agricultural lab link (Factorio 2.1.25, Space Age), headless, in a private profile. Never touches the player's
// game data, saves or mod profile. One game process of ours at a time; the machine-wide cap is 4 headless games in total.
//   node scripts/agri-supplies/rev6/08-lab-link/native.mjs                      every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/rev6/08-lab-link/native.mjs --explore [--modes steady,five\ bots]   exploration: writes only to the run folder
// Run folder: $AGRI_RUN_ROOT or .cache/agri-lab-link6/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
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
const root = process.env.AGRI_RUN_ROOT ? path.resolve(process.env.AGRI_RUN_ROOT) : path.join(PROJECT, '.cache', 'agri-lab-link6');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const PROTOCOL = Object.freeze({ seed: 21030, delta: { x: -106, y: -85 }, roboportPowerWatts: 5000000,
  surface: 'a flat concrete surface (game.create_surface, 320 x 320, all natural entities removed); the real roboports of the save near the line at their real positions shifted by a whole-tile delta, each with a substation and an electric energy interface (5 MW); the existing requester chest and three passive provider chests PK_A, PK_B, PK_C at the pack line\'s positions (shifted by the same delta); no other chest, lab or robot',
  research: 'exactly manifest.technologyClosure (robots, logistic network, worker-robots-speed-1..4, worker-robots-storage-1..2), nothing else',
  robots: 'the scenario\'s number of logistic robots in the roboport at (173,68), the block end; no other robot exists',
  feed: 'packs inserted into the three provider chests, an equal third each, at the scenario\'s per-minute figure (a credit per tick)', sink: 'packs removed from the three requester chests every four ticks at the scenario\'s per-minute figure shared in proportion to their requests (E 50%, N 25%, W 25%) (all: everything there is; none: nothing); delivered means taken by the sink' });

function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && l.includes('--config')).length; } catch { return 0; } }
async function slot() { while (headless() >= 4) await new Promise(r => setTimeout(r, 5000)); }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|AGRI/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'agri-lab-link6-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const chests = manifest.outputPorts.map(o => ({ chest: o.chest, world: o.world, amount: o.request }));
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, manifest: { chests, requestTotal: manifest.sizing.requestTotal, anchor: manifest.anchor, providers: manifest.providers, roboports: manifest.roboports, sizing: { speedBonus: manifest.sizing.speedBonus, storageBonus: manifest.sizing.storageBonus, batteryJ: manifest.sizing.batteryJ } },
    technologyClosure: manifest.technologyClosure, protocol: PROTOCOL, scenario,
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'agri-lab-link6-validation', version: '1.0.0', title: 'Isolated lab link validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'agri-lab-link6-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/agri-lab-link6/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, phases: report.phases.map(ph => `${ph.name}: delivered ${Math.round(ph.deliveredPerMinute.measured * 10) / 10}/min, provider drift ${ph.providerDrift}, min energy ${ph.battery.minEnergyJ}`) }));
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
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/rev6/08-lab-link/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined, manifest);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: passed ? 'passed' : 'failed', nativeProductionValidated: passed, report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, surface and save for every scenario. No real save is read or written.', scenarios: modes }));
}
console.log(JSON.stringify({ passed, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => Object.keys(f).length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
