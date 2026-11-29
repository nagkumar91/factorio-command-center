// Design of agricultural-loop blueprint 1, the yumako farm: the EXISTING agricultural tower T1 at (162.5, 56.5) on the natural yumako soil, two bulk
// inserters that put its fruit on the processing belt, one requester chest and one inserter that feed it seeds, one substation. Deterministic: only
// the pinned prototypes.json is read (no game). Coordinates are tile centres in the save's own frame (x east, y south); a tile (x, y) covers
// [x, x+1) x [y, y+1), so the tile with centre (164.5, 55.5) is tile (164, 55).
//
//        tile x:  161 162 163 164 165 166
//   y 50..51                       [ substation ]
//   y 53                [chest]
//   y 54                [ ins ]
//   y 55         [  TOWER   ] [bulk]  (F)       F = F-OUT belt tile (165.5, 55.5), belt is brief 2
//   y 56         [  TOWER   ]
//   y 57         [  TOWER   ] [bulk]  (F)       F = F-OUT belt tile (165.5, 57.5)
//
// The natural yumako soil is the square tiles x 120..164, y 15..59: everything at x <= 164 and y <= 59 stands on it. The soil is never touched.
import { blueprintVersion } from '../../vulcanus-circuits/lib.mjs';

const N = 0, E = 4, S = 8, W = 12;
const n1 = v => Number(v.toFixed(1)), n2 = v => Number(v.toFixed(2));
export const TOWER = Object.freeze({ x: 162.5, y: 56.5 });
export const SOIL_SQUARE = Object.freeze({ x0: 120, y0: 15, x1: 164, y1: 59 }); // inclusive tile bounds of the natural yumako soil
export const SOIL = 'natural-yumako-soil';
// The coordinator's per-pack figures (PLAN rev 5): 1.14 yumako a pack at 60 packs a minute; the chamber's productivity 1.74 returns the seeds.
export const TARGET = Object.freeze({ packsPerMinute: 60, fruitPerPack: 1.14, fruitPerMinute: 68.5, allowedMaxFruitPerMinute: 100, processingLimitFruitPerMinute: 72, chamberProductivity: 1.74, seedsRequestedByChest: 30 });
export const TILE = (x, y) => ({ x: Math.floor(x), y: Math.floor(y) });
export const onSoil = (tx, ty) => tx >= SOIL_SQUARE.x0 && tx <= SOIL_SQUARE.x1 && ty >= SOIL_SQUARE.y0 && ty <= SOIL_SQUARE.y1;

export function growth(p) {
  const tree = p.entities['yumako-tree'], tower = p.entities['agricultural-tower'], proc = p.recipes['yumako-processing'];
  const fruitPerHarvest = tree.minable_results.find(r => r.name === 'yumako').amount, growSeconds = tree.growth_ticks / 60;
  const seedChance = proc.results.find(r => r.name === 'yumako-seed').independent_probability, mashPerCraft = proc.results.find(r => r.name === 'yumako-mash').amount;
  const perTree = fruitPerHarvest / (growSeconds / 60), fruit = TARGET.fruitPerMinute;
  const harvests = fruit / fruitPerHarvest;
  return {
    fruitPerHarvest, growSeconds, fruitPerTreePerMinute: perTree, seedChancePerFruit: seedChance, seedChanceWithChamber: n2(seedChance * TARGET.chamberProductivity * 1000) / 1000,
    harvestsPerMinuteAtTarget: n2(harvests), seedsNeededPerMinute: n2(harvests), treesStandingAtTarget: n1(fruit / perTree),
    seedsReturnedPerMinute: n1(fruit * seedChance * TARGET.chamberProductivity), seedsReturnedPerMinuteExact: fruit * seedChance * TARGET.chamberProductivity,
    mashPerFruitInChamber: mashPerCraft * TARGET.chamberProductivity, towerRadiusCells: tower.radius, towerInputSlots: tower.input_inventory_size,
    seedStockCapacity: tower.input_inventory_size * p.items['yumako-seed'].stack_size,
  };
}

