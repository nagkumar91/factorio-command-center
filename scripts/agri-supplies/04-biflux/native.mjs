// Native qualification of the biflux blueprint (Factorio 2.1.25, Space Age), headless, in a private profile. Never touches
// the player's game data, saves or mod profile. One game process of ours at a time, never more than 4 headless games on the machine in total.
//   node scripts/agri-supplies/04-biflux/native.mjs                      the full protocol: every scenario; writes native-report.json and native-status.json beside the blueprint
//   node scripts/agri-supplies/04-biflux/native.mjs --explore [--modes throttled,overfed]   exploration: writes only to the run folder
// Run folder: $AGRI_RUN_ROOT or .cache/agri-biflux/ (ignored by Git).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { HERE, PROJECT, published, prototypes, readJson, json, sha, decode, VEC, MODULE } from './lib.mjs';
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
// Stand-ins for the nutrient chamber (another blueprint), in blueprint tiles: the two tiles the bioflux inserters drop on and the tile the BF1 fuel inserter picks from.
const routeOf = label => manifest.routes.filter(r => r.label === label);
const centre = t => ({ x: t.x + 0.5, y: t.y + 0.5 });
const standIns = { sinks: routeOf('BF1 -> nutrient chamber (bioflux)').map(r => centre(r.dropTile)), fuel: centre(routeOf('nutrient chamber -> BF1 (fuel)')[0].pickupTile) };
// The belts that carry mash or jelly (everything the two mash entrances and the jelly entrance reach) and the spoilage chests.
const beltAt = new Map(bp.blueprint.entities.filter(e => e.name === 'fast-transport-belt').map(e => [Math.floor(e.position.x) + ',' + Math.floor(e.position.y), e]));
const feedBelts = [...new Set(['IN-1', 'IN-2', 'IN-3'].flatMap(id => { const out = []; let e = bp.blueprint.entities.find(x => x.entity_number === manifest.inputPorts.find(i => i.id === id).entity); while (e && !out.includes(e.entity_number)) { out.push(e.entity_number); const v = VEC[e.direction || 0]; e = beltAt.get((Math.floor(e.position.x) + v[0]) + ',' + (Math.floor(e.position.y) + v[1])); } return out; }))];
const spoilageChests = bp.blueprint.entities.filter(e => e.name === 'steel-chest').map(e => e.entity_number);
const all = scenarios(manifest);
const modes = option('--modes') ? option('--modes').split(',') : Object.keys(all);
for (const m of modes) assert(all[m], 'unknown scenario ' + m);
await fs.access(BINARY, fs.constants.X_OK);
const versions = {};
for (const name of Object.keys(p.activeMods)) { versions[name] = JSON.parse(await fs.readFile(path.join(GAME_DATA, name, 'info.json'), 'utf8')).version; assert.equal(versions[name], manifest.requiredGameVersion, `Wrong installed ${name} version`); }
for (const [file, expected] of Object.entries(p.provenance.sourceHashes)) assert.equal(sha(await fs.readFile(path.join(GAME_DATA, file))), expected, `Installed game source differs from the prototype snapshot: ${file}`);

