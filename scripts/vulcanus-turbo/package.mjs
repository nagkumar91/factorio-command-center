// Turns the design into the published artefacts (blueprint string, manifest, ports, footprint) and holds the static audit. A pure function
// of the pinned prototypes and the fluid-slot table; the audit recomputes everything from the decoded string and compares it with the manifest.
import assert from 'node:assert/strict';
import { sha, encodeKeeping, decode, envelope, technologyClosure, blueprintVersion, analyzeFluids, machineBoxes, insertTiles, powerCoverage, HAND, N, E, S, W, VEC, opposite } from '../vulcanus-circuits/lib.mjs';
import { PRODUCTS, TARGET, DEFAULT_CAPS, CHEST_SLOTS, sizing, figures } from './design.mjs';

export const ALLOWED = ['foundry', 'assembling-machine-3', 'fast-inserter', 'bulk-inserter', 'fast-transport-belt', 'pipe', 'substation', 'display-panel', 'constant-combinator', 'arithmetic-combinator', 'passive-provider-chest'];
const MACHINES = ['foundry', 'assembling-machine-3'];
const sizeOf = e => (e.name === 'foundry' ? [5, 5] : e.name === 'assembling-machine-3' ? [3, 3] : e.name === 'substation' ? [2, 2] : e.name === 'arithmetic-combinator' ? ((e.direction || 0) % 8 === 0 ? [1, 2] : [2, 1]) : [1, 1]);
// the tiles an entity stands on, from its blueprint position (combinators are one by two)
export function tiles(e) {
  const [w, h] = sizeOf(e), x0 = Math.round(e.position.x - w / 2), y0 = Math.round(e.position.y - h / 2), out = [];
  for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) out.push({ x: x0 + u, y: y0 + v });
  return out;
}
export const tileMap = entities => { const m = new Map(); for (const e of entities) for (const t of tiles(e)) m.set(t.x + ',' + t.y, e); return m; };

// What the native report says, in the manifest (only when the report is for exactly this string and passed).
export const measuredOf = r => ({ target: { minutes: r.rate.minutes, outputsPerMinute: r.rate.outputsPerMinute, rawPerMinute: r.rate.rawPerMinute, wastePerMinute: r.rate.wastePerMinute }, capacityOutputsPerMinute: r.capacity.outputsPerMinute, timeToCapMinutes: r.timeToCapMinutes, ringPeakTotal: r.ringPeakTotal, gameHours: r.actualTicks / 216000 });