export function design(p) {
  const entities = [];
  const add = (name, cx, cy, direction, extra = {}) => { // cx, cy: centre; tile box from the prototype's selection box
    const sel = p.entities[name].selection_box, w = Math.round(sel[1][0] - sel[0][0]), h = Math.round(sel[1][1] - sel[0][1]);
    const e = { entity_number: entities.length + 1, name, position: { x: cx, y: cy }, ...(direction !== undefined ? { direction } : {}), ...extra, tile: { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h } };
    entities.push(e); return e;
  };
  const tower = add('agricultural-tower', TOWER.x, TOWER.y);
  // Inserter direction in a blueprint is the side it picks up from (pickup_position is [0, -1], rotated): W = picks from the tower, drops east.
  const yumakoOnly = { use_filters: true, filter_mode: 'whitelist', filters: [{ index: 1, name: 'yumako', quality: 'normal', comparator: '=' }] };
  const outA = add('bulk-inserter', 164.5, 55.5, W, yumakoOnly), outB = add('bulk-inserter', 164.5, 57.5, W, yumakoOnly);
  const chest = add('requester-chest', 162.5, 53.5, undefined, { request_filters: { sections: [{ index: 1, filters: [{ index: 1, name: 'yumako-seed', quality: 'normal', comparator: '=', count: TARGET.seedsRequestedByChest }] }] } });
  const seedInserter = add('inserter', 162.5, 54.5, N); // N = picks from the chest to its north, drops south into the tower
  // Fruit left in the tower's output more than 60 minutes turns to spoilage (seen in the native run); it must not reach the F-OUT belt (it would block the
  // processing inserters' belt end) and must not fill the tower's two output slots. A filtered inserter takes it north into a passive provider chest.
  const spoilInserter = add('inserter', 163.5, 54.5, S, { use_filters: true, filter_mode: 'whitelist', filters: [{ index: 1, name: 'spoilage', quality: 'normal', comparator: '=' }] }); // S = picks up from the tower to its south, drops north
  const spoilChest = add('passive-provider-chest', 163.5, 53.5);
  const sub = add('substation', 166, 51);
  const ports = {
    fruitOut: [outA, outB].map((e, k) => ({ id: 'F-OUT-' + (k + 1), inserter: e.entity_number, belt: { x: 165.5, y: e.position.y }, tile: { x: 165, y: Math.floor(e.position.y) }, side: 'east', flows: 'south' })),
    seedIn: { id: 'SEED-IN', entity: chest.entity_number, position: { x: 162.5, y: 53.5 }, tile: { x: 162, y: 53 }, side: 'north', inserter: seedInserter.entity_number },
    spoilageOut: { id: 'SPOIL-OUT', entity: spoilChest.entity_number, position: { x: 163.5, y: 53.5 }, tile: { x: 163, y: 53 }, side: 'north', inserter: spoilInserter.entity_number },
    power: { id: 'POWER', entity: sub.entity_number, position: { x: 166, y: 51 }, tile: { x: 165, y: 50 } },
  };
  return { entities, ports, tower, chest, seedInserter, spoilInserter, spoilChest, outputInserters: [outA, outB], substation: sub, growth: growth(p), target: { ...TARGET } };
}

const clean = e => { const { tile, ...rest } = e; return rest; };
export function assemble(d, p, { committedCode, encodeKeeping, sha }) {
  const g = d.growth;
  const label = `Yumako farm | tower T1 | ${TARGET.fruitPerMinute} fruit a minute (up to ${TARGET.allowedMaxFruitPerMinute})`;
  const description = `Factorio ${p.gameVersion} Space Age, save surface nauvis. The existing agricultural tower T1 at (162.5, 56.5) on the natural yumako soil; nothing is planted or built on soil beyond the listed tiles. ` +
    `OUT F-OUT: two bulk inserters (yumako filter) at (164.5, 55.5) and (164.5, 57.5) drop yumako onto belt tiles (165.5, 55.5) and (165.5, 57.5): ${TARGET.fruitPerMinute} a minute at ${TARGET.packsPerMinute} packs a minute (up to ${TARGET.allowedMaxFruitPerMinute}). ` +
    `IN SEED-IN: requester chest (162.5, 53.5) asks the logistic network for ${TARGET.seedsRequestedByChest} yumako seeds; the inserter at (162.5, 54.5) puts them into the tower (needs ${g.seedsNeededPerMinute} a minute; yumako processing returns ${g.seedsReturnedPerMinute}). OUT SPOIL-OUT: spoilage (fruit left in the tower over 60 minutes) leaves by the filter inserter (163.5, 54.5) into the passive provider chest (163.5, 53.5), never onto the fruit belt. IN: power, substation at (166, 51).`;
  const bp = { blueprint: { item: 'blueprint', label, description, version: blueprintVersion(p.gameVersion), icons: [{ index: 1, signal: { type: 'item', name: 'yumako' } }, { index: 2, signal: { type: 'item', name: 'agricultural-tower' } }], entities: d.entities.map(clean) } };
  const code = encodeKeeping(bp, committedCode);
  return { code, hash: sha(code), blueprint: bp, label, description };
}

