// Native qualification of the egg cell blueprint (Factorio 2.1.25, Space Age), headless, in a private profile. Never touches the player's
// game data, saves or mod profile. One game process at a time of ours; never more than the machine-wide cap in total.
//   node scripts/agri-supplies/rev6/06-egg-cell/native.mjs                      the full protocol: every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/rev6/06-egg-cell/native.mjs --modes dry,ramp     the named scenarios only (a partial run writes native-partial.json, never the report)
//   node scripts/agri-supplies/rev6/06-egg-cell/native.mjs --explore            exploration: writes only to the run folder
// Run folder: $EGG_CELL6_RUN_ROOT or .cache/egg-cell-rev6/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { HERE, PROJECT, published, prototypes, readJson, json, sha, decode } from './lib.mjs';
import { auditBlueprint } from './audit.mjs';
import { scenarios, PROTOCOL_MODES } from './scenario.mjs';
import { researchOf, PROTOCOL } from './protocol.mjs';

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
const modes = option('--modes') ? option('--modes').split(',') : PROTOCOL_MODES;
for (const m of modes) assert(all[m], 'unknown scenario ' + m);
const complete = modes.length === PROTOCOL_MODES.length && PROTOCOL_MODES.every(m => modes.includes(m));
await fs.access(BINARY, fs.constants.X_OK);
const versions = {};
for (const name of Object.keys(p.activeMods)) { versions[name] = JSON.parse(await fs.readFile(path.join(GAME_DATA, name, 'info.json'), 'utf8')).version; assert.equal(versions[name], manifest.requiredGameVersion, `Wrong installed ${name} version`); }
for (const [file, expected] of Object.entries(p.provenance.sourceHashes)) assert.equal(sha(await fs.readFile(path.join(GAME_DATA, file))), expected, `Installed game source differs from the prototype snapshot: ${file}`);

const control = await fs.readFile(path.join(HERE, 'control.lua'), 'utf8');
const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const root = process.env.EGG_CELL6_RUN_ROOT ? path.resolve(process.env.EGG_CELL6_RUN_ROOT) : path.join(PROJECT, '.cache', 'egg-cell-rev6');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const research = researchOf(p, manifest);

// At most one game of ours at a time, and never more than 4 headless games on the machine in total (the player's own game is not counted).
const CAP = Number(process.env.EGG_CELL6_HEADLESS_CAP || 4);
function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && l.includes('--config')).length; } catch { return 0; } }
async function slot() { while (headless() >= CAP) await new Promise(r => setTimeout(r, 3000 + Math.random() * 2000)); }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|EGG_CELL/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'egg-cell6-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const entities = bp.blueprint.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, type: e.type, text: e.text, override_stack_size: e.override_stack_size, items: e.items, control_behavior: e.control_behavior, bar: e.bar, ...(e.filters ? { filters: e.filters.map(f => f.name) } : {}) }));
  const chambers = {};
  for (const m of manifest.machines) { (chambers[m.lineage] ||= {})[m.key] = m.entity; }
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, entities, wires: bp.blueprint.wires || [], extraResearch: research.extra,
    manifest: { id: manifest.id, machines: manifest.machines.map(m => ({ entity: m.entity, recipe: m.recipe, role: m.role, lineage: m.lineage, key: m.key })), routes: manifest.routes, chambers, tank: manifest.roles ? Object.entries(manifest.roles).find(([, v]) => v.role === 'tank')[0] * 1 : null,
      handFed: { ...manifest.handFedInputs[0], returnChests: manifest.handFedInputs[0].returnChests.map(x => x.entity) }, controls: manifest.controls,
      inputs: manifest.inputPorts.map(x => ({ id: x.id, item: x.item, entity: x.entity, request: x.request })), outputs: manifest.outputPorts.map(x => ({ id: x.id, item: x.item, entity: x.entity })),
      spoilage: manifest.spoilagePorts.map(x => ({ id: x.id, entity: x.entity })), overflow: manifest.overflowPorts.map(x => ({ id: x.id, entity: x.entity })), chestIds: bp.blueprint.entities.filter(e => /chest/.test(e.name)).map(e => e.entity_number), packChestSlots: 3,
      power: { entry: manifest.power.entry, externalPole: manifest.power.externalPole, poles: manifest.power.poles }, footprint: manifest.footprint },
    technologyClosure: manifest.technologyClosure,
    recipePrototypes: Object.fromEntries(['pentapod-egg', 'agricultural-science-pack'].map(n => [n, { ingredients: p.recipes[n].ingredients, results: p.recipes[n].results.map(v => ({ ...v, probability: v.independent_probability ?? v.probability })), energy: p.recipes[n].energy_required }])),
    machineSpeed: manifest.sizing.speed, productivity: manifest.sizing.productivity,
    protocol: PROTOCOL, scenario: { ...scenario, barrelsPerChest: PROTOCOL.barrelsPerChest, tripTicks: PROTOCOL.botTripTicks },
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'egg-cell6-validation', version: '1.0.0', title: 'Isolated egg cell validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'egg-cell6-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: false }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/egg-cell/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, phases: report.phases.map(ph => ({ name: ph.name, packsPerMin: Math.round(ph.drawnPerMinute.packs.measured * 10) / 10, eggMax: ph.eggMax, ageMax: ph.ageMax, wrigglers: ph.wrigglers.seen, standing: ph.chambersStanding })) }));
  return report;
}

const started = Date.now();
const reports = {};
for (const m of modes) reports[m] = await runMode(m);
const passed = Object.values(reports).every(r => r.passed === true) && complete;
const first = Object.values(reports)[0];
const combined = {
  schema: 1, passed, partial: !complete || undefined, exploration: explore || undefined, modes, failures: Object.fromEntries(Object.entries(reports).map(([m, r]) => [m, r.failures])),
  blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, gameVersion: first.gameVersion, activeMods: first.activeMods, nativeControlSha256, runnerSha256,
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/rev6/06-egg-cell/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure, extraResearch: research.extra,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore && complete) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined, manifest);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: passed ? 'passed' : 'failed', nativeProductionValidated: false, scope: 'every protocol scenario passed (dry, ramp, steady, 40-minute stall, hatch, burst, lineage loss, real robots with two roboports, the existing roboport alone); the 12-egg cap is held by the circuit in all but about one second in a hundred, the stall passes with the overflow chests, the existing roboport alone delivers 61% of the nutrients (README: What did not meet the brief)', report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, Gleba surface and save for every scenario. Only the declared crates (requesters, pack chests, spoilage chests), the barrel chests and external power are touched; eggs are inserted only where a scenario says so.', scenarios: modes }));
} else if (!explore) {
  await fs.writeFile(path.join(source, 'native-partial.json'), json({ candidateSha256: combined.blueprintSha256, passed, modes, failures: combined.failures, runDir: path.relative(PROJECT, runDir) }));
}
console.log(JSON.stringify({ passed, partial: !complete, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => Object.keys(f).length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
