// Generator of blueprint-sources/agri-supplies/rev6/01-yumako-farm/ (revision 6, belt-free). Deterministic: a re-run leaves the folder byte-identical (the committed string
// is kept when it decodes to exactly the generated blueprint).
//   node scripts/agri-supplies/rev6/01-yumako-farm/generate.mjs [--out <folder>]
// Needs only the pinned prototypes.json beside this file; no game.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha, readJson, json, encodeKeeping, decode, technologyClosure } from '../../../vulcanus-circuits/lib.mjs';
import { design, assemble, audit, footprintOf, TARGET, SOIL_SQUARE } from './design.mjs';
import { readme } from './readme.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../../..');
export const OUT = path.join(PROJECT, 'blueprint-sources/agri-supplies/rev6/01-yumako-farm');
export const pins = async () => ({ p: await readJson(path.join(HERE, 'prototypes.json')), prototypeSha256: sha(await fs.readFile(path.join(HERE, 'prototypes.json'))) });

export function manifestOf(d, a, fp, p, prototypeSha256) {
  const g = d.growth, t = TARGET;
  const tc = technologyClosure(p, [], ['agricultural-tower', 'bulk-inserter', 'inserter', 'requester-chest', 'passive-provider-chest', 'substation']);
  return {
    schema: 1, family: 'agri-supplies', id: '01-yumako-farm', revision: 6, candidateSha256: a.hash, requiredGameVersion: p.gameVersion,
    surface: 'nauvis (the save runs EverythingOnNauvis: surface conditions are stripped; the tower still needs pressure 1000 to 2000 and nauvis has 1000)', prototypeSha256,
    intendedUse: `yumako fruit for yumako processing (brief 2) in the closed-loop agricultural science line, ${t.fruitPerMinute} a minute at ${t.packsPerMinute} packs a minute; the existing tower T1 keeps harvesting and replanting`,
    products: ['yumako'], target: { yumako: t.fruitPerMinute, allowedMax: t.allowedMaxFruitPerMinute, processingLimit: t.processingLimitFruitPerMinute, packsPerMinute: t.packsPerMinute, fruitPerPack: t.fruitPerPack, chamberProductivity: t.chamberProductivity, seedsRequestedByChest: t.seedsRequestedByChest },
    growth: g, soil: { tile: 'natural-yumako-soil', square: SOIL_SQUARE, rule: 'the blueprint plants nothing and places no tiles; it builds on the listed soil tiles only (tower, two output inserters, seed chest, seed inserter, spoilage chest and inserter)' },
    technologyClosure: tc.closure, technologyRequirements: tc.requirements.map(r => ({ recipe: r.recipe, selected: r.selected })),
    footprint: fp,
    equipment: { 'agricultural-tower': 1, 'bulk-inserter': 2, inserter: 2, 'requester-chest': 1, 'passive-provider-chest': 1, substation: 1, modules: 0, beacons: 0, quality: 'normal', robots: 'robots (worker-robot storage 2, speed 4, unlimited) carry seeds S1 (166.5, 53.5) and S2 (162.5, 63.5) of brief 2 to the requester chest; the existing logistic network id 2 covers the chest tile' },
    inputPorts: [{ id: 'SEED-IN', item: 'yumako-seed', kind: 'requester-chest', entity: d.ports.seedIn.entity, entityName: 'requester-chest', position: d.ports.seedIn.position, tile: d.ports.seedIn.tile, side: 'north', perMinute: g.seedsNeededPerMinute, requested: t.seedsRequestedByChest, returnedByProcessingPerMinute: g.seedsReturnedPerMinute, inserter: d.ports.seedIn.inserter }],
    outputPorts: d.ports.chamberIn.map(f => ({ id: f.id, item: 'yumako', kind: 'direct insertion into the chamber ' + f.chamber + ' of brief 2 (no belt, no chest)', entity: f.inserter, entityName: 'bulk-inserter', position: f.position, tile: f.tile, side: f.side, chamber: f.chamber, chamberCentre: f.chamberCentre, perMinute: Number((t.fruitPerMinute / 2).toFixed(2)), perMinuteTogether: t.fruitPerMinute, maxPerMinute: t.processingLimitFruitPerMinute, ceilingPerMinuteBothPorts: t.allowedMaxFruitPerMinute })),
    spoilagePort: { id: 'SPOIL-OUT', item: 'spoilage', kind: 'passive-provider-chest', entity: d.ports.spoilageOut.entity, entityName: 'passive-provider-chest', position: d.ports.spoilageOut.position, tile: d.ports.spoilageOut.tile, side: 'north', inserter: d.ports.spoilageOut.inserter, why: 'fruit left in the tower output over 60 minutes becomes spoilage (seen natively); it leaves here, never into a chamber (the output inserters pass yumako only)' },
    robots: { rule: 'worker-robot storage 2 (payload 3), speed 4 = 8.25 tiles/s; trip = 2 d / 8.25 + 4 s; seeds do not spoil', requestedBy: 'SEED-IN', links: d.robots, busyBots: Number((d.robots.S1.seedsPerMinute / d.robots.S1.itemsPerBotMinute + d.robots.S2.seedsPerMinute / d.robots.S2.itemsPerBotMinute).toFixed(3)), botsNeeded: 1 },
    chambers: { YP1: d.ports.chamberIn[0].chamberCentre, YP2: d.ports.chamberIn[1].chamberCentre, note: 'brief 2 builds these; not in this blueprint' },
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
    inputs: manifest.inputPorts.map(q => ({ ...q, label: `SEED-IN: requester chest (${q.position.x}, ${q.position.y}) requesting yumako-seed ${q.requested}; seeds come from brief 2's chests S1 (166.5, 53.5) and S2 (162.5, 63.5) by robots` })),
    outputs: manifest.outputPorts.map(q => ({ ...q, label: `${q.id}: contact tile (${q.position.x}, ${q.position.y}) inside chamber ${q.chamber} (${q.chamberCentre.x}, ${q.chamberCentre.y}), fed straight from the tower by the bulk inserter at (${q.id === 'YP1-IN' ? '164.5, 56.5' : '162.5, 58.5'}); ${q.perMinuteTogether} yumako a minute with the other chamber (each chamber takes up to ${q.maxPerMinute})` })),
    spoilage: { ...manifest.spoilagePort, label: 'SPOIL-OUT: passive provider chest (163.5, 53.5) holding the tower\'s spoilage (a few a day); brief 5\'s spoilage chamber may request it over the logistic network' },
    power: { ...manifest.power, label: 'POWER IN: substation (166, 51), connect it to the grid' }, entities: d.entities.map(entry) }));
  await write('footprint.json', json(fp));
  await write('static-audit.json', json(result));
  await write('README.md', readme(d, a, manifest, result, proven, p, report));
  console.log(JSON.stringify({ out: path.relative(process.cwd(), out), candidateSha256: a.hash, size: `${fp.width} x ${fp.height} = ${fp.area}`, entities: fp.entities, audit: result.passed, errors: result.errors, native: !!proven }));
  if (!result.passed) process.exitCode = 1;
}
