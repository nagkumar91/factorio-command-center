// Native qualification of the revision-6 agricultural pack line blueprint (Factorio 2.1.25, Space Age), headless, in a private profile. Never touches
// the player's game data, saves or mod profile. One game process at a time.
//   node scripts/agri-supplies/rev6/07-pack-line/native.mjs                      the full protocol: every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/rev6/07-pack-line/native.mjs --explore [--modes throttled,overfed]   exploration: writes only to the run folder
// Run folder: $AGRI_RUN_ROOT or .cache/agri6-07-pack-line/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { HERE, PROJECT, published, prototypes, readJson, json, sha, decode } from './lib.mjs';
import { EGG_CHAMBERS, CHAMBER, ORIGIN, PB } from './design.mjs';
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
const root = process.env.AGRI_RUN_ROOT ? path.resolve(process.env.AGRI_RUN_ROOT) : path.join(PROJECT, '.cache', 'agri6-07-pack-line');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const PROTOCOL = Object.freeze({ seed: 21026, externalPowerWatts: 50000000, robots: 100, robotSpeedModifier: 1.75, robotStorageBonus: 2,
  surface: 'gleba (game.planets.gleba.create_surface, ground set to midland-turquoise-bark, all natural entities removed); the pack recipe needs the pressure the save gets from EverythingOnNauvis, chests, inserters, robots and lamps do not depend on the surface', research: 'exactly manifest.technologyClosure, nothing else; inserter capacity bonus zero; worker robot storage bonus 2 (payload 3) and speed modifier 1.75 (0.05 x 2.75 x 60 = 8.25 tiles a second) set on the force',
  robotsDoc: 'real logistic robots of the game: 100 in the roboport (173,68), which stands where the existing roboport stands; roboport and blueprint have separate outside power sources',
  feed: 'bioflux: put into the provider chest PB (180.5,61.5) at the phase rate (credit of perMinute/3600 per tick, capped at 8; generous keeps 400 in it)', draw: 'labs: a requester chest at (150.5,70.5) asks for 120 packs; the harness removes packs from it every four ticks at the phase rate (all, a per-minute figure) or does not ask at all (off); a phase may set every provider chest to a given number of packs',
  fixtures: 'three stand-in pack chambers (biochamber, recipe agricultural-science-pack, four productivity-module-2: speed 1.2, productivity 1.74x) at the egg cell positions, kept stocked with nutrients (fuel) and with pentapod eggs (put straight into the chamber) only while able to craft; six idle egg chambers as obstacles; no egg is ever placed in a chest or robot, and every second every chest, hand and robot cargo is scanned for it' });

// At most one game of ours at a time, and never more than 4 headless games on the machine in total (counted again before every launch).
function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && l.includes('--config')).length; } catch { return 0; } }
async function slot() { for (;;) { if (headless() < 4) { await new Promise(r => setTimeout(r, 500 + Math.random() * 2500)); if (headless() < 4) return; } else await new Promise(r => setTimeout(r, 3000 + Math.random() * 3000)); } }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|PACK_LINE/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'pack-line-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const entities = bp.blueprint.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, type: e.type, text: e.text, ...(e.filters ? { filters: e.filters.map(f => f.name) } : {}) }));
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, entities,
    manifest: { id: manifest.id, routes: manifest.routes, standIns: manifest.standIns, alarm: manifest.alarm, power: { entry: manifest.power.entry, externalPole: manifest.power.externalPole }, footprint: manifest.footprint },
    technologyClosure: manifest.technologyClosure,
    recipePrototype: { ingredients: p.recipes['agricultural-science-pack'].ingredients, results: p.recipes['agricultural-science-pack'].results, energy: p.recipes['agricultural-science-pack'].energy_required },
    eggsPerMinute: manifest.sizing.perMinute.perChamberBioflux, request: manifest.sizing.request.bioflux, requestCeiling: manifest.sizing.request.ceiling, sinkRequest: 120, robotTilesPerSecond: 0.05 * (1 + PROTOCOL.robotSpeedModifier) * 60,
    origin: ORIGIN, fixtures: { roboport: { x: 173, y: 68 }, pb: { x: PB.x, y: PB.y }, sink: { x: 150.5, y: 70.5 } },
    chamber: { module: CHAMBER.module, modules: CHAMBER.modules, speed: manifest.sizing.speed, productivity: manifest.sizing.productivity },
    obstacles: EGG_CHAMBERS.map(([x, y]) => ({ x: x - ORIGIN.x, y: y - ORIGIN.y })),
    protocol: PROTOCOL, scenario,
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'pack-line-validation', version: '1.0.0', title: 'Isolated pack line validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'pack-line-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  const output = await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/pack-line/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, phases: report.phases.map(ph => `${ph.name}: packs made ${Math.round(ph.packsMadePerMinute * 10) / 10}/min, consumed ${Math.round(ph.consumedPerMinute * 10) / 10}, labs ${Math.round(ph.labsPerMinute.measured * 10) / 10}, robots busy max ${ph.robots.busyMax}`) }));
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
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/rev6/07-pack-line/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: passed ? 'passed' : 'failed', nativeProductionValidated: passed, report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, Gleba surface and save for every scenario. Only the declared entrances, the declared exits and external power are touched.', scenarios: modes }));
}
console.log(JSON.stringify({ passed, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => Object.keys(f).length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