// Whole-tile envelope of the entities and of the two F-OUT belt tiles (they are the port, the belt itself is brief 2).
export function footprintOf(d) {
  const boxes = d.entities.map(e => e.tile).concat(d.ports.fruitOut.map(f => ({ x: f.tile.x, y: f.tile.y, w: 1, h: 1 })));
  const b = boxes.reduce((a, t) => ({ left: Math.min(a.left, t.x), top: Math.min(a.top, t.y), right: Math.max(a.right, t.x + t.w), bottom: Math.max(a.bottom, t.y + t.h) }), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
  const counts = {}; for (const e of d.entities) counts[e.name] = (counts[e.name] || 0) + 1;
  const soilTilesBuiltOn = d.entities.flatMap(e => { const o = []; for (let x = e.tile.x; x < e.tile.x + e.tile.w; x++) for (let y = e.tile.y; y < e.tile.y + e.tile.h; y++) if (onSoil(x, y)) o.push(x + ',' + y); return o; });
  return { bounds: b, width: b.right - b.left, height: b.bottom - b.top, area: (b.right - b.left) * (b.bottom - b.top), entities: d.entities.length, counts, soilTilesBuiltOn: soilTilesBuiltOn.sort(), soilTilesBuiltOnCount: soilTilesBuiltOn.length, portTilesOutsideEntities: d.ports.fruitOut.map(f => f.tile.x + ',' + f.tile.y) };
}

// Static audit: every claim the manifest makes that can be checked without the game.
export function audit(code, manifest, p, decode, sha) {
  const errors = [], checks = [], check = (name, ok, detail) => { checks.push({ name, passed: !!ok, ...(detail !== undefined ? { detail } : {}) }); if (!ok) errors.push(name + (detail !== undefined ? ' ' + JSON.stringify(detail) : '')); };
  const bp = decode(code).blueprint, ents = bp.entities;
  const box = e => { const sel = p.entities[e.name].selection_box, w = Math.round(sel[1][0] - sel[0][0]), h = Math.round(sel[1][1] - sel[0][1]), x0 = Math.round(e.position.x - w / 2), y0 = Math.round(e.position.y - h / 2); const out = []; for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) out.push(x + ',' + y); return out; };
  const owner = new Map(); let overlap = 0;
  for (const e of ents) for (const t of box(e)) { if (owner.has(t)) overlap++; owner.set(t, e); }
  check('manifest hash is the string hash', sha(code) === manifest.candidateSha256);
  check('no two entities share a tile', overlap === 0, overlap);
  check('the blueprint has no tiles (the natural soil is never replaced or extended)', !bp.tiles || bp.tiles.length === 0);
  const tower = ents.find(e => e.name === 'agricultural-tower');
  check('exactly one agricultural tower, T1, at (162.5, 56.5)', ents.filter(e => e.name === 'agricultural-tower').length === 1 && tower.position.x === 162.5 && tower.position.y === 56.5);
  check('the tower stands on the natural soil square (x 120..164, y 15..59)', box(tower).every(t => { const [x, y] = t.split(',').map(Number); return onSoil(x, y); }));
  const allowedOnSoil = new Set(['161,55', '162,55', '163,55', '161,56', '162,56', '163,56', '161,57', '162,57', '163,57', '164,55', '164,57', '162,53', '162,54', '163,53', '163,54']);
  const onSoilTiles = [...owner.keys()].filter(t => { const [x, y] = t.split(',').map(Number); return onSoil(x, y); });
  check('only the listed tiles are built on soil: the tower, two output inserters, the seed chest and its inserter (the brief tiles) and the spoilage inserter and chest at (163, 53) and (163, 54) (one addition)', onSoilTiles.length === allowedOnSoil.size && onSoilTiles.every(t => allowedOnSoil.has(t)), onSoilTiles.sort());
  check('the substation and the F-OUT belt tiles are off the soil (x >= 165)', owner.get('165,50')?.name === 'substation' && manifest.ports.fruitOut.every(f => !onSoil(f.tile.x, f.tile.y)));
  const rot = ([x, y], d) => { for (let k = 0; k < d; k += 4) [x, y] = [-y, x]; return [x, y]; };
  const tileAt = (e, key) => { const v = rot(p.entities[e.name][key], e.direction || 0); return Math.floor(e.position.x + v[0]) + ',' + Math.floor(e.position.y + v[1]); };
  const bulk = ents.filter(e => e.name === 'bulk-inserter'), plain = ents.filter(e => e.name === 'inserter' && !e.use_filters);
  const spoilIns = ents.filter(e => e.name === 'inserter' && e.use_filters), spoilChestE = ents.find(e => e.name === 'passive-provider-chest');
  check('two bulk inserters take from the tower and drop on the two F-OUT tiles (165.5, 55.5) and (165.5, 57.5), facing east',
    bulk.length === 2 && bulk.every(e => owner.get(tileAt(e, 'pickup_position'))?.name === 'agricultural-tower' && !owner.has(tileAt(e, 'insert_position'))) && JSON.stringify(bulk.map(e => tileAt(e, 'insert_position')).sort()) === JSON.stringify(['165,55', '165,57']) && bulk.every(e => e.position.x === 164.5), bulk.map(e => [tileAt(e, 'pickup_position'), tileAt(e, 'insert_position')]));
  check('the F-OUT tiles carry no entity in this blueprint (the belt is brief 2) and are x 165, rows 55 and 57', manifest.ports.fruitOut.every(f => !owner.has(f.tile.x + ',' + f.tile.y) && f.belt.x === 165.5 && [55.5, 57.5].includes(f.belt.y)));
  check('every output inserter to the belt passes only yumako (whitelist), so spoilage can never reach the F-OUT belt', bulk.every(e => e.use_filters && e.filter_mode === 'whitelist' && e.filters.length === 1 && e.filters[0].name === 'yumako'));
  check('one filtered inserter (spoilage only) takes from the tower at (163.5, 54.5) into a passive provider chest at (163.5, 53.5)', spoilIns.length === 1 && spoilIns[0].filters.length === 1 && spoilIns[0].filters[0].name === 'spoilage' && owner.get(tileAt(spoilIns[0], 'pickup_position'))?.name === 'agricultural-tower' && owner.get(tileAt(spoilIns[0], 'insert_position'))?.name === 'passive-provider-chest' && spoilChestE.position.x === 163.5 && spoilChestE.position.y === 53.5);
  check('one plain inserter takes from the requester chest and drops into the tower', plain.length === 1 && owner.get(tileAt(plain[0], 'pickup_position'))?.name === 'requester-chest' && owner.get(tileAt(plain[0], 'insert_position'))?.name === 'agricultural-tower');
  const chest = ents.find(e => e.name === 'requester-chest'), sec = chest?.request_filters?.sections?.[0]?.filters?.[0];
  check('the requester chest is at (162.5, 53.5) and requests yumako-seed 30', chest && chest.position.x === 162.5 && chest.position.y === 53.5 && sec?.name === 'yumako-seed' && sec.count === 30 && chest.request_filters.sections.length === 1 && chest.request_filters.sections[0].filters.length === 1);
  check('the tower has 3 input slots of 10 seeds: the 30 seeds the chest asks for fill them exactly', p.entities['agricultural-tower'].input_inventory_size * p.items['yumako-seed'].stack_size === 30);
  const sub = ents.find(e => e.name === 'substation'), reach = p.entities.substation.supply_area_distance;
  const covered = e => { const sel = p.entities[e.name].selection_box, w = (sel[1][0] - sel[0][0]) / 2, h = (sel[1][1] - sel[0][1]) / 2; return e.position.x - w < sub.position.x + reach && e.position.x + w > sub.position.x - reach && e.position.y - h < sub.position.y + reach && e.position.y + h > sub.position.y - reach; };
  check('the one substation covers every electric entity (tower, two bulk inserters, two inserters; the chests take no power)', ents.filter(e => e.name === 'substation').length === 1 && ents.filter(e => ['agricultural-tower', 'bulk-inserter', 'inserter'].includes(e.name)).every(covered));
  check('the substation stands at y 50..51, above brief 2 box (rows 53 and below)', box(sub).every(t => Number(t.split(',')[1]) <= 52));
  check('only the eight entities of the design, no modules, quality, recipes or belts', ents.length === 8 && ents.every(e => ['agricultural-tower', 'bulk-inserter', 'inserter', 'requester-chest', 'passive-provider-chest', 'substation'].includes(e.name) && !e.items && !e.quality && !e.recipe));
  check('the yumako tree stands only on soil the pinned prototype lists (natural soil is one of them)', p.entities['yumako-tree'].tile_restriction.includes(SOIL));
  check('the target is the coordinator figure: 60 packs x 1.14 = 68.4, quoted 68.5; one seed per harvested tree', Math.abs(TARGET.packsPerMinute * TARGET.fruitPerPack - TARGET.fruitPerMinute) < 0.2 && manifest.growth.seedsNeededPerMinute === n2(TARGET.fruitPerMinute / 50));
  check('the seed return of the pinned recipe with the chamber productivity covers the need (2% x 1.74 x 68.5 > 1.37 a minute)', manifest.growth.seedsReturnedPerMinuteExact > manifest.growth.seedsNeededPerMinute);
  check('the tower needs pressure 1000..2000: nauvis has 1000 (pinned condition)', JSON.stringify(p.entities['agricultural-tower'].surface_conditions) === JSON.stringify([{ property: 'pressure', min: 1000, max: 2000 }]));
  return { passed: errors.length === 0, errors, checks };
}