const control = await fs.readFile(path.join(HERE, 'control.lua'), 'utf8');
const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const root = process.env.AGRI_RUN_ROOT ? path.resolve(process.env.AGRI_RUN_ROOT) : path.join(PROJECT, '.cache', 'agri-biflux');
const runDir = path.join(root, `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(new URL(import.meta.url))), nativeControlSha256 = sha(control);
const PROTOCOL = Object.freeze({ seed: 21025, externalPowerWatts: 10000000, surface: 'gleba (game.planets.gleba.create_surface, ground set to midland-turquoise-bark, all natural entities removed)', research: 'exactly manifest.technologyClosure, nothing else; inserter capacity bonus zero',
  feed: 'belts: items put on the entrance belt (generous: both lanes kept full; throttled: a credit of perMinute/3600 per tick, capped at 8, one item per credit on alternating lanes)', draw: 'belt exits: everything on the exit tile removed every four ticks (all), or not at all (blocked)' });

// At most one game of ours at a time, and never more than 4 headless games on the machine in total (all builders together); recount before every launch.
function headless() { try { return execFileSync('/bin/ps', ['-axo', 'pid=,command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && l.includes('--config')).length; } catch { return 0; } }
async function slot() { for (;;) { if (headless() < 4) { await new Promise(r => setTimeout(r, 1000 + Math.random() * 4000)); if (headless() < 4) return; } else await new Promise(r => setTimeout(r, 5000 + Math.random() * 5000)); } }
async function game(work, mods, gameArgs, label) {
  await slot();
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(BINARY, ['--config', path.join(work, 'config.ini'), '--mod-directory', mods, ...gameArgs], { cwd: work });
    child.stdout.on('data', b => output += b); child.stderr.on('data', b => output += b);
    child.on('error', reject);
    child.on('close', async exitCode => { await fs.writeFile(path.join(work, label + '.log'), output); if (exitCode !== 0) reject(new Error(`${label} failed (exit ${exitCode}); see ${path.join(work, label + '.log')}\n${output.split('\n').filter(l => /rror|AGRI_BIFLUX|attempt|\.lua/.test(l)).slice(-12).join('\n')}`)); else resolve(output); });
  });
}

async function runMode(mode) {
  const scenario = all[mode], work = path.join(runDir, mode.replaceAll(' ', '-')), mods = path.join(work, 'mods'), mod = path.join(mods, 'agri-biflux-validation');
  await fs.mkdir(mod, { recursive: true });
  await fs.writeFile(path.join(work, 'config.ini'), `[path]\nread-data=${GAME_DATA}\nwrite-data=${work}\n[other]\ncheck-updates=false\nautosave-interval=0\nupdate-runner-threads-count=1\n`);
  const entities = bp.blueprint.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, text: e.text, ...(e.filters ? { filters: e.filters.map(f => f.name) } : {}) }));
  const configuration = {
    schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256: manifest.prototypeSha256, nativeControlSha256, runnerSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
    blueprint: code, entities,
    manifest: { id: manifest.id, machines: manifest.machines.map(m => ({ entity: m.entity, recipe: m.recipe, role: m.role })), routes: manifest.routes,
      inputs: manifest.inputPorts.map(x => ({ id: x.id, item: x.item, kind: x.kind, entity: x.entity })), outputs: manifest.outputPorts.map(x => ({ id: x.id, item: x.item, kind: x.kind, entity: x.entity })),
      power: { entry: manifest.power.entry, externalPole: manifest.power.externalPole }, footprint: manifest.footprint },
    technologyClosure: manifest.technologyClosure,
    recipePrototypes: { bioflux: { ingredients: p.recipes.bioflux.ingredients, results: p.recipes.bioflux.results.map(v => ({ ...v, probability: v.independent_probability ?? v.probability })), energy: p.recipes.bioflux.energy_required } },
    module: MODULE, moduleInventory: 4, expect: { speed: manifest.sizing.speed, productivity: manifest.sizing.productivity },
    standIns, feedBelts, spoilageChests, lifeSeconds: manifest.sizing.life,
    protocol: PROTOCOL, scenario,
  };
  configuration.configurationSha256 = sha(JSON.stringify(configuration));
  await fs.writeFile(path.join(mod, 'fixture.lua'), `return helpers.json_to_table([====[${JSON.stringify(configuration)}]====])\n`);
  await fs.writeFile(path.join(mod, 'control.lua'), control);
  await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'agri-biflux-validation', version: '1.0.0', title: 'Isolated biflux validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
  await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'agri-biflux-validation'].map(name => ({ name, enabled: true })) }));
  await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
  const save = path.join(work, 'isolated.zip'), t0 = Date.now();
  await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create');
  const ticks = scenario.phases.reduce((n, ph) => n + ph.ticks, 0);
  const output = await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 1), '--benchmark-runs', '1'], 'benchmark');
  await fs.rm(save, { force: true });
  const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/agri-biflux/native-report.json'), 'utf8'));
  for (const k of ['blueprintSha256', 'configurationSha256', 'prototypeSha256', 'gameVersion']) assert.equal(report[k], configuration[k], 'report ' + k);
  assert.equal(report.actualTicks, ticks);
  report.wallSeconds = (Date.now() - t0) / 1000;
  console.error(JSON.stringify({ scenario: mode, passed: report.passed, failures: report.failures, wallSeconds: report.wallSeconds, phases: report.phases.map(ph => `${ph.name}: out ${Object.entries(ph.drawnPerMinute).map(([k, v]) => k + ' ' + Math.round(v.measured * 100) / 100).join(' / ')}, in ${Object.entries(ph.fedPerMinute).map(([k, v]) => k + ' ' + Math.round(v.measured * 100) / 100).join(' / ')}`) }));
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
  scenarioSha256: sha(JSON.stringify(Object.fromEntries(modes.map(m => [m, all[m]])))), nativeCommand: 'node scripts/agri-supplies/04-biflux/native.mjs ' + args.join(' '), protocol: PROTOCOL, technologyClosure: manifest.technologyClosure,
  footprint: manifest.footprint, wallSecondsTotal: Math.round((Date.now() - started) / 100) / 10, runs: reports,
};
await fs.mkdir(runDir, { recursive: true });
await fs.writeFile(path.join(runDir, 'native-report.json'), json(combined));
if (!explore) {
  const { summarize } = await import('./summary.mjs');
  combined.measured = summarize(combined, manifest);
  await fs.writeFile(path.join(source, 'native-report.json'), json(combined));
  await fs.writeFile(path.join(source, 'native-status.json'), json({ candidateSha256: combined.blueprintSha256, gameVersion: combined.gameVersion, status: passed ? 'passed' : 'failed', nativeProductionValidated: passed, report: 'native-report.json', safety: 'Fresh private write-data, config, mod directory, force, Gleba surface and save for every scenario. Only the declared entrances, the declared exits and external power are touched.', scenarios: modes }));
}
console.log(JSON.stringify({ passed, exploration: explore, blueprintSha256: combined.blueprintSha256, failures: Object.fromEntries(Object.entries(combined.failures).filter(([, f]) => Object.keys(f).length)), wallSeconds: (Date.now() - started) / 1000, run: runDir }, null, 2));
if (!passed) process.exitCode = 1;
