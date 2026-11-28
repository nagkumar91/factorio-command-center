// Layout of the Vulcanus turbo belt blueprint (Factorio 2.1.25, Space Age): turbo transport belts, turbo underground belts and turbo splitters
// from lava (pipe), tungsten ore, calcite, iron, copper and plastic (belts) and lubricant and sulfuric acid (barrels). A pure function of the
// pinned prototypes and the fluid-slot table; generate.mjs writes the published files, audit.mjs re-checks them from the decoded string.
//
// Rows, north to south (tile y; x east). Every machine hangs from the ring: the ring is one closed clockwise loop of red belt, two rows tall
// (row 0 eastbound, row 1 westbound), and every machine reaches it with its arms.
//   -7        lubricant pipe row (north band) with drops to the three express makers and the barrel emptier
//   -6..-2    north band: the three chains fast -> express -> turbo (a belt chain, an underground chain, a splitter chain), the lubricant barrel
//             emptier, the three product chests with their collector arms, the waste exit. Assembling machines 3 stand on rows -4..-2, foundries
//             on rows -6..-2.
//   -1        arms between the north band and the ring (the entrances lift onto the ring here)
//    0, 1     the ring
//    2        arms between the ring and the south band
//    3..7     south band: lava foundry (molten iron), gear foundry, two tungsten plate foundries, then assembling machines 3
//    8        molten iron pipe row (west), lava pipe at row 4 on the west edge
// Every arm that puts an item on the ring works only while the ring holds fewer than that item's cap (one belt reads the whole ring).
// Hand-offs that carry a lot (cable into the circuit machine) or that are one-to-one (fast -> express -> turbo) never ride the ring.
import assert from 'node:assert/strict';
import { N, E, S, W, HAND } from '../vulcanus-circuits/lib.mjs';
import { box, intersects } from '../requested-malls/blue-tier-mall/lib.mjs';

export const ID = 'vulcanus-turbo';
export const PRODUCTS = ['turbo-transport-belt', 'turbo-underground-belt', 'turbo-splitter'];
// Product caps (items) written in the one constant combinator. One stack each by default; the chests are limited to 10 slots as a ceiling.
export const DEFAULT_CAPS = Object.freeze({ 'turbo-transport-belt': 100, 'turbo-underground-belt': 50, 'turbo-splitter': 50 });
export const CHEST_SLOTS = 10;
// What the design is sized for, products a minute. Default of the request was 10 / 5 / 5; tungsten plates (5, 20 and 15 per product), advanced
// circuits (14 per splitter) and cable decide the size, see sizing().
export const TARGET = Object.freeze({ 'turbo-transport-belt': 7, 'turbo-underground-belt': 1, 'turbo-splitter': 1 });
// Ring stock caps: an arm that adds an item to the ring works only while the ring holds fewer than this (items in transit are counted).
export const RING_CAPS = Object.freeze({
  'iron-plate': 36, 'copper-plate': 56, 'plastic-bar': 10, 'tungsten-ore': 64, calcite: 4, 'lubricant-barrel': 6, 'sulfuric-acid-barrel': 3,
  'iron-gear-wheel': 40, 'tungsten-plate': 30, 'transport-belt': 10, 'underground-belt': 6, splitter: 4, 'copper-cable': 14, 'electronic-circuit': 24,
  'advanced-circuit': 12, 'processing-unit': 4, 'turbo-transport-belt': 3, 'turbo-underground-belt': 3, 'turbo-splitter': 3, barrel: 6,
});
const RING_EAST = 69;
const EACH = { type: 'virtual', name: 'signal-each' };
const SIZE = { foundry: [5, 5], 'assembling-machine-3': [3, 3], substation: [2, 2] };
const COMBINATORS = ['arithmetic-combinator', 'constant-combinator'];
const sizeOf = (name, direction = 0) => (name === 'arithmetic-combinator' ? ((direction % 8 === 0) ? [1, 2] : [2, 1]) : SIZE[name] || [1, 1]);
const whitelist = names => ({ use_filters: true, filter_mode: 'whitelist', filters: names.map((name, i) => ({ index: i + 1, name, quality: 'normal', comparator: '=' })) });
const itemSignal = name => ({ type: 'item', name, quality: 'normal' });

