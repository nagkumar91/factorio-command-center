// Native test of the Vulcanus turbo belt blueprint (Factorio 2.1.25, Space Age), headless, in a private profile under .cache/vulcanus-turbo/.
// Never touches the player's game data, saves or mod profile.
//   node scripts/vulcanus-turbo/native.mjs            the protocol; writes native-report.json beside the blueprint only when it passed
//   node scripts/vulcanus-turbo/native.mjs --explore [--quick] [--out <folder>]   never writes into the blueprint folder; --quick is a short run
// Game processes are counted by instances.mjs of the Vulcanus supply family (at most 4 while the player's own game runs).
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { sha, readJson, json, decode } from '../vulcanus-circuits/lib.mjs';
import { GAME_DATA, BINARY, profile, game } from '../vulcanus-supplies/instances.mjs';
import { HERE, PROJECT, OUT, pins } from './generate.mjs';
import { audit } from './package.mjs';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const explore = args.includes('--explore'), quick = args.includes('--quick');
const source = option('--source') ? path.resolve(option('--source')) : OUT;
const MIN = 3600;
export const PROTOCOL = Object.freeze(quick ? {
  seed: 21027, externalPowerWatts: 20000000, targetWarmupTicks: 25 * MIN, targetMeasureTicks: 15 * MIN, capacityTicks: 10 * MIN, fillTicks: 20 * MIN, holdTicks: 8 * MIN, recapTicks: 6 * MIN, recapCaps: [20, 4, 4], targetFloor: 0.9,
} : {
  seed: 21027, externalPowerWatts: 20000000, targetWarmupTicks: 25 * MIN, targetMeasureTicks: 30 * MIN, capacityTicks: 15 * MIN, fillTicks: 80 * MIN, holdTicks: 10 * MIN, recapTicks: 20 * MIN, recapCaps: [10, 5, 5], targetFloor: 0.95,
});
const [{ p, slots, prototypeSha256, fluidSlotsSha256 }, manifest] = [await pins(), await readJson(path.join(source, 'manifest.json'))];
const code = (await fs.readFile(path.join(source, 'blueprint.txt'), 'utf8')).trim();
assert.equal(sha(code), manifest.candidateSha256, 'manifest does not describe this blueprint string');
assert.equal(prototypeSha256, manifest.prototypeSha256); assert.equal(fluidSlotsSha256, manifest.fluidSlotsSha256);
const staticAudit = audit(code, manifest, p, slots);
assert.equal(staticAudit.passed, true, 'Static audit is a prerequisite: ' + JSON.stringify(staticAudit.errors));
const bp = decode(code).blueprint;
await fs.access(BINARY, fs.constants.X_OK);
const versions = {};
for (const name of Object.keys(p.activeMods)) {
  versions[name] = JSON.parse(await fs.readFile(path.join(GAME_DATA, name, 'info.json'), 'utf8')).version;
  assert.equal(versions[name], manifest.requiredGameVersion, `Wrong installed ${name} version`);
}
for (const [file, expected] of Object.entries(p.provenance.sourceHashes)) assert.equal(sha(await fs.readFile(path.join(GAME_DATA, file))), expected, `Installed game source differs from the prototype snapshot: ${file}`);
const control = await fs.readFile(path.join(HERE, 'control.lua'), 'utf8');
const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const root = path.join(PROJECT, '.cache', 'vulcanus-turbo', `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(fileURLToPath(import.meta.url))), nativeControlSha256 = sha(control);
const work = path.join(root, 'run'), mods = path.join(work, 'mods'), mod = path.join(mods, 'turbo-validation');
await profile(work, mods);
await fs.mkdir(mod, { recursive: true });
const recipes = Object.fromEntries(manifest.machines.map(m => [m.recipe, { ingredients: p.recipes[m.recipe].ingredients, results: p.recipes[m.recipe].results, energy: p.recipes[m.recipe].energy_required }]));
const recipeFluids = {};
for (const m of manifest.machines) recipeFluids[m.recipe] = [...new Set(Object.values(slots.slots[`${m.name}|${m.recipe}`].d0).map(b => b.fluid))];
const configuration = {
  schema: 1, blueprintSha256: manifest.candidateSha256, prototypeSha256, runnerSha256, nativeControlSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
  blueprint: code, entities: bp.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction, text: e.text })),
  manifest: { ...manifest, recipeFluids, laneBound: manifest.ringLimits.bound, handSlack: manifest.ringLimits.handSlack, power: { ...manifest.power, externalPole: { x: -6, y: -3 } } },
  technologyClosure: manifest.technologyClosure, recipes, lavaTemperature: p.fluids.lava.default_temperature, protocol: PROTOCOL,
};
configuration.configurationSha256 = sha(JSON.stringify(configuration));
const luaTable = o => `helpers.json_to_table([====[${JSON.stringify(o)}]====])`;
await fs.writeFile(path.join(mod, 'fixture.lua'), `local c = ${luaTable(configuration)}\nc.manifest.pipePorts = c.manifest.pipePorts or {}\nreturn c\n`);
await fs.writeFile(path.join(mod, 'control.lua'), control.replace("local M, P = T.manifest, T.protocol", "local M, P = T.manifest, T.protocol"));
await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'turbo-validation', version: '1.0.0', title: 'Isolated turbo belt validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} = ${version}`) }));
await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'turbo-validation'].map(name => ({ name, enabled: true })) }));
await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, width: 32, height: 32, peaceful_mode: true }));
const timings = {}, save = path.join(work, 'isolated.zip');
await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create', timings);
const ticks = PROTOCOL.targetWarmupTicks + PROTOCOL.targetMeasureTicks + PROTOCOL.capacityTicks + PROTOCOL.fillTicks + PROTOCOL.holdTicks + PROTOCOL.recapTicks;
const output = await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 2), '--benchmark-runs', '1'], 'benchmark', timings);
await fs.rm(save, { force: true });
const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/vulcanus-turbo/native-report.json'), 'utf8'));
assert.equal(report.blueprintSha256, configuration.blueprintSha256); assert.equal(report.configurationSha256, configuration.configurationSha256);
report.elapsedSeconds = timings; report.nativeCommand = 'node scripts/vulcanus-turbo/native.mjs ' + args.join(' '); report.runnerSha256 = runnerSha256; report.technologyClosure = manifest.technologyClosure;
report.exploration = explore || undefined; report.quick = quick || undefined;
await fs.mkdir(root, { recursive: true });
await fs.writeFile(path.join(root, 'native-report.json'), json(report));
if (!explore && !quick) await fs.writeFile(path.join(source, 'native-report.json'), json(report));
console.log(JSON.stringify({ passed: report.passed, failures: report.failures, target: report.rate && report.rate.outputsPerMinute, capacity: report.capacity && report.capacity.outputsPerMinute, raw: report.rate && report.rate.rawPerMinute, waste: report.rate && report.rate.wastePerMinute, timeToCapMinutes: report.timeToCapMinutes, phases: report.phases, ringPeakTotal: report.ringPeakTotal, ringBound: report.ringBound, elapsed: timings, run: path.relative(PROJECT, root) }, null, 2));
if (!report.passed) process.exitCode = 1;
