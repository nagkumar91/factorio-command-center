// Tile layout of the egg cell, revision 6 (absolute world tiles; x east, y south): yard x170-194, y74-98, a closed stone wall ring on that outline.
// No belts. Every hand-off is a chest: robots fill requester chests (nutrients, bioflux), packs leave through passive provider chests, spoilage too.
// A pure function of nothing but the numbers below; design.mjs turns it into the blueprint, manifest and ports.
import { Layout, N, E, S, W, filters } from './lib.mjs';

export const MODULES = ['productivity-module-2', 'productivity-module-2', 'productivity-module-2', 'productivity-module-2'];
export const EGG_FILTER = ['pentapod-egg'];
export const PACK = 'agricultural-science-pack';
export const PK_BAR = 3;                      // slots of a pack chest (3 x 200 = 600 packs = 30 minutes of one pack chamber, half of the 60 minute shelf life)
// Chamber top-left tiles (the brief's centres minus 1.5) and directions (the direction fixes the one tile where a pipe feeds the chamber).
export const CHAMBERS = {
  A: { e1: [176, 79, E], e2: [176, 83, E], p: [180, 83, N] },
  B: { e1: [184, 79, W], e2: [184, 83, W], p: [188, 83, N] },
  C: { e1: [176, 88, W], e2: [180, 88, E], p: [184, 88, N] },
};
export const LASERS = [[172, 76], [192, 76], [172, 96], [192, 96], [172, 86], [192, 86], [182, 76], [182, 96]];   // centres, exactly the brief's eight
export const SUBSTATIONS = { entry: [173, 75], centre: [180, 79], south: [181, 93], west: [173, 89], east: [192, 81], southEast: [190, 92], southWest: [173, 94], northEast: [192, 87] };

const modules = () => ({ items: [{ id: { name: MODULES[0], quality: 'normal' }, items: { in_inventory: MODULES.map((_, i) => ({ inventory: 52, stack: i, count: 1 })) } }] });
const request = (name, count) => ({ sections: [{ index: 1, filters: [{ index: 1, type: 'item', name, quality: 'normal', comparator: '=', count }] }] });