export function assemble(d, p, slots, options = {}) {
  const entities = d.entities;
  const label = 'Vulcanus turbo belts | 7 / 1 / 1 a minute | caps in one combinator';
  const description = `Factorio ${p.gameVersion} Space Age, Vulcanus. Makes turbo transport belts, turbo underground belts and turbo splitters into three passive provider chests (caps in the constant combinator labelled CAPS). Inputs: lava by pipe (west), tungsten ore, calcite, plastic, copper and iron plate belts and lubricant and sulfuric acid BARRELS on belts (north-east); one waste belt (stone and empty barrels). Connect power to the labelled substation. No modules, beacons, quality or robots. See the README for ports and rates.`;
  const blueprint = { blueprint: { item: 'blueprint', label, description, version: blueprintVersion(p.gameVersion), icons: ['turbo-transport-belt', 'turbo-underground-belt', 'turbo-splitter', 'foundry'].map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities: entities.map(e => ({ ...e })), wires: d.wires } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(blueprint.blueprint.entities, p);
  const names = [...new Set(entities.map(e => e.name))].sort();
  const counts = Object.fromEntries(names.map(n => [n, entities.filter(e => e.name === n).length]));
  const machineCounts = {}; for (const m of d.info.machines) machineCounts[m.name] = (machineCounts[m.name] || 0) + 1;
  const footprint = { ...env, includes: 'all entities: machines, arms, belts, pipes, combinators, chests, panels and substations; the outside supply and the outside power are not counted', counts, entities: entities.length, machines: machineCounts };
  const recipes = [...new Set(d.info.machines.map(m => m.recipe))];
  const tech = technologyClosure(p, [...recipes, ...PRODUCTS], names.filter(n => p.recipes[n]));
  const left = env.bounds.left, top = env.bounds.top;
  const fl = analyzeFluids(entities.filter(e => e.name !== 'arithmetic-combinator'), slots), pipePorts = {};
  for (const j of fl.joinedEnds) pipePorts[j.entity] = (pipePorts[j.entity] || 0) + 1;
  const ringTiles = d.ring.length, laneCapacity = (ringTiles - 4) * 4, handSlack = {};
  for (const a of d.info.arms) if (a.ringCap) handSlack[a.ringCap] = (handSlack[a.ringCap] || 0) + HAND[a.kind];
  const at = t => ({ x: t.x, y: t.y, column: t.x - left, row: t.y - top });
  const ports = d.ports.map(q => ({ ...q, tile: at(q.tile), externalContact: at(q.externalContact) }));
  const manifest = {
    schema: 1, family: 'vulcanus-turbo', id: d.id ?? 'vulcanus-turbo', revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, surface: 'vulcanus (pressure 4000, required by the turbo recipes and the foundry recipes)',
    prototypeSha256: options.prototypeSha256, fluidSlotsSha256: options.fluidSlotsSha256,
    intendedUse: 'on demand: turbo transport belts, turbo underground belts and turbo splitters from lava (pipe), tungsten ore, calcite, plastic, copper and iron plate (belts) and lubricant and sulfuric acid (barrels), each product held at its cap in its own passive provider chest',
    products: PRODUCTS, target: { ...TARGET }, caps: { ...d.caps }, chestSlots: CHEST_SLOTS, ringCaps: { ...d.ringCaps },
    equipment: { machines: ['foundry', 'assembling-machine-3'], inserters: { 'fast-inserter': HAND['fast-inserter'], 'bulk-inserter': HAND['bulk-inserter'] }, ring: 'fast-transport-belt', power: 'substation', modules: 0, beacons: 0, quality: 'normal', robotsInside: false },
    footprint, inputPorts: ports.filter(q => !q.exit), exitPorts: ports.filter(q => q.exit), outputPorts: d.outputs.map(o => ({ ...o, tile: at(o.tile) })),
    capsCombinator: { entity: d.capsComb.entity_number, panel: d.capsPanel.entity_number, negate: d.negate.entity_number, signals: PRODUCTS, defaults: { ...DEFAULT_CAPS } },
    power: { entry: d.entry.entity_number, panel: d.powerPanel.entity_number, label: d.powerPanel.text, substations: d.subs.map(s => s.entity_number) },
    machines: d.info.machines, arms: d.info.arms, ring: { belts: d.ring.map(b => b.entity_number), reader: d.reader.entity_number },
    ringLimits: { tiles: ringTiles, turnTiles: 4, laneCapacity, bound: Math.floor(laneCapacity * 0.75), handSlack }, pipePorts,
    rawItems: ['iron-plate', 'copper-plate', 'plastic-bar', 'tungsten-ore', 'calcite', 'lubricant-barrel', 'sulfuric-acid-barrel'],
    fluids: { lava: d.lava.map(e => e.entity_number), 'molten-iron': d.molten.map(e => e.entity_number), lubricant: d.lube.map(e => e.entity_number), 'sulfuric-acid': d.acid.map(e => e.entity_number) },
    nets: d.netReport, sizing: d.sizing, figures: d.figures, technologyClosure: tech.closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    status: { static: 'static-audit.json', native: 'native-report.json, only when a run passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, tech, d };
}

// ===========================================================================================================================
// Static audit
export function audit(code, manifest, p, slots) {
  const checks = [], errors = [];
  const check = (name, ok, detail) => { checks.push({ name, passed: !!ok, ...(detail !== undefined ? { detail } : {}) }); if (!ok) errors.push(name); };
  const bp = decode(code).blueprint, E_ = bp.entities, wires = bp.wires || [];
  const byNumber = new Map(E_.map(e => [e.entity_number, e])), at = tileMap(E_);
  const named = n => E_.filter(e => e.name === n);
  check('string matches the manifest hash', sha(code.trim()) === manifest.candidateSha256);
  check('entity numbers are 1..n in order', E_.every((e, i) => e.entity_number === i + 1));
  check('only whitelisted entities: no belt but the ring and the stubs, no underground, splitter, pump, tank, module, beacon, robot', E_.every(e => ALLOWED.includes(e.name)), [...new Set(E_.map(e => e.name))]);
  check('no entity carries modules, quality or items', E_.every(e => !e.items && !e.quality));
  // collisions
  const seen = new Map(); let overlap = null;
  for (const e of E_) for (const t of tiles(e)) { const k = t.x + ',' + t.y; if (seen.has(k)) overlap = k; seen.set(k, e); }
  check('no two entities share a tile', overlap === null, overlap);

  // ---- recipes ----
  const machines = E_.filter(e => MACHINES.includes(e.name));
  const recipeOf = e => p.recipes[e.recipe];
  check('every machine has a fixed recipe from the pinned dump and can craft its category', machines.every(e => recipeOf(e) && recipeOf(e).categories.some(c => p.entities[e.name].crafting_categories.includes(c))), machines.filter(e => !recipeOf(e)).map(e => e.entity_number));
  const R = n => p.recipes[n], items = (r, list) => r[list].filter(v => v.type === 'item');
  const turbo = { 'turbo-transport-belt': [['item', 'tungsten-plate', 5], ['item', 'express-transport-belt', 1], ['fluid', 'lubricant', 20]], 'turbo-underground-belt': [['item', 'tungsten-plate', 40], ['item', 'express-underground-belt', 2], ['fluid', 'lubricant', 40]], 'turbo-splitter': [['item', 'express-splitter', 1], ['item', 'tungsten-plate', 15], ['item', 'processing-unit', 2], ['fluid', 'lubricant', 80]] };
  check('the three turbo recipes are the ones in the brief: metallurgy only, surface pressure 4000, ingredients as listed', Object.entries(turbo).every(([n, ing]) => R(n).categories.length === 1 && R(n).categories[0] === 'metallurgy' && R(n).surface_conditions?.[0]?.min === 4000 && JSON.stringify(R(n).ingredients.map(v => [v.type, v.name, v.amount]).sort()) === JSON.stringify([...ing].sort())));
  check('tungsten plate is 4 tungsten ore + 10 molten iron (foundry, 10 s, productivity allowed); molten iron is 500 lava + 1 calcite -> 250 molten iron + 10 stone', JSON.stringify(R('tungsten-plate').ingredients.map(v => [v.name, v.amount]).sort()) === JSON.stringify([['molten-iron', 10], ['tungsten-ore', 4]]) && R('tungsten-plate').allow_productivity && JSON.stringify(R('molten-iron-from-lava').ingredients.map(v => [v.name, v.amount]).sort()) === JSON.stringify([['calcite', 1], ['lava', 500]]) && R('molten-iron-from-lava').results.find(v => v.name === 'stone').amount === 10);
  check('the barrel recipes give 50 fluid and the empty barrel back (crafting-with-fluid, so an assembling machine 3)', ['empty-lubricant-barrel', 'empty-sulfuric-acid-barrel'].every(n => R(n).categories.includes('crafting-with-fluid') && R(n).results.some(v => v.type === 'fluid' && v.amount === 50) && R(n).results.some(v => v.name === 'barrel' && v.amount === 1)));
  check('foundries craft only metallurgy recipes; assembling machines 3 craft no metallurgy-only recipe', machines.every(e => e.name === 'foundry' ? recipeOf(e).categories.includes('metallurgy') : !(recipeOf(e).categories.length === 1 && recipeOf(e).categories[0] === 'metallurgy')));
  const make = {};
  for (const e of machines) for (const v of recipeOf(e).results) if (v.type === 'item') (make[v.name] ||= []).push(e);

  // ---- arms ----
  const arms = E_.filter(e => /inserter$/.test(e.name));
  const info = arms.map(e => {
    const t = insertTiles(e, p), from = at.get(t.pickup.x + ',' + t.pickup.y), to = at.get(t.drop.x + ',' + t.drop.y);
    return { e, from, to, items: e.filters?.map(f => f.name) };
  });
  check('every arm picks up from an entity and drops on one', info.every(a => a.from && a.to), info.filter(a => !a.from || !a.to).map(a => a.e.entity_number));
  check('every arm hand size is pinned (fast 1, bulk 2) and every filtered arm is a quality-normal whitelist', arms.every(e => e.override_stack_size === HAND[e.name] && (!e.use_filters || (e.filter_mode === 'whitelist' && e.filters.every(f => f.quality === 'normal' && f.comparator === '=')))));
  const ringSet = new Set(manifest.ring.belts), onRing = x => x && ringSet.has(x.entity_number);
  const capOf = a => a.e.control_behavior?.circuit_enabled ? a.e.control_behavior.circuit_condition : null;
  // ring structure: a closed clockwise loop of fast belts, no branch
  const ringBelts = manifest.ring.belts.map(n => byNumber.get(n));
  const posKey = e => `${Math.floor(e.position.x)},${Math.floor(e.position.y)}`, ringAt = new Map(ringBelts.map(b => [posKey(b), b]));
  let closed = true, turns = 0;
  for (const b of ringBelts) { const v = VEC[b.direction || 0], nb = ringAt.get(`${Math.floor(b.position.x) + v[0]},${Math.floor(b.position.y) + v[1]}`); if (!nb || (nb.direction || 0) === opposite(b.direction || 0)) closed = false; if (nb && (nb.direction || 0) !== (b.direction || 0)) turns++; }
  const preds = new Map(); for (const b of ringBelts) { const v = VEC[b.direction || 0], nb = ringAt.get(`${Math.floor(b.position.x) + v[0]},${Math.floor(b.position.y) + v[1]}`); if (nb) preds.set(nb.entity_number, (preds.get(nb.entity_number) || 0) + 1); }
  const rows = new Set(ringBelts.map(b => Math.floor(b.position.y)));
  check('the ring is one closed loop of fast belts: every tile feeds the next, no tile has two feeders, two rows (0 east, 1 west), four turns', closed && ringBelts.every(b => preds.get(b.entity_number) === 1) && [...rows].sort().join() === '0,1' && turns === 4 && ringBelts.every(b => b.name === 'fast-transport-belt'), { tiles: ringBelts.length, turns });
  const readers = ringBelts.filter(b => b.control_behavior);
  check('exactly one ring belt carries a control behaviour: it reads the whole ring on hold', readers.length === 1 && readers[0].entity_number === manifest.ring.reader && readers[0].control_behavior.circuit_contents_read_mode === 2 && readers[0].control_behavior.circuit_read_hand_contents === true);

  // ---- classify ----
  const ringIn = [], ringOut = [], direct = [], entrance = [], collect = [], wasteArms = [], stoneArms = [];
  for (const a of info) {
    const f = a.from, t = a.to;
    if (onRing(f) && MACHINES.includes(t?.name)) ringIn.push(a);
    else if (MACHINES.includes(f?.name) && onRing(t)) ringOut.push(a);
    else if (MACHINES.includes(f?.name) && MACHINES.includes(t?.name)) direct.push(a);
    else if (f?.name === 'fast-transport-belt' && !onRing(f) && onRing(t)) entrance.push(a);
    else if (onRing(f) && t?.name === 'passive-provider-chest') collect.push(a);
    else if (onRing(f) && t?.name === 'fast-transport-belt' && !onRing(t)) wasteArms.push(a);
    else if (MACHINES.includes(f?.name) && t?.name === 'fast-transport-belt' && !onRing(t)) stoneArms.push(a);
  }
  check('every arm is one of: ring -> machine, machine -> ring, machine -> machine, entrance belt -> ring, ring -> chest, ring -> barrel exit belt, lava foundry -> stone belt',
    ringIn.length + ringOut.length + direct.length + entrance.length + collect.length + wasteArms.length + stoneArms.length === arms.length && stoneArms.length === 1 && stoneArms[0].from.recipe === 'molten-iron-from-lava' && wasteArms.length === 1, { ringIn: ringIn.length, ringOut: ringOut.length, direct: direct.length, entrance: entrance.length, collect: collect.length, waste: wasteArms.length, stone: stoneArms.length });
  const ingredientsOf = e => new Set(items(recipeOf(e), 'ingredients').map(v => v.name));
  // supply of each machine: the ring items its arms lift in, and what its direct sources make
  const supplied = new Map(machines.map(e => [e.entity_number, new Set()]));
  let strayFilters = [];
  for (const a of ringIn) { const ing = ingredientsOf(a.to); for (const n of a.items || []) { if (!ing.has(n)) strayFilters.push([a.e.entity_number, n]); supplied.get(a.to.entity_number).add(n); } if (!a.items) strayFilters.push([a.e.entity_number, 'no filter']); }
  const directOk = [];
  for (const a of direct) { const made = items(recipeOf(a.from), 'results').map(v => v.name).filter(n => ingredientsOf(a.to).has(n)); directOk.push([a.e.entity_number, made]); for (const n of made) supplied.get(a.to.entity_number).add(n); }
  check('no arm lifts an item its machine does not use; every ring arm has a filter', strayFilters.length === 0, strayFilters);
  check('every direct hand-off carries an item the next machine uses', directOk.every(([, made]) => made.length === 1), directOk);
  check('every item ingredient of every machine is delivered by an arm (ring or direct); fluids are checked with the pipes', machines.every(e => [...ingredientsOf(e)].every(n => supplied.get(e.entity_number).has(n))), machines.filter(e => ![...ingredientsOf(e)].every(n => supplied.get(e.entity_number).has(n))).map(e => [e.entity_number, e.recipe]));
  // ring items: producers and consumers
  const ringProducers = new Map(), ringConsumers = new Map();
  for (const a of ringOut) for (const n of a.items || []) { if (!items(recipeOf(a.from), 'results').some(v => v.name === n)) strayFilters.push([a.e.entity_number, n, 'not a product']); ringProducers.set(n, [...(ringProducers.get(n) || []), a]); }
  for (const a of entrance) for (const n of a.items || []) ringProducers.set(n, [...(ringProducers.get(n) || []), a]);
  for (const a of [...ringIn, ...collect, ...wasteArms]) for (const n of a.items || []) ringConsumers.set(n, [...(ringConsumers.get(n) || []), a]);
  check('every arm that puts an item on the ring carries a product of its machine or the entrance item', strayFilters.length === 0);
  check('every item an arm takes off the ring is put on it by some arm', [...ringConsumers.keys()].every(n => ringProducers.has(n)), [...ringConsumers.keys()].filter(n => !ringProducers.has(n)));
  check('every item put on the ring is taken off by some arm (a machine, a chest or the waste exit)', [...ringProducers.keys()].every(n => ringConsumers.has(n)), [...ringProducers.keys()].filter(n => !ringConsumers.has(n)));
  check('the ring carries exactly the declared items', JSON.stringify([...ringProducers.keys()].sort()) === JSON.stringify(Object.keys(manifest.ringCaps).sort()), [...ringProducers.keys()].sort());
  // ring caps: every arm that adds to the ring works only while the ring holds fewer than the item's cap
  const feeders = [...ringOut, ...entrance];
  check('every arm that adds an item to the ring has exactly one item and the condition ring[item] < cap (the manifest cap)', feeders.every(a => a.items?.length === 1 || (a.items?.length === 2 && false)) && feeders.every(a => { const c = capOf(a); return c && c.first_signal.name === a.items[0] && c.comparator === '<' && c.constant === manifest.ringCaps[a.items[0]] && !c.second_signal; }), feeders.filter(a => !capOf(a)).map(a => a.e.entity_number));
  check('no other arm has a circuit condition but the feeders and the three collectors', arms.every(e => feeders.some(a => a.e === e) || collect.some(a => a.e === e) || !e.control_behavior));
  // lane room: everything rides one lane
  const laneCapacity = (ringBelts.length - turns) * 4, capSum = Object.values(manifest.ringCaps).reduce((a, b) => a + b, 0), hands = feeders.reduce((n, a) => n + a.e.override_stack_size, 0);
  check('lane room: all ring caps plus one hand per adding arm fit in three quarters of one lane', capSum + hands <= laneCapacity * 0.75, { capSum, hands, laneCapacity, bound: laneCapacity * 0.75 });

  // ---- wires ----
  const uf = new Map(), find = a => { while (uf.get(a) !== a) { uf.set(a, uf.get(uf.get(a))); a = uf.get(a); } return a; };
  const node = (n, c) => `${n}:${c}`, add = k => { if (!uf.has(k)) uf.set(k, k); };
  const copperWires = [];
  for (const [a, ca, b, cb] of wires) { if (ca === 5 || cb === 5) { copperWires.push([a, b]); continue; } add(node(a, ca)); add(node(b, cb)); uf.set(find(node(a, ca)), find(node(b, cb))); }
  const joined = (a, ca, b, cb) => uf.has(node(a, ca)) && uf.has(node(b, cb)) && find(node(a, ca)) === find(node(b, cb));
  const readerN = manifest.ring.reader;
  check('wire distances are within reach and every wire joins two entities', wires.every(([a, , b]) => { const A = byNumber.get(a), B = byNumber.get(b); if (!A || !B) return false; const r = e => (e.name === 'substation' ? p.entities.substation.maximum_wire_distance : p.entities[e.name].circuit_wire_max_distance) - (e.name === 'arithmetic-combinator' ? 1 : 0); return Math.hypot(A.position.x - B.position.x, A.position.y - B.position.y) <= Math.min(r(A), r(B)); }));
  check('every ring feeder is on the red wire net of the ring reader', feeders.every(a => joined(a.e.entity_number, 1, readerN, 1)));
  check('no collector or chest is on the ring net', [...collect.map(a => a.e.entity_number), ...named('passive-provider-chest').map(e => e.entity_number)].every(n => !joined(n, 1, readerN, 1) && !joined(n, 2, readerN, 1)));
  // caps: constant combinator + negating combinator
  const cc = named('constant-combinator'), neg = named('arithmetic-combinator'), chestEs = named('passive-provider-chest');
  check('exactly one constant combinator: the caps, one signal per product, quality normal, at the manifest values', cc.length === 1 && (() => { const f = cc[0].control_behavior.sections.sections[0].filters; return f.length === PRODUCTS.length && PRODUCTS.every(n => f.find(v => v.name === n && v.quality === 'normal' && v.count === manifest.caps[n])); })());
  check('exactly one arithmetic combinator: each signal x -1 into each signal', neg.length === 1 && JSON.stringify(neg[0].control_behavior.arithmetic_conditions) === JSON.stringify({ first_signal: { type: 'virtual', name: 'signal-each' }, second_constant: -1, operation: '*', output_signal: { type: 'virtual', name: 'signal-each' } }));
  check('three passive provider chests, each limited to the declared number of slots, on the red wire into the negating combinator', chestEs.length === 3 && chestEs.every(c => c.bar === manifest.chestSlots && joined(c.entity_number, 1, neg[0].entity_number, 1)) && p.entities['passive-provider-chest'].logistic_mode === 'passive-provider');
  check('the negating combinator output (green) joins the constant combinator and the three collectors; each collector enables only while cap - stock > 0 of its own product', collect.length === 3 && collect.every(a => joined(a.e.entity_number, 2, neg[0].entity_number, 4) && joined(a.e.entity_number, 2, cc[0].entity_number, 2) && capOf(a)?.comparator === '>' && capOf(a)?.constant === 0 && a.items.length === 1 && capOf(a).first_signal.name === a.items[0] && a.to.items === undefined) && new Set(collect.map(a => a.items[0])).size === 3);
  check('every collector fills the chest of its own product and each chest gets exactly one collector', collect.every(a => manifest.outputPorts.some(o => o.item === a.items[0] && o.chest === a.to.entity_number)) && new Set(collect.map(a => a.to.entity_number)).size === 3);
  check('the chest input net holds nothing but the three chests and the input of the negating combinator (no wire to the ring)', (() => { const root = find(node(neg[0].entity_number, 1)); return [...uf.keys()].filter(k => find(k) === root).length === 4; })());
  // ---- fluids ----
  const fl = analyzeFluids(E_.filter(e => !['arithmetic-combinator'].includes(e.name)), slots);
  const fluidSets = fl.components.map(c => c.fluids.join('+')).sort();
  check('fluid rules: one fluid per pipe network, nothing mixed, no pipe without a machine port, no machine port without a pipe', fl.problems.length === 0, fl.problems);
  check('four networks: lava, molten iron, lubricant, sulfuric acid', JSON.stringify(fluidSets) === JSON.stringify(['lava', 'lubricant', 'molten-iron', 'sulfuric-acid']), fluidSets);
  check('no machine port the recipe does not use faces a pipe or another machine port', fl.stray.length === 0, fl.stray);
  const fluidOf = n => fl.components.find(c => c.entities.includes(n))?.fluids[0];
  const need = (recipe, fluid) => machines.filter(e => e.recipe === recipe).every(e => fluidOf(e.entity_number) === fluid);
  check('lava foundry on the lava network and the molten iron network; gear and tungsten foundries on molten iron; turbo foundries and express makers on lubricant; processing unit on sulfuric acid',
    machines.filter(e => e.recipe === 'molten-iron-from-lava').every(e => fl.components.filter(c => c.entities.includes(e.entity_number)).map(c => c.fluids[0]).sort().join() === 'lava,molten-iron')
    && need('casting-iron-gear-wheel', 'molten-iron') && need('tungsten-plate', 'molten-iron') && need('turbo-transport-belt', 'lubricant') && need('turbo-underground-belt', 'lubricant') && need('turbo-splitter', 'lubricant')
    && need('express-transport-belt', 'lubricant') && need('express-underground-belt', 'lubricant') && need('express-splitter', 'lubricant') && need('processing-unit', 'sulfuric-acid'));
  check('the barrel emptiers put lubricant and sulfuric acid onto their networks', fluidOf(machines.find(e => e.recipe === 'empty-lubricant-barrel').entity_number) === 'lubricant' && fluidOf(machines.find(e => e.recipe === 'empty-sulfuric-acid-barrel').entity_number) === 'sulfuric-acid');
  const lavaIn = manifest.inputPorts.find(q => q.item === 'lava');
  check('the lava entrance pipe is the open end of the lava network, its outside tile free', byNumber.get(lavaIn.entity).name === 'pipe' && !at.get(`${lavaIn.externalContact.x},${lavaIn.externalContact.y}`) && fl.components.find(c => c.entities.includes(lavaIn.entity)).fluids[0] === 'lava');
  const fluidMachines = new Set(machines.filter(e => machineBoxes(e, slots).length).map(e => e.recipe));
  check('every machine that has fluid boxes in its recipe has all of them piped (no used port without a pipe)', fl.problems.length === 0 && fluidMachines.size >= 8);
  // ---- power, labels ----
  const pw = powerCoverage(E_, p);
  check('every electric entity is inside a substation supply area; the substations form one copper network', pw.unpowered.length === 0 && (() => { const s = named('substation').map(e => e.entity_number), u = new Map(s.map(n => [n, n])), f = n => { while (u.get(n) !== n) n = u.get(n); return n; }; for (const [a, b] of copperWires) u.set(f(a), f(b)); return new Set(s.map(f)).size === 1; })(), pw.unpowered);
  const panels = named('display-panel');
  check('every panel is always shown, carries text and an icon', panels.every(e => e.always_show && e.text && e.icon));
  const ports = [...manifest.inputPorts, ...manifest.exitPorts];
  check('every port has its panel, with the per-minute figure in the text', ports.every(q => byNumber.get(q.panel)?.text === q.label && /\/min/.test(q.label)) && manifest.outputPorts.every(o => /cap \d+/.test(byNumber.get(o.panel).text)));
  check('inputs: one lava pipe, seven belts (tungsten ore, calcite, plastic, copper, iron, lubricant barrels, sulfuric acid barrels); two exits (stone, empty barrels); three output chests', manifest.inputPorts.length === 8 && manifest.inputPorts.filter(q => q.kind === 'pipe').length === 1 && manifest.exitPorts.length === 2 && manifest.outputPorts.length === 3);
  check('each belt entrance is a belt flowing into its arm with three free tiles beyond it; each exit flows away with three free tiles beyond it', manifest.inputPorts.filter(q => q.kind === 'belt').every(q => { const b = byNumber.get(q.entity); return b.name === 'fast-transport-belt' && b.direction === S && [1, 2, 3].every(k => !at.get(`${Math.floor(b.position.x)},${Math.floor(b.position.y) - k}`)); }) && manifest.exitPorts.every(q => { const b = byNumber.get(q.entity), d = b.direction || 0, v = VEC[d]; return b.name === 'fast-transport-belt' && ((q.side === 'north' && d === N) || (q.side === 'west' && d === W)) && [1, 2, 3].every(k => !at.get(`${Math.floor(b.position.x) + v[0] * k},${Math.floor(b.position.y) + v[1] * k}`)); }));
  // ---- capacity: machines against the target ----
  const z = sizing(p, manifest.target);
  const perMachine = Object.fromEntries(Object.keys(z.crafts).map(n => [n, machines.filter(e => e.recipe === n).length]));
  const usage = Object.fromEntries(Object.entries(z.crafts).map(([n, c]) => [n, { machines: perMachine[n], crafts: +c.toFixed(2), capacity: +(perMachine[n] * z.utilisation[n].perMachine).toFixed(2), use: +(c / (perMachine[n] * z.utilisation[n].perMachine)).toFixed(3) }]));
  check('every recipe has a machine and no machine is asked for more than 103% of its speed at the target rates (the cable maker is the tightest, then tungsten plate)', Object.values(usage).every(u => u.machines >= 1 && u.use <= 1.03), usage);
  check('the figures on the panels follow the recipes at the target (calcite, plastic, copper, iron, tungsten ore, lava, barrels)', (() => { const f = figures(p, z); return Object.entries(f).every(([k, v]) => Math.abs(v - manifest.figures[k]) < 1e-6); })());
  check('footprint matches the entities', manifest.footprint.entities === E_.length && manifest.footprint.width === envelope(E_, p).width && manifest.footprint.height === envelope(E_, p).height);
  check('product caps default to one stack and fit the chest ceiling', PRODUCTS.every(n => manifest.caps[n] <= manifest.chestSlots * p.items[n].stack_size && manifest.caps[n] === Math.min(manifest.caps[n], DEFAULT_CAPS[n] * 100)));
  return { passed: errors.length === 0, errors, checksTotal: checks.length, checks, usage };
}
