// Native test of agricultural-loop blueprint 1, the yumako farm (Factorio 2.1.25, Space Age), headless, in a private profile under .cache/agri6-01/.
// Never touches the player's game data, saves or mod profile.
//   node scripts/agri-supplies/rev6/01-yumako-farm/native.mjs            the protocol; writes native-report.json beside the blueprint only when it passed
//   node scripts/agri-supplies/rev6/01-yumako-farm/native.mjs --explore [--out <folder>]   never writes into the blueprint folder
// Machine-wide cap: at most 4 factorio processes in all; this run waits until fewer than 4 are running before it launches.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sha, readJson, json, decode } from '../../../vulcanus-circuits/lib.mjs';
import { GAME_DATA, BINARY, profile, game } from '../../../vulcanus-supplies/instances.mjs';
import { HERE, PROJECT, OUT, build } from './generate.mjs';
import { SOIL_SQUARE, TARGET, TOWER, CHAMBERS, SEED_SOURCES } from './design.mjs';

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const explore = args.includes('--explore');
const MIN = 3600;
export const PROTOCOL = Object.freeze({
  seed: 21031, externalPowerWatts: 5000000, targetFruitPerMinute: TARGET.fruitPerMinute, targetFloorPerMinute: 66, starvedMax: 0.01, minSeedStock: 20,
  phases: {
    capacity: { from: 0, to: 30, measureFrom: 14 }, target: { from: 30, to: 66, measureFrom: 36 }, halfblock: { from: 66, to: 76, measureFrom: 68 }, bothblock: { from: 76, to: 86 }, recovery: { from: 86, to: 96 },
    seedcut: { from: 96, to: 106 }, reseed: { from: 106, to: 120 }, poweroff: { from: 120, to: 122 }, poweron: { from: 122, to: 134 }, longblock: { from: 134, to: 200 }, longrelease: { from: 200, to: 210 },
  },
});
const source = option('--source') ? path.resolve(option('--source')) : OUT;
const { p, d, a, manifest, result } = await build(source);
assert.equal(result.passed, true, 'Static audit is a prerequisite: ' + JSON.stringify(result.errors));
const code = a.code, bp = decode(code).blueprint;
await fs.access(BINARY, fs.constants.X_OK);
const versions = {};
for (const name of Object.keys(p.activeMods)) {
  versions[name] = JSON.parse(await fs.readFile(path.join(GAME_DATA, name, 'info.json'), 'utf8')).version;
  assert.equal(versions[name], manifest.requiredGameVersion, `Wrong installed ${name} version`);
}
for (const [file, expected] of Object.entries(p.provenance.sourceHashes)) assert.equal(sha(await fs.readFile(path.join(GAME_DATA, file))), expected, `Installed game source differs from the prototype snapshot: ${file}`);
const control = await fs.readFile(path.join(HERE, 'control.lua'), 'utf8');
const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-');
const root = path.join(PROJECT, '.cache', 'agri6-01', `native-${stamp}-${process.pid}`);
const runnerSha256 = sha(await fs.readFile(fileURLToPath(import.meta.url))), nativeControlSha256 = sha(control);
const work = path.join(root, 'run'), mods = path.join(work, 'mods'), mod = path.join(mods, 'agri6-01-validation');
await profile(work, mods);
await fs.mkdir(mod, { recursive: true });
const g = manifest.growth;
const fixture = {
  schema: 1, blueprintSha256: manifest.candidateSha256, runnerSha256, nativeControlSha256, gameVersion: manifest.requiredGameVersion, activeMods: versions,
  blueprint: code, entities: bp.entities.map(e => ({ entity_number: e.entity_number, name: e.name, position: e.position, direction: e.direction })),
  manifest: {
    tower: { x: TOWER.x, y: TOWER.y, number: d.tower.entity_number }, chest: d.chest.entity_number, spoilChest: d.spoilChest.entity_number, spoilInserter: d.spoilInserter.entity_number, seedInserter: d.seedInserter.entity_number, outputInserters: d.outputInserters.map(e => e.entity_number), substation: d.substation.entity_number,
    electric: d.entities.filter(e => ['agricultural-tower', 'bulk-inserter', 'inserter'].includes(e.name)).map(e => e.entity_number),
    soil: SOIL_SQUARE, area: { x0: 100, y0: 0, x1: 230, y1: 110 }, externalPole: { x: 170, y: 48 }, chambers: [CHAMBERS.YP1, CHAMBERS.YP2], seedSources: [SEED_SOURCES.S1, SEED_SOURCES.S2], tripSeconds: { S1: d.robots.S1.seconds, S2: d.robots.S2.seconds },
    seedsTower: g.seedStockCapacity, seedsChest: TARGET.seedsRequestedByChest, fruitPerHarvest: g.fruitPerHarvest, treesNeeded: Math.ceil(TARGET.fruitPerMinute / g.fruitPerTreePerMinute), allowedMax: TARGET.allowedMaxFruitPerMinute,
    seedChancePerFruitWithChamber: g.seedChancePerFruit * TARGET.chamberProductivity,
  },
  technologyClosure: manifest.technologyClosure, protocol: PROTOCOL,
};
fixture.configurationSha256 = sha(JSON.stringify(fixture));
const luaTable = o => `helpers.json_to_table([====[${JSON.stringify(o)}]====])`;
await fs.writeFile(path.join(mod, 'fixture.lua'), `local c = ${luaTable(fixture)}\nreturn c\n`);
await fs.writeFile(path.join(mod, 'control.lua'), control);
await fs.writeFile(path.join(mod, 'info.json'), JSON.stringify({ name: 'agri6-01-validation', version: '1.0.0', title: 'Isolated agricultural loop 1 revision 6 validation', author: 'local', factorio_version: '2.1', dependencies: Object.entries(versions).map(([name, version]) => `${name} >= ${version}`) }));
await fs.writeFile(path.join(mods, 'mod-list.json'), JSON.stringify({ mods: [...Object.keys(versions), 'agri6-01-validation'].map(name => ({ name, enabled: true })) }));
await fs.writeFile(path.join(work, 'map-gen-settings.json'), JSON.stringify({ seed: PROTOCOL.seed, peaceful_mode: true }));
// Machine-wide cap of 4 factorio processes: wait for a free place before every launch.
const running = () => execFileSync('/bin/ps', ['-axo', 'command='], { encoding: 'utf8' }).split('\n').filter(l => l.includes('MacOS/factorio') && !l.includes('/bin/ps')).length;
const wait = async () => { while (running() >= 4) await new Promise(r => setTimeout(r, 5000)); };
const timings = {}, save = path.join(work, 'isolated.zip');
await wait();
await game(work, mods, ['--create', save, '--map-gen-settings', path.join(work, 'map-gen-settings.json')], 'create', timings);
const ticks = PROTOCOL.phases.longrelease.to * MIN;
await wait();
await game(work, mods, ['--benchmark', save, '--benchmark-ticks', String(ticks + 2), '--benchmark-runs', '1'], 'benchmark', timings);
await fs.rm(save, { force: true });
const report = JSON.parse(await fs.readFile(path.join(work, 'script-output/agri6-01/native-report.json'), 'utf8'));
assert.equal(report.blueprintSha256, fixture.blueprintSha256); assert.equal(report.configurationSha256, fixture.configurationSha256);
report.elapsedSeconds = timings; report.nativeCommand = 'node scripts/agri-supplies/rev6/01-yumako-farm/native.mjs ' + args.join(' '); report.runnerSha256 = runnerSha256; report.technologyClosure = manifest.technologyClosure;
report.exploration = explore || undefined;
await fs.mkdir(root, { recursive: true });
await fs.writeFile(path.join(root, 'native-report.json'), json(report));
if (!explore && report.passed) await fs.writeFile(path.join(source, 'native-report.json'), json(report));
const m = report.measured;
console.log(JSON.stringify({ passed: report.passed, failures: report.failures, capacity: m?.capacity, target: m?.target, halfblock: m?.halfblock, bothblock: m?.bothblock, accounting: m?.accounting, spoilageReport: m?.spoilage, recovery: m?.recovery, seedcut: m?.seedcut, reseed: m?.reseed, poweroff: m?.poweroff, poweron: m?.poweron, longblock: m?.longblock, spoilage: m?.spoilage, power: m?.power, report: path.relative(process.cwd(), path.join(root, 'native-report.json')) }, null, 1));
if (!report.passed) process.exitCode = 1;