// ---- sizing: the arithmetic of the recipes, from the pinned prototypes ---------------------------------------------------------
// Walks the recipe tree for the target products and returns, per minute: crafts of every recipe, raw draw, by-products and the use of
// every machine. Foundry recipes that allow productivity make 50% more (the foundry's built-in bonus).
export function sizing(p, target = TARGET) {
  const crafts = {}, raw = {}, byproduct = {}, prod = 1 + p.entities.foundry.effect_receiver.base_effect.productivity;
  const make = { // item -> [recipe, machine]
    'turbo-transport-belt': ['turbo-transport-belt', 'foundry'], 'turbo-underground-belt': ['turbo-underground-belt', 'foundry'], 'turbo-splitter': ['turbo-splitter', 'foundry'],
    'express-transport-belt': ['express-transport-belt', 'assembling-machine-3'], 'express-underground-belt': ['express-underground-belt', 'assembling-machine-3'], 'express-splitter': ['express-splitter', 'assembling-machine-3'],
    'fast-transport-belt': ['fast-transport-belt', 'assembling-machine-3'], 'fast-underground-belt': ['fast-underground-belt', 'assembling-machine-3'], 'fast-splitter': ['fast-splitter', 'assembling-machine-3'],
    'transport-belt': ['transport-belt', 'assembling-machine-3'], 'underground-belt': ['underground-belt', 'assembling-machine-3'], splitter: ['splitter', 'assembling-machine-3'],
    'electronic-circuit': ['electronic-circuit', 'assembling-machine-3'], 'advanced-circuit': ['advanced-circuit', 'assembling-machine-3'], 'processing-unit': ['processing-unit', 'assembling-machine-3'],
    'copper-cable': ['copper-cable', 'assembling-machine-3'], 'iron-gear-wheel': ['casting-iron-gear-wheel', 'foundry'], 'tungsten-plate': ['tungsten-plate', 'foundry'], 'molten-iron': ['molten-iron-from-lava', 'foundry'],
  };
  const RAW = new Set(['iron-plate', 'copper-plate', 'plastic-bar', 'tungsten-ore', 'calcite', 'lava', 'lubricant', 'sulfuric-acid']);
  const walk = (item, qty) => {
    if (RAW.has(item)) { raw[item] = (raw[item] || 0) + qty; return; }
    const [name, machine] = make[item], r = p.recipes[name];
    const per = r.results.find(v => v.name === item).amount * (machine === 'foundry' && r.allow_productivity ? prod : 1), c = qty / per;
    crafts[name] = (crafts[name] || 0) + c;
    for (const v of r.results) if (v.name !== item) byproduct[v.name] = (byproduct[v.name] || 0) + v.amount * c * (r.allow_productivity ? prod : 1);
    for (const v of r.ingredients) walk(v.name, v.amount * c);
  };
  for (const [item, rate] of Object.entries(target)) walk(item, rate);
  const speed = m => p.entities[m].crafting_speed;
  const utilisation = Object.fromEntries(Object.entries(crafts).map(([name, c]) => {
    const machine = make[Object.keys(make).find(k => make[k][0] === name)][1], r = p.recipes[name];
    return [name, { crafts: c, perMachine: 60 * speed(machine) / r.energy_required, machine }];
  }));
  return { target, crafts, raw, byproduct, utilisation, prod };
}
// What each entrance and exit carries a minute at the target (barrels: one barrel holds 50 fluid).
export function figures(p, z) {
  const fluidPerBarrel = p.recipes['empty-lubricant-barrel'].results.find(v => v.type === 'fluid').amount;
  return {
    lava: z.raw.lava, 'tungsten-ore': z.raw['tungsten-ore'], calcite: z.raw.calcite, 'iron-plate': z.raw['iron-plate'], 'copper-plate': z.raw['copper-plate'], 'plastic-bar': z.raw['plastic-bar'],
    'lubricant-barrel': z.raw.lubricant / fluidPerBarrel, 'sulfuric-acid-barrel': z.raw['sulfuric-acid'] / fluidPerBarrel, stone: z.byproduct.stone, barrel: (z.raw.lubricant + z.raw['sulfuric-acid']) / fluidPerBarrel,
  };
}

