// Tile layout of the egg cell (absolute world tiles; x east, y south): yard x170-194, y74-98, wall ring on that outline.
// A pure function of nothing but the numbers below; design.mjs turns it into the blueprint, manifest and ports.
import { Layout, N, E, S, W, filters } from './lib.mjs';

export const MODULES = ['productivity-module-2', 'productivity-module-2', 'productivity-module-2', 'productivity-module-2'];
export const ROWS = { A: 79, B: 85, C: 91 };          // first tile row (y) of each lineage's chain of three chambers
export const COL = { e1: 175, e2: 179, p: 183 };      // first tile column (x) of E1, E2 and P in every chain
export const DIRECTION = { A: N, B: S, C: N };        // chamber direction: where the water pipe faces (N = north face, S = south face)
export const EGG_FILTER = ['pentapod-egg'];

const modules = () => ({ items: [{ id: { name: MODULES[0], quality: 'normal' }, items: { in_inventory: MODULES.map((_, i) => ({ inventory: 52, stack: i, count: 1 })) } }] });

export function buildLayout(z, options = {}) {
  const f1 = v => Number(v.toFixed(1));
  const L = new Layout(), roles = new Map(), routes = [], ids = {};
  const role = (e, r, extra = {}) => { roles.set(e.entity_number, { role: r, ...extra }); return e; };
  const route = (e, label, extra = {}) => { routes.push({ inserter: e.entity_number, label, ...(/^[ABC]:/.test(label) ? { lineage: label[0] } : {}), ...extra }); return e; };
  const eggArm = (x, y, side) => L.fast(x, y, side, { override_stack_size: 1, ...filters(EGG_FILTER) });

  // ---- wall ring, with the three belt gaps ----------------------------------------------------------------------------------
  const GATES = new Set(['177,74', '179,74', '194,86']);
  for (let x = 170; x <= 194; x++) for (const y of [74, 98]) if (!GATES.has(x + ',' + y)) role(L.add('stone-wall', x, y), 'wall');
  for (let y = 75; y <= 97; y++) for (const x of [170, 194]) if (!GATES.has(x + ',' + y)) role(L.add('stone-wall', x, y), 'wall');

  // ---- lasers (centres (172,76) (182,76) (192,76) (172,86) (192,86) (172,96) (182,97) (188,97): top-left tile is centre - 1) ----------
  const TURRETS = [[172, 76], [182, 76], [192, 76], [172, 87], [192, 86], [172, 96], [182, 97], [188, 97]];
  ids.turrets = TURRETS.map(([cx, cy]) => role(L.add('laser-turret', cx - 1, cy - 1), 'laser').entity_number);

  // ---- the nine chambers ------------------------------------------------------------------------------------------------------
  ids.chambers = {};
  for (const [lin, y] of Object.entries(ROWS)) {
    const dir = DIRECTION[lin], make = (key, recipe) => role(L.add('biochamber', COL[key], y, { direction: key === 'p' ? N : dir, recipe, ...modules() }), key === 'p' ? 'pack' : 'egg', { lineage: lin, key });
    ids.chambers[lin] = { e1: make('e1', 'pentapod-egg').entity_number, e2: make('e2', 'pentapod-egg').entity_number, p: make('p', 'agricultural-science-pack').entity_number };
  }
  const ch = (lin, key) => ids.chambers[lin][key];

  // ---- belts: nutrients (gate (179,74)), bioflux (gate (177,74)), packs (gate (194,86)) -------------------------------------------------
  const nb = (x, y, d) => role(L.belt(x, y, d), 'nutrient-belt');
  const bb = (x, y, d) => role(L.belt(x, y, d), 'bioflux-belt');
  const pb = (x, y, d) => role(L.belt(x, y, d), 'pack-belt');
  ids.nutrientGate = nb(179, 74, S).entity_number; nb(179, 75, W);
  role(L.ug(178, 75, W, 'input'), 'nutrient-belt'); role(L.ug(176, 75, W, 'output'), 'nutrient-belt');
  nb(175, 75, W); nb(174, 75, S); nb(174, 76, S);
  role(L.ug(174, 77, S, 'input'), 'nutrient-belt'); role(L.ug(174, 81, S, 'output'), 'nutrient-belt');
  role(L.add('fast-splitter', 174, 82, { direction: S }), 'nutrient-belt');
  for (let x = 175; x <= 184; x++) nb(x, 83, E);                       // K1: rows of lineage A (south face), B (north face), P_A, P_B
  for (let y = 83; y <= 94; y++) nb(174, y, S);
  for (let x = 174; x <= 184; x++) nb(x, 95, E);                       // K3: lineage C (south face) and P_C
  ids.bioGate = bb(177, 74, S).entity_number; bb(177, 75, S); bb(177, 76, S);
  bb(177, 77, E); role(L.ug(178, 77, E, 'input'), 'bioflux-belt'); role(L.ug(182, 77, E, 'output'), 'bioflux-belt');
  for (let x = 183; x <= 188; x++) bb(x, 77, E);                       // K0: past P_A (underground past the spoilage chest of lineage A)
  for (let y = 77; y <= 88; y++) bb(189, y, S);
  bb(189, 89, W); role(L.ug(188, 89, W, 'input'), 'bioflux-belt'); role(L.ug(186, 89, W, 'output'), 'bioflux-belt');
  bb(185, 89, W); bb(184, 89, W); bb(183, 89, W);                      // K2: past P_B (south face) and P_C (north face)
  for (let y = 80; y <= 86; y++) pb(187, y, S);
  for (let y = 92; y >= 88; y--) pb(187, y, N);
  pb(187, 87, E); role(L.ug(188, 87, E, 'input'), 'pack-belt'); role(L.ug(190, 87, E, 'output'), 'pack-belt');
  pb(191, 87, E); pb(192, 87, E); pb(193, 87, N); pb(193, 86, E);
  ids.packGate = pb(194, 86, E).entity_number;

  // ---- inserters ------------------------------------------------------------------------------------------------------------------
  const lineages = Object.keys(ROWS);
  for (const lin of lineages) {
    const y = ROWS[lin];
    // egg loop between E1 and E2, E2 -> P, both with stack size one
    role(route(eggArm(178, y, W), `${lin}: E1 -> E2`, { sourceEntity: ch(lin, 'e1'), destEntity: ch(lin, 'e2'), egg: true }), 'egg-loop');
    role(route(eggArm(178, y + 2, E), `${lin}: E2 -> E1`, { sourceEntity: ch(lin, 'e2'), destEntity: ch(lin, 'e1'), egg: true }), 'egg-loop');
    role(route(eggArm(182, y + 1, W), `${lin}: E2 -> P`, { sourceEntity: ch(lin, 'e2'), destEntity: ch(lin, 'p'), egg: true }), 'egg-to-pack');
    role(route(L.fast(186, y + 1, W), `${lin}: P -> pack belt`, { sourceEntity: ch(lin, 'p'), destBelt: [187, y + 1] }), 'pack-out');
  }
  // nutrients: two arms per egg chamber, one per pack chamber; the belt row is the one next to the chamber's face that has no pipe
  const nutrientArm = (x, y, side, lin, key, beltTile) => role(route(L.fast(x, y, side), `${lin}: nutrients -> ${key.toUpperCase()}`, { sourceBeltTile: beltTile, destEntity: ch(lin, key), nutrient: true }), 'nutrient-in', { lineage: lin, key });
  for (const lin of lineages) {
    const y = ROWS[lin], face = lin === 'A' ? y + 3 : lin === 'B' ? y - 1 : y + 3, side = lin === 'B' ? N : S, beltY = lin === 'A' ? 83 : lin === 'B' ? 83 : 95;
    for (const dx of [1, 2]) nutrientArm(COL.e1 + dx, face, side, lin, 'e1', [COL.e1 + dx, beltY]);
    for (const dx of [0, 1]) nutrientArm(COL.e2 + dx, face, side, lin, 'e2', [COL.e2 + dx, beltY]);
    nutrientArm(COL.p + 1, face, side, lin, 'p', [COL.p + 1, beltY]);
  }
  // bioflux: one arm per pack chamber
  role(route(L.fast(184, 78, N), 'A: bioflux -> P', { sourceBeltTile: [184, 77], destEntity: ch('A', 'p'), bioflux: true }), 'bioflux-in', { lineage: 'A' });
  role(route(L.fast(184, 88, S), 'B: bioflux -> P', { sourceBeltTile: [184, 89], destEntity: ch('B', 'p'), bioflux: true }), 'bioflux-in', { lineage: 'B' });
  role(route(L.fast(184, 90, N), 'C: bioflux -> P', { sourceBeltTile: [184, 89], destEntity: ch('C', 'p'), bioflux: true }), 'bioflux-in', { lineage: 'C' });


  // ---- spoilage: nutrients idle for five minutes turn to spoilage, which would fill an egg chamber's output slot and the dead-end belt rows.
  // A spoilage-only arm on every egg chamber's belt face puts it on its nutrient row; the row ends in a spoilage arm and a steel chest (never an egg).
  const spoilArm = (x, y, side, lin, key, chestTile) => role(route(L.fast(x, y, side, { ...filters(['spoilage']) }), `${lin}: spoilage ${key.toUpperCase()} -> chest`, { sourceEntity: ch(lin, key), destChestTile: chestTile, spoilage: true }), 'spoilage-out', { lineage: lin, key });
  const spoilChest = (x, y) => role(L.add('steel-chest', x, y), 'spoilage-chest');
  spoilChest(177, 89); spoilChest(179, 89);
  spoilArm(177, 88, N, 'B', 'e1', [177, 89]); spoilArm(179, 88, N, 'B', 'e2', [179, 89]);      // lineage B south face -> the chests between B and C
  spoilArm(177, 90, S, 'C', 'e1', [177, 89]); spoilArm(179, 90, S, 'C', 'e2', [179, 89]);      // lineage C north face -> the same chests
  spoilChest(179, 77); spoilArm(179, 78, S, 'A', 'e2', [179, 77]);                              // lineage A north face -> chest in the north row (bioflux runs under it)
  const sink = (x, y, label) => { role(L.add('steel-chest', x + 1, y), 'spoilage-chest'); role(route(L.fast(x, y, W, { ...filters(['spoilage']) }), label, { sourceBeltTile: [x - 1, y], destChestTile: [x + 1, y], spoilage: true }), 'spoilage-sink'); };
  sink(185, 83, 'nutrient row north: spoilage -> chest'); sink(185, 95, 'nutrient row south: spoilage -> chest');

  // ---- egg burner: boiler and one steam engine west of lineage A, fed by a filter arm from A's E1 ------------------------------------
  role(L.add('boiler', 171, 78, { direction: S }), 'boiler'); role(L.pipe(172, 80), 'pipe'); role(L.add('steam-engine', 171, 81, { direction: N }), 'steam-engine');
  ids.burnerArm = role(route(eggArm(174, 79, E), 'A: E1 -> egg burner (boiler)', { sourceEntity: ch('A', 'e1'), destEntity: L.at(171, 78).entity_number, egg: true, burner: true }), 'egg-burner').entity_number;

  role(L.add('steel-chest', 173, 80), 'spoilage-chest');
  role(route(L.fast(174, 80, E, { ...filters(['spoilage']) }), 'A: spoilage E1 -> chest', { sourceEntity: ch('A', 'e1'), destChestTile: [173, 80], spoilage: true }), 'spoilage-out', { lineage: 'A', key: 'e1' });

  // ---- water: tank, barrel station, pipes (chambers take water at the face the chamber direction points to) -------------------------------
  const pipe = (x, y) => role(L.pipe(x, y), 'pipe');
  const ptg = (x, y, open) => role(L.add('pipe-to-ground', x, y, { direction: open }), 'pipe');
  for (let x = 174; x <= 177; x++) pipe(x, 78);                                   // lineage A, north face, and the boiler's water end at (174,78)
  ptg(178, 78, W); ptg(180, 78, E); pipe(181, 78);                                // under the spoilage arm at (179,78)
  pipe(175, 88); pipe(175, 89); pipe(175, 90); pipe(181, 88); pipe(181, 89); pipe(181, 90); pipe(182, 90);   // lineage B south face, lineage C north face: the west pair and the east pair of egg chambers
  ptg(180, 89, E); ptg(176, 89, W);                                               // the east pair feeds the west pair under the two spoilage chests
  ptg(183, 90, W); ptg(190, 90, E);                                               // water to B and C: underground under the pack belt column and P arms
  ptg(182, 78, W); ptg(190, 78, E); pipe(191, 78);                                // water to A
  ids.tank = role(L.add('storage-tank', 191, 79), 'tank').entity_number;
  pipe(193, 82); pipe(193, 83); pipe(193, 84); ptg(193, 85, N); ptg(193, 88, S);  // down the east edge under the pack exit belt
  pipe(193, 89); pipe(192, 89); pipe(191, 89); pipe(191, 90); pipe(192, 90);
  ids.unbarrel = role(L.add('assembling-machine-3', 191, 91, { direction: S, recipe: 'empty-water-barrel' }), 'unbarrel').entity_number;
  const stockChest = x => role(L.add('steel-chest', x, 95), 'barrel-chest');
  for (const x of [191, 192, 193]) { stockChest(x); role(route(L.fast(x, 94, S), `barrel chest ${x} -> unbarreler`, { sourceChestTile: [x, 95], destEntity: ids.unbarrel, barrel: true }), 'barrel-in'); }
  role(route(L.fast(190, 92, E), 'unbarreler -> return chest 1', { sourceEntity: ids.unbarrel, destChestTile: [189, 92], barrel: true }), 'barrel-out');
  role(L.add('steel-chest', 189, 92), 'return-chest'); role(route(L.fast(189, 93, N), 'return chest 1 -> 2', { sourceChestTile: [189, 92], destChestTile: [189, 94], barrel: true }), 'barrel-out');
  role(L.add('steel-chest', 189, 94), 'return-chest'); role(route(L.fast(189, 95, N), 'return chest 2 -> 3', { sourceChestTile: [189, 94], destChestTile: [189, 96], barrel: true }), 'barrel-out');
  role(L.add('steel-chest', 189, 96), 'return-chest');

  // ---- power (the entry is the substation at (183,75); the one at (175,76) reaches the north-west laser and the burner arm) ----
  ids.poles = [];
  for (const [x, y] of [[183, 75], [172, 88], [172, 92], [190, 82], [190, 96], [175, 76]]) ids.poles.push(role(L.add('substation', x, y), 'substation').entity_number);
  ids.entry = ids.poles[0];
  L.wires = L.wires || [];
  for (const [a, b] of [[0, 3], [0, 5], [0, 1], [1, 2], [3, 4]]) L.wires.push([ids.poles[a], 5, ids.poles[b], 5]);   // copper: entry to the east, the north-west, the west; west pair; east pair
  // ---- panels (every port, every pack output, the power entry) ------------------------------------------------------------------------
  ids.panels = {
    bioflux: L.panel(178, 76, `IN: bioflux ${f1(z.perMinute.bioflux)}/min`, 'bioflux').entity_number,
    nutrients: L.panel(180, 76, `IN: nutrients ${f1(z.perMinute.nutrients)}/min`, 'nutrients').entity_number,
    packs: L.panel(192, 88, `OUT: agricultural-science-pack ${f1(z.perMinute['agricultural-science-pack'])}/min`, 'agricultural-science-pack').entity_number,
    power: L.panel(185, 76, 'POWER: connect substation', 'substation').entity_number,
    packA: L.panel(188, 80, `OUT: agricultural-science-pack ${f1(z.perChamber.pack.packs)}/min`, 'agricultural-science-pack').entity_number,
    packB: L.panel(188, 86, `OUT: agricultural-science-pack ${f1(z.perChamber.pack.packs)}/min`, 'agricultural-science-pack').entity_number,
    packC: L.panel(188, 92, `OUT: agricultural-science-pack ${f1(z.perChamber.pack.packs)}/min`, 'agricultural-science-pack').entity_number,
  };
  return { L, roles, routes, ids };
}