export function buildLayout(z) {
  const L = new Layout(), roles = new Map(), routes = [], ids = { crates: {}, chests: [] };
  const role = (e, r, extra = {}) => { roles.set(e.entity_number, { role: r, ...extra }); return e; };
  const route = (e, label, extra = {}) => { routes.push({ inserter: e.entity_number, label, ...(/^[ABC]:/.test(label) ? { lineage: label[0] } : {}), ...extra }); return e; };
  const eggArm = (x, y, side) => L.fast(x, y, side, { override_stack_size: 1, ...filters(EGG_FILTER) });
  const req = z.requests;

  // ---- wall ring: closed (no gate: robots fly over it, nothing else crosses it) ------------------------------------------------
  for (let x = 170; x <= 194; x++) for (const y of [74, 98]) role(L.add('stone-wall', x, y), 'wall');
  for (let y = 75; y <= 97; y++) for (const x of [170, 194]) role(L.add('stone-wall', x, y), 'wall');

  // ---- lasers (centre minus 1 is the top-left tile of the 2 x 2) ---------------------------------------------------------------
  ids.turrets = LASERS.map(([cx, cy]) => role(L.add('laser-turret', cx - 1, cy - 1), 'laser').entity_number);

  // ---- the nine chambers -----------------------------------------------------------------------------------------------------
  ids.chambers = {};
  for (const [lin, set] of Object.entries(CHAMBERS)) {
    const make = (key, recipe) => role(L.add('biochamber', set[key][0], set[key][1], { direction: set[key][2], recipe, ...modules() }), key === 'p' ? 'pack' : 'egg', { lineage: lin, key });
    ids.chambers[lin] = { e1: make('e1', 'pentapod-egg').entity_number, e2: make('e2', 'pentapod-egg').entity_number, p: make('p', PACK).entity_number };
  }
  const ch = (lin, key) => ids.chambers[lin][key];

  // ---- egg loops and E2 -> P arms (direct, stack size one, egg filter) ---------------------------------------------------------
  role(route(eggArm(176, 82, N), 'A: E1 -> E2', { sourceEntity: ch('A', 'e1'), destEntity: ch('A', 'e2'), egg: true }), 'egg-loop');
  role(route(eggArm(178, 82, S), 'A: E2 -> E1', { sourceEntity: ch('A', 'e2'), destEntity: ch('A', 'e1'), egg: true }), 'egg-loop');
  role(route(eggArm(184, 82, N), 'B: E1 -> E2', { sourceEntity: ch('B', 'e1'), destEntity: ch('B', 'e2'), egg: true }), 'egg-loop');
  role(route(eggArm(186, 82, S), 'B: E2 -> E1', { sourceEntity: ch('B', 'e2'), destEntity: ch('B', 'e1'), egg: true }), 'egg-loop');
  role(route(eggArm(179, 89, W), 'C: E1 -> E2', { sourceEntity: ch('C', 'e1'), destEntity: ch('C', 'e2'), egg: true }), 'egg-loop');
  role(route(eggArm(179, 90, E), 'C: E2 -> E1', { sourceEntity: ch('C', 'e2'), destEntity: ch('C', 'e1'), egg: true }), 'egg-loop');
  role(route(eggArm(179, 84, W), 'A: E2 -> P', { sourceEntity: ch('A', 'e2'), destEntity: ch('A', 'p'), egg: true }), 'egg-to-pack');
  role(route(eggArm(187, 84, W), 'B: E2 -> P', { sourceEntity: ch('B', 'e2'), destEntity: ch('B', 'p'), egg: true }), 'egg-to-pack');
  role(route(eggArm(183, 89, W), 'C: E2 -> P', { sourceEntity: ch('C', 'e2'), destEntity: ch('C', 'p'), egg: true }), 'egg-to-pack');

  // ---- crates: requesters (nutrients, bioflux), pack chests (passive provider, cap 600), spoilage chests (passive provider), overflow chests (plain) --
  const crate = (name, x, y, extra, r, info) => { const e = role(L.add(name, x, y, extra), r, info); ids.chests.push(e.entity_number); return e; };
  // an egg chamber's feeding face: two nutrient arms (chest -> chamber) and one spoilage arm (chamber -> provider chest), 3 tiles of one side
  const eggFace = (lin, key, side, x0, yArm, yChest) => {
    const nutrientSide = side === 'north' ? N : S, spoilSide = side === 'north' ? S : N;
    for (const dx of [0, 1]) {
      const c = crate('requester-chest', x0 + dx, yChest, { request_filters: request('nutrients', req.eggNutrientsPerChest) }, 'nutrient-request', { lineage: lin, key, item: 'nutrients', request: req.eggNutrientsPerChest });
      role(route(L.fast(x0 + dx, yArm, nutrientSide), `${lin}: nutrients -> ${key.toUpperCase()} (${dx + 1})`, { sourceChest: c.entity_number, destEntity: ch(lin, key), nutrient: true }), 'nutrient-in', { lineage: lin, key });
    }
    const sp = crate('passive-provider-chest', x0 + 2, yChest, {}, 'spoilage-chest', { lineage: lin, key, item: 'spoilage' });
    role(route(L.fast(x0 + 2, yArm, spoilSide, { ...filters(['spoilage']) }), `${lin}: spoilage ${key.toUpperCase()} -> chest`, { sourceEntity: ch(lin, key), destChest: sp.entity_number, spoilage: true }), 'spoilage-out', { lineage: lin, key });
  };
  eggFace('A', 'e1', 'north', 176, 78, 77);
  eggFace('A', 'e2', 'south', 176, 86, 87);
  eggFace('B', 'e1', 'north', 184, 78, 77);
  eggFace('B', 'e2', 'south', 184, 86, 87);
  eggFace('C', 'e1', 'south', 176, 91, 92);
  eggFace('C', 'e2', 'south', 180, 91, 92);
  // a pack chamber: nutrient fuel arm, bioflux arm, pack arm (filter: packs) into the pack chest, overflow arm (filter: packs) into a plain chest
  const packFace = (lin, x0, yArm, yChest, side) => {
    const into = side === 'north' ? N : S, out = side === 'north' ? S : N;
    const n = crate('requester-chest', x0, yChest, { request_filters: request('nutrients', req.packNutrients) }, 'nutrient-request', { lineage: lin, key: 'p', item: 'nutrients', request: req.packNutrients });
    role(route(L.fast(x0, yArm, into), `${lin}: nutrients -> P`, { sourceChest: n.entity_number, destEntity: ch(lin, 'p'), nutrient: true }), 'nutrient-in', { lineage: lin, key: 'p' });
    const b = crate('requester-chest', x0 + 1, yChest, { request_filters: request('bioflux', req.bioflux) }, 'bioflux-request', { lineage: lin, key: 'p', item: 'bioflux', request: req.bioflux });
    role(route(L.fast(x0 + 1, yArm, into), `${lin}: bioflux -> P`, { sourceChest: b.entity_number, destEntity: ch(lin, 'p'), bioflux: true }), 'bioflux-in', { lineage: lin, key: 'p' });
    const k = crate('passive-provider-chest', x0 + 2, yChest, { bar: PK_BAR }, 'pack-chest', { lineage: lin, item: PACK, cap: PK_BAR * z.packStack });
    role(route(L.fast(x0 + 2, yArm, out, { ...filters([PACK]) }), `${lin}: P -> pack chest`, { sourceEntity: ch(lin, 'p'), destChest: k.entity_number, pack: true }), 'pack-out', { lineage: lin });
    ids.crates['PK_' + lin] = k.entity_number; ids.crates['RQ_N_' + lin + 'P'] = n.entity_number; ids.crates['RQ_B_' + lin] = b.entity_number;
  };
  // pack chambers also get a spoilage arm (fuel nutrients idle for five minutes turn to spoilage, which fills the chamber's one output slot)
  const packSpoil = (lin, ax, ay, side, cx, cy) => {
    const sp = crate('passive-provider-chest', cx, cy, {}, 'spoilage-chest', { lineage: lin, key: 'p', item: 'spoilage' });
    role(route(L.fast(ax, ay, side, { ...filters(['spoilage']) }), `${lin}: spoilage P -> chest`, { sourceEntity: ch(lin, 'p'), destChest: sp.entity_number, spoilage: true }), 'spoilage-out', { lineage: lin, key: 'p' });
  };
  packFace('A', 180, 82, 81, 'north');
  packFace('B', 188, 86, 87, 'south');
  packFace('C', 184, 91, 92, 'south');
  // overflow: while the pack chest is full the pack chamber keeps crafting into a plain steel chest (nothing is ever taken from it by robots)
  const overflow = (lin, ax, ay, side, cx, cy) => {
    const ov = crate('steel-chest', cx, cy, {}, 'overflow-chest', { lineage: lin, item: PACK });
    role(route(L.fast(ax, ay, side, { ...filters([PACK]) }), `${lin}: P -> overflow chest (pack chest full)`, { sourceEntity: ch(lin, 'p'), destChest: ov.entity_number, pack: true, overflow: true }), 'overflow-out', { lineage: lin });
    ids.crates['OV_' + lin] = ov.entity_number;
  };
  packSpoil('A', 182, 86, N, 182, 87); packSpoil('B', 191, 83, W, 192, 83); packSpoil('C', 187, 88, W, 188, 88);
  overflow('A', 181, 86, N, 181, 87);
  overflow('B', 191, 84, W, 192, 84);
  overflow('C', 187, 89, W, 188, 89);

  // ---- egg burner: boiler and one steam engine west of lineage A, fed by a filter arm from A's E2 ------------------------------------
  ids.boiler = role(L.add('boiler', 172, 83, { direction: N }), 'boiler').entity_number;
  ids.engine = role(L.add('steam-engine', 172, 78, { direction: N }), 'steam-engine').entity_number;
  ids.burnerArm = role(route(eggArm(175, 83, E), 'A: E2 -> egg burner (boiler)', { sourceEntity: ch('A', 'e2'), destEntity: ids.boiler, egg: true, burner: true }), 'egg-burner').entity_number;

  // ---- water: one network; pipes only on tiles the chambers' one active water point and the other water entities need ----------------------------
  const pipe = (x, y) => role(L.pipe(x, y), 'pipe');
  const ptg = (x, y, open) => role(L.add('pipe-to-ground', x, y, { direction: open }), 'pipe');
  for (let y = 78; y <= 83; y++) pipe(179, y);                                    // A E1 (179,79) and A E2 (179,83)
  for (let x = 180; x <= 182; x++) pipe(x, 78);
  for (let y = 76; y <= 88; y++) pipe(183, y);                                    // B E1 (183,81), B E2 (183,85), C E2 (183,88); (183,78) joins row 78
  for (let x = 184; x <= 187; x++) pipe(x, 76);
  for (let y = 77; y <= 80; y++) pipe(187, y);                                    // water station: AM3 output (187,78), tank (187,80)
  for (let y = 86; y <= 90; y++) pipe(175, y);                                    // C E1 (175,90), up the west column
  ptg(175, 85, S); ptg(175, 82, N);                                               // under the burner arm (175,83) and A E2's west face to the north strip
  for (let y = 78; y <= 81; y++) pipe(175, y);
  for (let y = 77; y <= 84; y++) pipe(171, y);                                    // egg burner: the boiler's west water end (171,84) up to the north strip
  ptg(172, 77, W); ptg(174, 77, E);                                               // under the engine's steam end (173,77)
  pipe(175, 77); for (let x = 175; x <= 178; x++) pipe(x, 76); pipe(179, 76); pipe(179, 77);
  // water station: AM3 unbarreler (water out at its west face), 25,000 tank, 3 barrel chests (stock), 3 return chests (empties)
  ids.unbarrel = role(L.add('assembling-machine-3', 188, 77, { direction: E, recipe: 'empty-water-barrel' }), 'unbarrel').entity_number;
  ids.tank = role(L.add('storage-tank', 188, 80), 'tank').entity_number;
  ids.barrelChests = [];
  for (const x of [188, 189, 190]) {
    const c = crate('steel-chest', x, 75, {}, 'barrel-chest', { item: 'water-barrel' }); ids.barrelChests.push(c.entity_number);
    role(route(L.fast(x, 76, N), `barrel chest ${x} -> unbarreler`, { sourceChest: c.entity_number, destEntity: ids.unbarrel, barrel: true }), 'barrel-in');
  }
  ids.returnChests = [];
  for (const y of [77, 78, 79]) {
    const c = crate('steel-chest', 192, y, {}, 'return-chest', { item: 'empty-barrel' }); ids.returnChests.push(c.entity_number);
    role(route(L.fast(191, y, W), `unbarreler -> return chest ${y - 76}`, { sourceEntity: ids.unbarrel, destChest: c.entity_number, barrel: true }), 'barrel-out');
  }

  // ---- power: substations (the entry is the one at the north-west) ---------------------------------------------------------------------
  ids.poles = [];
  for (const [k, [x, y]] of Object.entries(SUBSTATIONS)) { const e = role(L.add('substation', x, y), 'substation', { place: k }); ids.poles.push(e.entity_number); if (k === 'entry') ids.entry = e.entity_number; }
  L.wires = L.wires || [];
  for (const [a, b] of [[0, 1], [1, 2], [1, 3], [1, 4], [4, 7], [7, 5], [3, 6]]) L.wires.push([ids.poles[a], 5, ids.poles[b], 5]);   // copper: entry to the centre; the centre to the south, west and east; east to north-east to south-east; west to south-west
  return { L, roles, routes, ids };
}
