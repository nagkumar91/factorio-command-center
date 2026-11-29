// Generator of blueprint-sources/agri-supplies/01-yumako-farm/. Deterministic: a re-run leaves the folder byte-identical (the committed string
// is kept when it decodes to exactly the generated blueprint).
//   node scripts/agri-supplies/01-yumako-farm/generate.mjs [--out <folder>]
// Needs only the pinned prototypes.json beside this file; no game.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha, readJson, json, encodeKeeping, decode, technologyClosure } from '../../vulcanus-circuits/lib.mjs';
import { design, assemble, audit, footprintOf, TARGET, SOIL_SQUARE } from './design.mjs';
import { readme } from './readme.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../..');
export const OUT = path.join(PROJECT, 'blueprint-sources/agri-supplies/01-yumako-farm');
export const pins = async () => ({ p: await readJson(path.join(HERE, 'prototypes.json')), prototypeSha256: sha(await fs.readFile(path.join(HERE, 'prototypes.json'))) });

export function manifestOf(d, a, fp, p, prototypeSha256) {
  const g = d.growth, t = TARGET;
  const tc = technologyClosure(p, [], ['agricultural-tower', 'bulk-inserter', 'inserter', 'requester-chest', 'passive-provider-chest', 'substation']);
  return {
    schema: 1, family: 'agri-supplies', id: '01-yumako-farm', revision: 1, candidateSha256: a.hash, requiredGameVersion: p.gameVersion,
    surface: 'nauvis (the save runs EverythingOnNauvis: surface conditions are stripped; the tower still needs pressure 1000 to 2000 and nauvis has 1000)', prototypeSha256,
    intendedUse: `yumako fruit for yumako processing (brief 2) in the closed-loop agricultural science line, ${t.fruitPerMinute} a minute at ${t.packsPerMinute} packs a minute; the existing tower T1 keeps harvesting and replanting`,
    products: ['yumako'], target: { yumako: t.fruitPerMinute, allowedMax: t.allowedMaxFruitPerMinute, processingLimit: t.processingLimitFruitPerMinute, packsPerMinute: t.packsPerMinute, fruitPerPack: t.fruitPerPack, chamberProductivity: t.chamberProductivity, seedsRequestedByChest: t.seedsRequestedByChest },
    growth: g, soil: { tile: 'natural-yumako-soil', square: SOIL_SQUARE, rule: 'the blueprint plants nothing and places no tiles; it builds on the listed soil tiles only (tower, two output inserters, seed chest, seed inserter)' },
    technologyClosure: tc.closure, technologyRequirements: tc.requirements.map(r => ({ recipe: r.recipe, selected: r.selected })),
    footprint: fp,
    equipment: { 'agricultural-tower': 1, 'bulk-inserter': 2, inserter: 2, 'requester-chest': 1, 'passive-provider-chest': 1, substation: 1, modules: 0, beacons: 0, quality: 'normal', robots: 'the logistic network fills the requester chest (existing network id 2)' },
    inputPorts: [{ id: 'SEED-IN', item: 'yumako-seed', kind: 'requester-chest', entity: d.ports.seedIn.entity, entityName: 'requester-chest', position: d.ports.seedIn.position, tile: d.ports.seedIn.tile, side: 'north', perMinute: g.seedsNeededPerMinute, requested: t.seedsRequestedByChest, returnedByProcessingPerMinute: g.seedsReturnedPerMinute, inserter: d.ports.seedIn.inserter }],
    outputPorts: d.ports.fruitOut.map(f => ({ id: f.id, item: 'yumako', kind: 'belt tile (the belt is brief 2)', entity: f.inserter, entityName: 'bulk-inserter', position: f.belt, tile: f.tile, side: 'east', flows: 'south', perMinute: t.fruitPerMinute, maxPerMinute: t.allowedMaxFruitPerMinute, sharedBetweenPorts: true })),
    spoilagePort: { id: 'SPOIL-OUT', item: 'spoilage', kind: 'passive-provider-chest', entity: d.ports.spoilageOut.entity, entityName: 'passive-provider-chest', position: d.ports.spoilageOut.position, tile: d.ports.spoilageOut.tile, side: 'north', inserter: d.ports.spoilageOut.inserter, why: 'fruit left in the tower output over 60 minutes becomes spoilage (seen natively); it leaves here, not on the fruit belt' },
    notRequired: [{ item: 'nutrients', perMinute: 0 }, { item: 'water', perMinute: 0 }],
    power: { entity: d.ports.power.entity, position: d.ports.power.position, tile: d.ports.power.tile, substations: [d.ports.power.entity] },
    ports: d.ports,
  };
}

export async function build(out = OUT) {
  const { p, prototypeSha256 } = await pins();
  const committedCode = await fs.readFile(path.join(out, 'blueprint.txt'), 'utf8').catch(() => undefined);
  const d = design(p);
  const a = assemble(d, p, { committedCode, encodeKeeping, sha });
  const fp = footprintOf(d);
  const manifest = manifestOf(d, a, fp, p, prototypeSha256);
  const result = audit(a.code, manifest, p, decode, sha);
  const report = await readJson(path.join(out, 'native-report.json')).catch(() => null);
  const proven = report && report.blueprintSha256 === a.hash && report.passed === true ? report : null;
  return { p, d, a, fp, manifest, result, report, proven };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--out');
  const out = i >= 0 ? path.resolve(args[i + 1]) : OUT;
  const { p, d, a, fp, manifest, result, report, proven } = await build(out);
  if (proven) manifest.measured = proven.measured;
  await fs.mkdir(out, { recursive: true });
  const write = (file, text) => fs.writeFile(path.join(out, file), text);
  await write('blueprint.txt', a.code + '\n');
  await write('manifest.json', json(manifest));
  const entry = e => ({ number: e.entity_number, name: e.name, position: e.position, direction: e.direction });
  await write('ports.json', json({ id: '01-yumako-farm', candidateSha256: a.hash, coordinates: 'tile centres in the save frame, x east and y south; a tile (x, y) has centre (x + 0.5, y + 0.5)', footprint: fp.bounds,
    inputs: manifest.inputPorts.map(q => ({ ...q, label: `SEED-IN: requester chest (${q.position.x}, ${q.position.y}) requesting yumako-seed ${q.requested}; seeds come from brief 2 over the logistic network` })),
    outputs: manifest.outputPorts.map(q => ({ ...q, label: `F-OUT: belt tile (${q.position.x}, ${q.position.y}), fed by the bulk inserter at (164.5, ${q.position.y}); ${q.perMinute} yumako a minute together with the other F-OUT tile (up to ${q.maxPerMinute})` })),
    spoilage: { ...manifest.spoilagePort, label: 'SPOIL-OUT: passive provider chest (163.5, 53.5) holding the tower\'s spoilage (a few a day); brief 5\'s spoilage chamber may request it over the logistic network' },
    power: { ...manifest.power, label: 'POWER IN: substation (166, 51), connect it to the grid' }, entities: d.entities.map(entry) }));
  await write('footprint.json', json(fp));
  await write('static-audit.json', json(result));
  await write('README.md', readme(d, a, manifest, result, proven, p, report));
  console.log(JSON.stringify({ out: path.relative(process.cwd(), out), candidateSha256: a.hash, size: `${fp.width} x ${fp.height} = ${fp.area}`, entities: fp.entities, audit: result.passed, errors: result.errors, native: !!proven }));
  if (!result.passed) process.exitCode = 1;
}