export function design(p, slots, options = {}) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const caps = { ...DEFAULT_CAPS, ...(options.caps || {}) }, ringCaps = { ...RING_CAPS, ...(options.ringCaps || {}) };
  const z = sizing(p), fig = figures(p, z), rate = v => Math.round(v * 10) / 10;
  const entities = [], occupied = new Map(), info = { machines: [], arms: [], panels: [], ports: [] };
  const E_ = (name, x, y, extra = {}) => {
    const [w, h] = sizeOf(name, extra.direction);
    const e = { entity_number: entities.length + 1, name, position: { x: x + w / 2, y: y + h / 2 }, ...extra };
    if (!e.direction) delete e.direction;
    Object.defineProperty(e, 'tile', { value: { x, y, w, h }, enumerable: false });
    for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) {
      const k = `${x + u},${y + v}`;
      if (occupied.has(k)) throw new Error(`${name} at ${x},${y} collides with ${occupied.get(k).name} #${occupied.get(k).entity_number} at ${k}`);
      occupied.set(k, e);
    }
    entities.push(e); return e;
  };
  const free = (x, y, w = 1, h = 1) => { for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) if (occupied.has(`${x + u},${y + v}`)) return false; return true; };
  // ---- nets: members are joined by a spanning tree at the end. RED carries the ring contents to every arm that adds to the ring; the caps net
  // reads the three chests (red) into one negating combinator whose output (green) joins the constant combinator and the three collectors.
  const nets = new Map();
  const join = (net, connector, e) => { if (!nets.has(net)) nets.set(net, []); nets.get(net).push({ e, connector }); return e; };

  // ---- the ring ----
  const ring = [];
  const rb = (x, y, d) => { const b = E_('fast-transport-belt', x, y, { direction: d }); ring.push(b); return b; };
  for (let x = 0; x < RING_EAST; x++) rb(x, 0, E);
  rb(RING_EAST, 0, S); rb(RING_EAST, 1, W);
  for (let x = RING_EAST - 1; x >= 1; x--) rb(x, 1, W);
  rb(0, 1, N);
  const reader = ring.find(b => b.position.x === 29.5 && b.position.y === 1.5);
  reader.control_behavior = { circuit_read_hand_contents: true, circuit_contents_read_mode: 2 };
  join('RING', 1, reader);

  // ---- helpers: machines, arms, panels ----
  const machines = {};
  const machine = (key, name, recipe, x, y, direction, role) => {
    const e = E_(name, x, y, { ...(direction ? { direction } : {}), recipe });
    machines[key] = e; info.machines.push({ key, entity: e.entity_number, name, recipe, role, tile: { x, y } }); return e;
  };
  // An arm's direction is the side it picks up from; it drops on the opposite side. `cap` makes it a ring feeder (works while the ring holds fewer).
  function arm(kind, x, y, from, role, items, o = {}) {
    const e = E_(kind, x, y, { direction: from, override_stack_size: HAND[kind], ...(items ? whitelist(items) : {}) });
    const cb = {};
    if (o.cap) { cb.circuit_enabled = true; cb.circuit_condition = { first_signal: itemSignal(o.cap), comparator: '<', constant: ringCaps[o.cap] }; join('RING', 1, e); }
    if (o.collects) { cb.circuit_enabled = true; cb.circuit_condition = { first_signal: itemSignal(o.collects), comparator: '>', constant: 0 }; join('CAPS', 2, e); }
    if (Object.keys(cb).length) e.control_behavior = cb;
    info.arms.push({ entity: e.entity_number, kind, role, ...(items ? { items } : {}), ...(o.cap ? { ringCap: o.cap, limit: ringCaps[o.cap] } : {}), ...(o.collects ? { collects: o.collects } : {}), ...(o.from ? { from: o.from } : {}), ...(o.to ? { to: o.to } : {}) });
    return e;
  }
  const panel = (x, y, text, name, type = 'item') => { const e = E_('display-panel', x, y, { text, always_show: true, icon: { type, name } }); info.panels.push({ entity: e.entity_number, text }); return e; };
  // ring access: `up` arms stand on the north side (row -1 pick/drop on ring row 0), `down` arms on the south side (row 2, ring row 1)
  const ringIn = (side, kind, x, who, items) => arm(kind, x, side === 'north' ? -1 : 2, side === 'north' ? S : N, `ring -> ${who}`, items, { to: who });
  const ringOut = (side, kind, x, who, item, cap) => arm(kind, x, side === 'north' ? -1 : 2, side === 'north' ? N : S, `${who} -> ring`, [item], { cap: cap || item, from: who });

  // ======================================================================= NORTH BAND
  // chain: fast -> express -> turbo, one-to-one hand-offs between neighbours (arm in the gap, picking from the west, dropping east)
  const FOUNDRY_TOP = -6, AM_TOP = -4;
  const lubeColumns = [];   // x of each express maker's pipe drop
  // Chain order west to east is the order of priority for the shared tungsten plates, gears and circuits that arrive on the ring from the west:
  // splitter first (the scarcest, by far the most circuits), then the underground belt, then the belt (cheap, fast, and the one most likely to be taken in bulk).
  const CHAINS = [
    { key: 'sp', product: 'turbo-splitter', express: 'express-splitter', fast: 'fast-splitter', x0: 2, fastIn: ['iron-gear-wheel', 'splitter', 'electronic-circuit'], expressIn: ['iron-gear-wheel', 'advanced-circuit'], turboIn: ['tungsten-plate', 'processing-unit'] },
    { key: 'ug', product: 'turbo-underground-belt', express: 'express-underground-belt', fast: 'fast-underground-belt', x0: 16, fastIn: ['iron-gear-wheel', 'underground-belt'], expressIn: ['iron-gear-wheel'], turboIn: ['tungsten-plate'] },
    { key: 'bl', product: 'turbo-transport-belt', express: 'express-transport-belt', fast: 'fast-transport-belt', x0: 30, fastIn: ['iron-gear-wheel', 'transport-belt'], expressIn: ['iron-gear-wheel'], turboIn: ['tungsten-plate'] },
  ];
  for (const c of CHAINS) {
    const { x0 } = c;
    const F = machine('F' + c.key, 'assembling-machine-3', c.fast, x0, AM_TOP, 0, `${c.fast} maker`);
    const X = machine('E' + c.key, 'assembling-machine-3', c.express, x0 + 4, AM_TOP, 0, `${c.express} maker`);
    const T = machine('T' + c.key, 'foundry', c.product, x0 + 8, FOUNDRY_TOP, S, `${c.product} foundry`);
    arm('fast-inserter', x0 + 3, -3, W, `${c.fast} maker -> ${c.express} maker`, null, { from: F.entity_number, to: X.entity_number });
    arm('fast-inserter', x0 + 7, -3, W, `${c.express} maker -> ${c.product} foundry`, null, { from: X.entity_number, to: T.entity_number });
    lubeColumns.push(x0 + 5);
    ringIn('north', 'fast-inserter', x0, 'F' + c.key, c.fastIn);
    ringIn('north', 'fast-inserter', x0 + 4, 'E' + c.key, c.expressIn);
    ringIn('north', 'fast-inserter', x0 + 8, 'T' + c.key, c.turboIn);
    // the product leaves on the ring (at most 3 of each); a collector takes it into its chest
    ringOut('north', 'fast-inserter', x0 + 12, 'T' + c.key, c.product);
  }
  // east of the chains: the lubricant barrel emptier (its fluid output faces north)
  const UBL = machine('UbL', 'assembling-machine-3', 'empty-lubricant-barrel', 44, AM_TOP, S, 'lubricant barrel emptier');
  ringIn('north', 'fast-inserter', 44, 'UbL', ['lubricant-barrel']);
  ringOut('north', 'fast-inserter', 46, 'UbL', 'barrel', 'barrel');
  // lubricant pipe row: x 7..45 on row -7, drops to the express makers (their port is on row -5) and the emptier
  const lube = [];
  const pipe = (x, y, into) => { const e = E_('pipe', x, y); into.push(e); return e; };
  for (let x = 7; x <= 45; x++) pipe(x, -7, lube);
  for (const x of [...lubeColumns, 45]) { pipe(x, -6, lube); pipe(x, -5, lube); }

  // product chests: collector arm on row -1 picks from the ring and drops north into its chest on row -2
  const chests = {};
  PRODUCTS.forEach((item, i) => {
    const x = 48 + i;
    chests[item] = E_('passive-provider-chest', x, -2, { bar: CHEST_SLOTS });
    join('CHESTS', 1, chests[item]);
    arm('fast-inserter', x, -1, S, `ring -> ${item} chest`, [item], { collects: item, to: chests[item].entity_number });
  });
  // caps: one constant combinator, one negating combinator (chest contents x -1), their outputs on one green net with the collectors
  const capsComb = E_('constant-combinator', 50, -4, { control_behavior: { sections: { sections: [{ index: 1, filters: PRODUCTS.map((n, i) => ({ index: i + 1, name: n, quality: 'normal', comparator: '=', count: caps[n] })) }] } } });
  const negate = E_('arithmetic-combinator', 47, -4, { direction: N, control_behavior: { arithmetic_conditions: { first_signal: EACH, second_constant: -1, operation: '*', output_signal: EACH } } });
  join('CHESTS', 1, negate); join('CAPS', 4, negate); join('CAPS', 2, capsComb);
  // exit: the empty barrels leave the ring on one belt
  const exitBelt = [];
  for (let y = -2; y >= -4; y--) exitBelt.push(E_('fast-transport-belt', 52, y, { direction: N }));
  arm('fast-inserter', 52, -1, S, 'ring -> empty barrel exit belt', ['barrel'], { to: exitBelt[0].entity_number });

  // entrances: raw materials from the north edge, one belt each, one arm each lifts onto the ring while the ring holds fewer than its cap
  const ENTRANCES = [['tungsten-ore', 'bulk-inserter'], ['calcite', 'fast-inserter'], ['plastic-bar', 'fast-inserter'], ['copper-plate', 'bulk-inserter'], ['iron-plate', 'bulk-inserter'], ['lubricant-barrel', 'fast-inserter'], ['sulfuric-acid-barrel', 'fast-inserter']];
  const entrances = ENTRANCES.map(([item, kind], i) => {
    const x = 55 + 2 * i, belt = [];
    for (let y = -4; y <= -2; y++) belt.push(E_('fast-transport-belt', x, y, { direction: S }));
    arm(kind, x, -1, N, `entrance ${item} -> ring`, [item], { cap: item, from: belt.at(-1).entity_number });
    return { item, x, belt };
  });

  // ======================================================================= SOUTH BAND
  const SOUTH_TOP = 3;
  const L = machine('L', 'foundry', 'molten-iron-from-lava', 3, SOUTH_TOP, E, 'lava foundry (molten iron)');
  const G = machine('G', 'foundry', 'casting-iron-gear-wheel', 9, SOUTH_TOP, 0, 'gear foundry');
  const W1 = machine('W1', 'foundry', 'tungsten-plate', 15, SOUTH_TOP, 0, 'tungsten plate foundry 1');
  const W2 = machine('W2', 'foundry', 'tungsten-plate', 21, SOUTH_TOP, 0, 'tungsten plate foundry 2');
  ringIn('south', 'fast-inserter', 3, 'L', ['calcite']);
  ringOut('south', 'bulk-inserter', 9, 'G', 'iron-gear-wheel'); ringOut('south', 'bulk-inserter', 13, 'G', 'iron-gear-wheel');
  ringIn('south', 'bulk-inserter', 15, 'W1', ['tungsten-ore']); ringOut('south', 'fast-inserter', 19, 'W1', 'tungsten-plate');
  ringIn('south', 'bulk-inserter', 21, 'W2', ['tungsten-ore']); ringOut('south', 'fast-inserter', 25, 'W2', 'tungsten-plate');
  // stone leaves straight from the lava foundry's west face onto its own belt (row 5, west edge) and never rides the ring
  const stoneBelt = [];
  for (let x = 1; x >= -1; x--) stoneBelt.push(E_('fast-transport-belt', x, 5, { direction: W }));
  arm('bulk-inserter', 2, 5, E, 'lava foundry -> stone exit belt', null, { from: machines.L.entity_number, to: stoneBelt[0].entity_number });
  // pipes: lava enters on the west edge (row 4) and reaches both lava ports; molten iron leaves east, drops to row 8 and runs under G, W1 and W2
  const lava = [], molten = [];
  for (let x = -1; x <= 2; x++) pipe(x, 4, lava);
  pipe(8, 6, molten); pipe(8, 7, molten);
  for (let x = 8; x <= 24; x++) pipe(x, 8, molten);

  const AMS = [
    ['UbA', 'empty-sulfuric-acid-barrel', 27, 'sulfuric acid barrel emptier', 12], ['PU', 'processing-unit', 31, 'processing unit maker', 12],
    ['S', 'splitter', 35, 'splitter maker'], ['U', 'underground-belt', 39, 'underground belt maker'], ['AC1', 'advanced-circuit', 43, 'advanced circuit maker 1'], ['AC2', 'advanced-circuit', 47, 'advanced circuit maker 2'],
    ['EC', 'electronic-circuit', 51, 'electronic circuit maker'], ['CAB', 'copper-cable', 55, 'copper cable maker'], ['B', 'transport-belt', 59, 'transport belt maker'],
  ];
  for (const [key, recipe, x, role, dir] of AMS) machine(key, 'assembling-machine-3', recipe, x, SOUTH_TOP, dir || 0, role);
  const acid = [];
  pipe(30, 4, acid);
  // ring arms of the south assembling machines (input at x0, output at x0 + 2)
  ringIn('south', 'fast-inserter', 27, 'UbA', ['sulfuric-acid-barrel']); ringOut('south', 'fast-inserter', 29, 'UbA', 'barrel', 'barrel');
  ringIn('south', 'fast-inserter', 31, 'PU', ['electronic-circuit', 'advanced-circuit']); ringOut('south', 'fast-inserter', 33, 'PU', 'processing-unit');
  ringIn('south', 'fast-inserter', 35, 'S', ['electronic-circuit', 'iron-plate', 'transport-belt']); ringOut('south', 'fast-inserter', 37, 'S', 'splitter');
  ringIn('south', 'fast-inserter', 39, 'U', ['iron-plate', 'transport-belt']); ringOut('south', 'fast-inserter', 41, 'U', 'underground-belt');
  ringIn('south', 'fast-inserter', 43, 'AC1', ['electronic-circuit', 'plastic-bar', 'copper-cable']); ringOut('south', 'fast-inserter', 45, 'AC1', 'advanced-circuit');
  ringIn('south', 'fast-inserter', 47, 'AC2', ['electronic-circuit', 'plastic-bar', 'copper-cable']); ringOut('south', 'fast-inserter', 49, 'AC2', 'advanced-circuit');
  ringIn('south', 'fast-inserter', 51, 'EC', ['iron-plate']); ringOut('south', 'fast-inserter', 53, 'EC', 'electronic-circuit');
  ringIn('south', 'bulk-inserter', 55, 'CAB', ['copper-plate']); ringOut('south', 'fast-inserter', 57, 'CAB', 'copper-cable');
  ringIn('south', 'fast-inserter', 59, 'B', ['iron-plate', 'iron-gear-wheel']); ringOut('south', 'fast-inserter', 61, 'B', 'transport-belt');
  // cable never rides the ring on its way to the electronic circuit maker: two bulk arms in the gap, picking from the east (the cable maker)
  for (const y of [3, 4]) arm('bulk-inserter', 54, y, E, 'copper cable maker -> electronic circuit maker', null, { from: machines.CAB.entity_number, to: machines.EC.entity_number });

  // ======================================================================= LABELS, POWER
  const ports = [];
  const port = (id, kind, item, entity, side, tile, contact, label, extra = {}) => { const sign = labelAt(label, item, kind === 'pipe' ? 'fluid' : 'item', tile); ports.push({ id, item, kind, side, entity: entity.entity_number, tile, externalContact: contact, panel: sign.entity_number, label, ...extra }); };
  function labelAt(text, name, type, hint) {
    for (let r = 0; r < 6; r++) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = hint.x + dx * (r || 1), y = hint.y + dy * (r || 1); if (free(x, y) && !keepClear.has(`${x},${y}`)) return panel(x, y, text, name, type); }
    throw new Error('no room for label ' + text);
  }
  const keepClear = new Set();
  for (const en of entrances) for (let y = -5; y >= -9; y--) keepClear.add(`${en.x},${y}`);
  for (let y = -5; y >= -9; y--) keepClear.add(`52,${y}`);
  for (let x = -6; x <= -1; x++) { keepClear.add(`${x},4`); keepClear.add(`${x},5`); }
  const perMin = v => v >= 10 ? Math.round(v).toLocaleString('en-US') : rate(v).toString();
  const lbl = {
    lava: `IN: lava pipe, ${perMin(fig.lava)}/min`, 'tungsten-ore': `IN: tungsten-ore belt, ${perMin(fig['tungsten-ore'])}/min`, calcite: `IN: calcite belt, ${perMin(fig.calcite)}/min`,
    'plastic-bar': `IN: plastic-bar belt, ${perMin(fig['plastic-bar'])}/min`, 'copper-plate': `IN: copper-plate belt, ${perMin(fig['copper-plate'])}/min`, 'iron-plate': `IN: iron-plate belt, ${perMin(fig['iron-plate'])}/min`,
    'lubricant-barrel': `IN: lubricant barrels belt, ${perMin(fig['lubricant-barrel'])} barrels/min`, 'sulfuric-acid-barrel': `IN: sulfuric-acid barrels belt, ${perMin(fig['sulfuric-acid-barrel'])} barrels/min`,
  };
  port('IN-1', 'pipe', 'lava', lava[0], 'west', { x: -1, y: 4 }, { x: -2, y: 4 }, lbl.lava, { perMinute: fig.lava });
  entrances.forEach((en, i) => port('IN-' + (i + 2), 'belt', en.item, en.belt[0], 'north', { x: en.x, y: -4 }, { x: en.x, y: -5 }, lbl[en.item], { perMinute: fig[en.item], ...(en.item.endsWith('barrel') ? { unit: 'barrels' } : {}), column: en.x }));
  port('OUT-STONE', 'belt', 'stone', stoneBelt.at(-1), 'west', { x: -1, y: 5 }, { x: -2, y: 5 }, `OUT: stone belt, ${perMin(fig.stone)}/min (surplus, carry it away)`, { exit: true, perMinute: fig.stone, items: ['stone'], stub: stoneBelt.map(b => b.entity_number) });
  port('OUT-BARRELS', 'belt', 'barrel', exitBelt.at(-1), 'north', { x: 52, y: -4 }, { x: 52, y: -5 }, `OUT: empty barrels belt, ${perMin(fig.barrel)}/min (take them back to be filled)`, { exit: true, perMinute: fig.barrel, items: ['barrel'], stub: exitBelt.map(b => b.entity_number) });
  const outputs = PRODUCTS.map((item, i) => {
    const sign = panel(48 + i, -3, `OUT: ${item}, cap ${caps[item]}`, item);
    return { id: 'OUT-' + (i + 1), item, kind: 'passive-provider-chest', chest: chests[item].entity_number, tile: { x: 48 + i, y: -2 }, panel: sign.entity_number, label: sign.text, cap: caps[item], perMinute: TARGET[item] };
  });
  const capsPanel = panel(49, -4, `CAPS: edit this constant combinator (${PRODUCTS.map(n => `${n} ${caps[n]}`).join(', ')})`, 'constant-combinator');
  const powerPanel = panel(1, -2, 'POWER: connect this substation', 'substation');

  // ---- substations: the one power entry on the west edge, the rest where free tiles cover what is still dark ----
  const reach = p.entities.substation.supply_area_distance, wire = p.entities.substation.maximum_wire_distance;
  const electric = () => entities.filter(e => p.entities[e.name]?.energy_source?.type === 'electric');
  // substations stay inside the rectangle the other entities already make (the published size is not grown by them)
  const bounds = (() => { const o = entities.filter(e => e.name !== 'display-panel'); return { x0: Math.min(...o.map(e => e.tile.x)), x1: Math.max(...o.map(e => e.tile.x + e.tile.w - 2)), y0: Math.min(...o.map(e => e.tile.y)), y1: Math.max(...o.map(e => e.tile.y + e.tile.h - 2)) }; })();
  const covers = (e, s) => intersects(box(e, p), { left: s.x + 1 - reach, right: s.x + 1 + reach, top: s.y + 1 - reach, bottom: s.y + 1 + reach });
  const subs = [];
  const okSpot = (x, y) => free(x, y, 2, 2) && ![...Array(4).keys()].some(k => keepClear.has(`${x + (k & 1)},${y + (k >> 1)}`));
  const addSub = (x, y) => { const e = E_('substation', x, y); subs.push(e); return e; };
  const entry = addSub(-1, -3);
  for (;;) {
    const dark = electric().filter(e => !subs.some(s => covers(e, s.tile)));
    if (!dark.length) break;
    let best;
    for (let y = bounds.y0; y <= bounds.y1; y++) for (let x = bounds.x0; x <= bounds.x1; x++) {
      if (!okSpot(x, y)) continue;
      if (!subs.some(s => Math.hypot(s.position.x - (x + 1), s.position.y - (y + 1)) <= wire)) continue;
      const gain = dark.filter(e => covers(e, { x, y })).length;
      if (gain && (!best || gain > best.gain)) best = { x, y, gain };
    }
    assert(best, 'cannot power every machine and arm');
    addSub(best.x, best.y);
  }

  // ---- wires ----
  const wires = [], dist = (a, b) => Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
  const circuitReach = e => (e.name === 'substation' ? wire : p.entities[e.name].circuit_wire_max_distance) - (e.name === 'arithmetic-combinator' ? 1 : 0);
  // substations relay the ring net (red) wherever an arm is further than a wire from the next
  for (const s of subs) join('RING', 1, s);
  const netReport = {};
  for (const [name, members] of nets) {
    const reached = new Set([0]), nodes = members;
    while (reached.size < nodes.length) {
      let best;
      for (const i of reached) for (let j = 0; j < nodes.length; j++) if (!reached.has(j)) {
        const a = nodes[i], b = nodes[j];
        const d = a.e === b.e ? -1 : dist(a.e, b.e);
        if (d <= Math.min(circuitReach(a.e), circuitReach(b.e)) && (!best || d < best.d)) best = { i, j, d };
      }
      assert(best, `net ${name} is not connected: ${nodes.filter((n, j) => !reached.has(j)).map(n => `${n.e.name}@${n.e.position.x},${n.e.position.y}`).slice(0, 5).join(' | ')}`);
      const a = nodes[best.i], b = nodes[best.j];
      if (a.e !== b.e) wires.push([a.e.entity_number, a.connector, b.e.entity_number, b.connector]);
      reached.add(best.j);
    }
    netReport[name] = members.map(m => [m.e.entity_number, m.connector]);
  }
  // copper: the substations in one chain
  { const reached = new Set([0]);
    while (reached.size < subs.length) {
      let best;
      for (const i of reached) for (let j = 0; j < subs.length; j++) if (!reached.has(j)) { const d = dist(subs[i], subs[j]); if (d <= wire && (!best || d < best.d)) best = { i, j, d }; }
      assert(best, 'substations are not connected');
      wires.push([subs[best.i].entity_number, 5, subs[best.j].entity_number, 5]); reached.add(best.j);
    }
  }
  return { entities, wires, info, machines, ring, reader, chests, capsComb, negate, ports, outputs, entrances, exitBelt, stoneBelt, lube, molten, lava, acid, subs, entry, powerPanel, capsPanel, caps, ringCaps, sizing: z, figures: fig, netReport, keepClear };
}
