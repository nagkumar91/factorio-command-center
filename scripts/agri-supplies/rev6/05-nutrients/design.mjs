// Layout of the revision-6 nutrients blueprint of the agricultural loop (brief 5, belt-free): the nutrient chamber NC (nutrients-from-bioflux) and the spoilage
// recycler SR (nutrients-from-spoilage), their fuel and spoilage requesters and their three provider chests. No belt anywhere: every hand-off is a chest,
// robots, a chest, an inserter. A pure function of the pinned prototypes.
//
// Everything is laid out in WORLD tiles of the save surface (x east, y south; tile (x, y) has its centre at (x + 0.5, y + 0.5)) and then shifted so the
// footprint's top-left tile is (0,0) in the blueprint. The manifest keeps both frames.
import assert from 'node:assert/strict';
import { Layout, N, E, S, W, condition, sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, MACHINES } from './lib.mjs';

export const MODULE = 'productivity-module-2', MODULES = 4;
export const NUTRIENT = 'nutrients', SPOILAGE = 'spoilage', BIOFLUX = 'bioflux';
// Per minute, from the briefs (consumer table of the master plan): fuel of the chambers served by requesters and the nutrients the Egg Cell takes
// (6 egg chambers 134 each = 804, 3 pack chambers 32.67 each = 98).
export const CONSUMERS = { N1: 24.2, N2: 24.2, N3: 19.4, N4: 46.5, N5: 21 };
export const YARD = { egg: { chambers: 6, perMinute: 134, request: 268 }, pack: { chambers: 3, perMinute: 98 / 3, request: 66 } };
export const YARD_PER_MINUTE = YARD.egg.chambers * YARD.egg.perMinute + YARD.pack.chambers * YARD.pack.perMinute;   // 902
export const REQUESTS = { 'RQ-N6': 44, 'RQ-N7': 8, 'RQ-SP': 720, 'RQ-N1': 49, 'RQ-N2': 49, 'RQ-N3': 39, 'RQ-N4': 93, 'RQ-N5': 42 };
// Circuit caps of the three provider chests (nutrients held). One stack: the brief's 530 (about a minute of output) made PN1 a stack that robots never drew (they take the
// nearest chest's first stack while the inserter refills it), 5 stale stacks spoiled at 107 a minute in the native test; a chest that holds one stack (100) cannot go stale.
export const CAPS = { PN1: 96, PN2: 96, PN3: 63 };
export const STACK = 100;
export const SPOILAGE_DESIGN_PER_MINUTE = 25;
export const ARM_PER_SECOND = 2.31;            // swings a second of a fast or bulk inserter (rotation 0.04): the published chest-to-chest figure
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
const watts = s => { const m = /^([\d.]+)(k|M|G)?W$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };

// The arithmetic behind every figure, from the pinned recipes, chamber and module.
export function sizing(p) {
  const rn = p.recipes['nutrients-from-bioflux'], rs = p.recipes['nutrients-from-spoilage'], b = p.entities.biochamber, mod = p.items[MODULE].effect;
  assert.equal(b.module_slots, MODULES);
  const speed = b.crafting_speed * (1 + MODULES * mod.speed), productivity = b.effect_receiver.base_effect.productivity + MODULES * mod.productivity;
  const burnPerSecond = watts(b.energy_usage) * (1 + MODULES * mod.consumption) / joules(p.items.nutrients.fuel_value);
  const nc = { recipe: 'nutrients-from-bioflux', recipeSeconds: rn.energy_required, nutrientsPerCraft: rn.results[0].amount * (1 + productivity), biofluxPerCraft: rn.ingredients[0].amount };
  nc.craftSeconds = nc.recipeSeconds / speed; nc.craftsPerMinuteMax = 60 / nc.craftSeconds; nc.fuelPerCraft = burnPerSecond * nc.craftSeconds;
  const sr = { recipe: 'nutrients-from-spoilage', recipeSeconds: rs.energy_required, nutrientsPerCraft: rs.results[0].amount * (1 + productivity), spoilagePerCraft: rs.ingredients[0].amount, percentSpoiled: rs.results[0].percent_spoiled };
  sr.craftSeconds = sr.recipeSeconds / speed; sr.craftsPerMinuteMax = 60 / sr.craftSeconds; sr.fuelPerCraft = burnPerSecond * sr.craftSeconds;
  sr.maxSpoilagePerMinute = sr.craftsPerMinuteMax * sr.spoilagePerCraft; sr.maxMadePerMinute = sr.craftsPerMinuteMax * sr.nutrientsPerCraft; sr.maxBurnedPerMinute = sr.craftsPerMinuteMax * sr.fuelPerCraft;
  const designCrafts = SPOILAGE_DESIGN_PER_MINUTE / sr.spoilagePerCraft;
  sr.design = { spoilagePerMinute: SPOILAGE_DESIGN_PER_MINUTE, crafts: designCrafts, madePerMinute: designCrafts * sr.nutrientsPerCraft, burnedPerMinute: designCrafts * sr.fuelPerCraft, netPerMinute: designCrafts * (sr.nutrientsPerCraft - sr.fuelPerCraft) };
  sr.max = { netPerMinute: sr.maxMadePerMinute - sr.maxBurnedPerMinute };
  const others = Object.values(CONSUMERS).reduce((a, v) => a + v, 0) + YARD_PER_MINUTE;
  // The chambers' own fuel closes the loop: NC crafts * (made - fuel per craft) = what the others take + SR's design burn - SR's design output.
  const wanted = others + sr.design.burnedPerMinute - sr.design.madePerMinute;
  const crafts = wanted / (nc.nutrientsPerCraft - nc.fuelPerCraft), own = crafts * nc.fuelPerCraft, gross = crafts * nc.nutrientsPerCraft;
  return {
    speed, baseProductivity: b.effect_receiver.base_effect.productivity, moduleProductivity: mod.productivity, productivity, moduleSpeed: mod.speed, moduleConsumption: mod.consumption, burnPerSecond,
    nc, sr, consumers: { ...CONSUMERS, yard: YARD_PER_MINUTE, NC: own, SR: sr.design.burnedPerMinute }, consumersPerMinute: others + own + sr.design.burnedPerMinute,
    requiredCraftsPerMinute: crafts, utilization: crafts / nc.craftsPerMinuteMax,
    perMinute: { bioflux: crafts * nc.biofluxPerCraft, nutrients: gross, ownFuel: own, yard: YARD_PER_MINUTE, srReturn: sr.design.madePerMinute, srFuel: sr.design.burnedPerMinute, toRequesters: others + sr.design.burnedPerMinute },
    maxPerMinute: { bioflux: nc.craftsPerMinuteMax * nc.biofluxPerCraft, nutrients: nc.craftsPerMinuteMax * nc.nutrientsPerCraft },
    inserterPerMinute: { perItemPerSwing: ARM_PER_SECOND * 60 },
    // Robot trips (the master plan's rule): the bots carry 3 items a trip; out of PN1 and PN2 the nutrients to the requesters.
    tripsPerMinute: (others + sr.design.burnedPerMinute) / 3,
  };
}

// Tiles other blueprints of the loop stand on, as the briefs state them (world tiles). Nothing in this blueprint may use one.
const rect = (x0, y0, x1, y1) => { const out = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([x, y]); return out; };
export const FOREIGN = [
  ['brief 4 bioflux chambers BF1, BF2', [...rect(176, 55, 178, 57), ...rect(176, 60, 178, 62)]],
  ['brief 4 inserters BF1 to NC (direct), BF2 out, provider PB', [[179, 55], [179, 57], [179, 61], [180, 61]]],
  ['brief 4 requesters RQ-M1, RQ-J1, RQ-M2, RQ-J2 and their inserters', [[174, 55], [174, 57], [174, 60], [174, 62], [175, 55], [175, 57], [175, 60], [175, 62]]],
  ['brief 4 requesters RQ-N4, RQ-N5 and their inserters', [[177, 53], [177, 54], [177, 64], [177, 63]]],
  ['brief 3 jellynut chamber JP1', rect(187, 55, 189, 57)],
  ['brief 3 jelly inserters and providers PJ1a, PJ1b', [[186, 55], [186, 57], [185, 55], [185, 57]]],
  ['brief 3 seeds provider S3, its inserter, requester RQ-N3 and its inserter', [[188, 53], [188, 54], [188, 59], [188, 58]]],
  ['brief 3 tower T2 and its requester RQ-S2', [...rect(190, 54, 194, 58), [192, 53]]],
  ['existing roboport (173,68)', rect(171, 66, 175, 70)],
  ['brief 6 egg cell yard', rect(170, 74, 194, 98)],
];

// Research the operation assumes beyond what the recipes and entities unlock: the robots (storage 2, speed 4: payload 3, 8.25 tiles a second) and the bulk
// inserter capacity the two output inserters need to carry the chamber's output (2.31 swings a second each, items a swing = 1 + the force's bulk bonus).
export const ROBOT_SPEED_LEVELS = 4, ROBOT_STORAGE_LEVELS = 2;
export function operatingResearch(p, z) {
  const tech = p.technologies, bonusOf = n => tech[n].effects.filter(e => e.type === 'bulk-inserter-capacity-bonus').reduce((a, e) => a + e.modifier, 0);
  const needPerSwing = Math.ceil(z.perMinute.nutrients / 60 / 2 / ARM_PER_SECOND - 1e-9);   // items a swing one of the two output inserters must carry
  const list = ['bulk-inserter'];
  let bonus = bonusOf('bulk-inserter'), i = 0;
  while (1 + bonus < needPerSwing) { i++; list.push('inserter-capacity-bonus-' + i); bonus += bonusOf('inserter-capacity-bonus-' + i); assert(i < 8, 'capacity research cannot reach ' + needPerSwing); }
  for (let k = 1; k <= ROBOT_SPEED_LEVELS; k++) list.push('worker-robots-speed-' + k);
  for (let k = 1; k <= ROBOT_STORAGE_LEVELS; k++) list.push('worker-robots-storage-' + k);
  const speedBonus = [...Array(ROBOT_SPEED_LEVELS)].reduce((a, _, k) => a + tech['worker-robots-speed-' + (k + 1)].effects[0].modifier, 0);
  const storageBonus = [...Array(ROBOT_STORAGE_LEVELS)].reduce((a, _, k) => a + tech['worker-robots-storage-' + (k + 1)].effects[0].modifier, 0);
  const bot = p.entities['logistic-robot'];
  return { list, bulkBonus: bonus, itemsPerSwing: 1 + bonus, needPerSwing, speedBonus, storageBonus, payload: bot.max_payload_size + storageBonus, tilesPerSecond: bot.speed * (1 + speedBonus) * 60 };
}

export function design(p, options = {}) {
  const z = sizing(p);
  const L = new Layout(), roles = new Map(), routes = [], wires = [];
  const num = e => e.entity_number;
  const route = (inserter, label, source, dest, extra = {}) => routes.push({ inserter: num(inserter), label, source: num(source), dest: dest ? num(dest) : null, ...extra });
  const request = (item, count) => ({ request_filters: { sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: item, quality: 'normal', comparator: '=', count }] }] } });
  const modules = { items: [{ id: { name: MODULE }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack })) } }] };
  // ---- the two chambers ----
  const nc = L.add('biochamber', 180, 55, { recipe: 'nutrients-from-bioflux', ...modules });
  const sr = L.add('biochamber', 184, 60, { recipe: 'nutrients-from-spoilage', ...modules });
  roles.set(num(nc), 'nutrient chamber NC'); roles.set(num(sr), 'spoilage recycler SR');
  // ---- NC: fuel in on the north face, bioflux in on the west face (brief 4's two bulk inserters at (179,55) and (179,57): not part of this blueprint), nutrients out on the east face ----
  const rqN6 = L.add('requester-chest', 181, 53, request(NUTRIENT, REQUESTS['RQ-N6']));
  const fuelNC = L.inserter('fast-inserter', 181, 54, N);
  route(fuelNC, 'RQ-N6 -> NC fuel', rqN6, nc);
  const pn1 = L.add('passive-provider-chest', 184, 55), pn2 = L.add('passive-provider-chest', 184, 57);
  const out1 = L.inserter('bulk-inserter', 183, 55, W, { control_behavior: condition(NUTRIENT, CAPS.PN1) });
  const out2 = L.inserter('bulk-inserter', 183, 57, W, { control_behavior: condition(NUTRIENT, CAPS.PN2) });
  route(out1, 'NC -> PN1 (enabled while PN1 holds fewer than ' + CAPS.PN1 + ' nutrients)', nc, pn1, { cap: CAPS.PN1 });
  route(out2, 'NC -> PN2 (enabled while PN2 holds fewer than ' + CAPS.PN2 + ' nutrients)', nc, pn2, { cap: CAPS.PN2 });
  wires.push([pn1, 1, out1, 1], [pn2, 1, out2, 1]);
  // ---- SR: spoilage in on the east face (bulk inserter: 6 a second at the machine's maximum), fuel in on the south face, nutrients out on the north face ----
  const rqSP = L.add('requester-chest', 188, 61, request(SPOILAGE, REQUESTS['RQ-SP']));
  const inSP = L.inserter('bulk-inserter', 187, 61, E);
  route(inSP, 'RQ-SP -> SR spoilage', rqSP, sr);
  const rqN7 = L.add('requester-chest', 185, 64, request(NUTRIENT, REQUESTS['RQ-N7']));
  const fuelSR = L.inserter('fast-inserter', 185, 63, S);
  route(fuelSR, 'RQ-N7 -> SR fuel', rqN7, sr);
  const pn3 = L.add('passive-provider-chest', 185, 58);
  const out3 = L.inserter('fast-inserter', 185, 59, S, { control_behavior: condition(NUTRIENT, CAPS.PN3) });
  route(out3, 'SR -> PN3 (enabled while PN3 holds fewer than ' + CAPS.PN3 + ' nutrients)', sr, pn3, { cap: CAPS.PN3 });
  wires.push([pn3, 1, out3, 1]);
  // ---- power: one substation between the two chambers; its supply area reaches every inserter ----
  const sub = L.add('substation', 182, 59);
  // ---- panels ----
  const fig = v => Number(v.toFixed(1));
  const portDefs = [
    { id: 'IN-BF1', direction: 'in', item: BIOFLUX, kind: 'direct: brief 4\'s two bulk inserters from BF1 into the west face of NC', entity: nc, tile: [180, 55], world: [[179, 55], [179, 57]], perMinute: fig(z.perMinute.bioflux), maxPerMinute: fig(z.maxPerMinute.bioflux), panelAt: [180, 54], text: `IN: bioflux ${fig(z.perMinute.bioflux)}/min direct from BF1`, panelItem: BIOFLUX },
    { id: 'RQ-N6', direction: 'in', item: NUTRIENT, kind: 'requester chest', entity: rqN6, inserter: fuelNC, request: REQUESTS['RQ-N6'], perMinute: fig(z.perMinute.ownFuel), maxPerMinute: fig(z.inserterPerMinute.perItemPerSwing), panelAt: [182, 54], text: `IN RQ-N6: nutrients ${REQUESTS['RQ-N6']} request (NC fuel ${fig(z.perMinute.ownFuel)}/min)` },
    { id: 'RQ-N7', direction: 'in', item: NUTRIENT, kind: 'requester chest', entity: rqN7, inserter: fuelSR, request: REQUESTS['RQ-N7'], perMinute: fig(z.perMinute.srFuel), maxPerMinute: fig(z.inserterPerMinute.perItemPerSwing), panelAt: [186, 64], text: `IN RQ-N7: nutrients ${REQUESTS['RQ-N7']} request (SR fuel ${fig(z.perMinute.srFuel)}/min)` },
    { id: 'RQ-SP', direction: 'in', item: SPOILAGE, kind: 'requester chest', entity: rqSP, inserter: inSP, request: REQUESTS['RQ-SP'], perMinute: SPOILAGE_DESIGN_PER_MINUTE, maxPerMinute: fig(z.sr.maxSpoilagePerMinute), panelAt: [189, 61], text: `IN RQ-SP: spoilage ${REQUESTS['RQ-SP']} request (design ${SPOILAGE_DESIGN_PER_MINUTE}/min, max ${fig(z.sr.maxSpoilagePerMinute)})` },
    { id: 'PN1', direction: 'out', item: NUTRIENT, kind: 'passive provider chest', entity: pn1, inserter: out1, cap: CAPS.PN1, perMinute: fig(z.perMinute.nutrients / 2), maxPerMinute: fig(z.inserterPerMinute.perItemPerSwing), panelAt: [184, 54], text: `OUT PN1: nutrients, cap ${CAPS.PN1}, about ${fig(z.perMinute.nutrients / 2)}/min` },
    { id: 'PN2', direction: 'out', item: NUTRIENT, kind: 'passive provider chest', entity: pn2, inserter: out2, cap: CAPS.PN2, perMinute: fig(z.perMinute.nutrients / 2), maxPerMinute: fig(z.inserterPerMinute.perItemPerSwing), panelAt: [184, 58], text: `OUT PN2: nutrients, cap ${CAPS.PN2}, about ${fig(z.perMinute.nutrients / 2)}/min` },
    { id: 'PN3', direction: 'out', item: NUTRIENT, kind: 'passive provider chest', entity: pn3, inserter: out3, cap: CAPS.PN3, perMinute: fig(z.sr.design.madePerMinute), maxPerMinute: fig(z.sr.maxMadePerMinute), panelAt: [186, 59], text: `OUT PN3: nutrients from spoilage, 50% spoiled, cap ${CAPS.PN3} (take first)` },
  ];
  const ports = portDefs.map(d => ({ ...d, panel: L.panel(d.panelAt[0], d.panelAt[1], d.text, d.panelItem || d.item) }));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(181, 59, powerLabel, 'substation');
  const d = {
    id: '05-nutrients', layout: L, label: 'Agri 5 rev 6 nutrients | NC + spoilage recycler SR (4 prod-2 each) | crates, no belts',
    description: `Factorio ${p.gameVersion} Space Age, save surface "nauvis", Gleba loop, revision 6 (no belts). Nutrient chamber NC (bioflux in direct from the bioflux chamber, nutrients out by two circuit-capped bulk inserters into provider chests PN1 and PN2) and spoilage recycler SR (spoilage from requester RQ-SP, nutrients back into provider PN3, 50% spoiled: take them first). Fuel by requesters RQ-N6 (NC) and RQ-N7 (SR). Robots do every hand-off. Connect power to the labelled substation. See the README for ports, requests and rates.`,
    icons: ['nutrients', 'biochamber', 'requester-chest', 'passive-provider-chest'], roles, routes, ports, wires,
    power: { entry: sub, panel: powerPanel, label: powerLabel, externalPole: { x: 192, y: 62 } },
    products: ['nutrients'], recipes: ['nutrients-from-bioflux', 'nutrients-from-spoilage', MODULE],
    footprintIncludes: 'all entities, panels, the substation and the chests; the chambers, inserters and requesters of the other blueprints are not part of it',
    intendedUse: 'nutrients from bioflux and from spoilage, handed to the loop by provider chests PN1, PN2 and PN3, fuel and spoilage taken from requester chests',
    targets: { nutrients: fig(z.perMinute.nutrients) },
    equipment: { machines: ['biochamber'], modules: { [MODULE]: MODULES }, inserters: ['bulk-inserter', 'fast-inserter'], chests: ['passive-provider-chest', 'requester-chest'], transport: 'none (robots)', power: 'substation', beacons: 0, quality: 'normal' },
    sizing: z, nc, sr, pn: [pn1, pn2, pn3], rq: [rqN6, rqN7, rqSP],
  };
  return assemble(d, p, options);
}

function assemble(d, p, options) {
  assert(/^2\.1\.\d+$/.test(p.gameVersion));
  const L = d.layout, b = L.bounds(), dx = -b.x0, dy = -b.y0;
  // Blueprint frame: every position shifted so the footprint's top-left tile is (0,0). Panels are one tile and stay inside, so the envelope equals the tile bounds.
  const entities = L.entities.map(e => ({ ...e, position: { x: e.position.x + dx, y: e.position.y + dy } }));
  const wires = [...d.wires.map(([a, ca, c, cc]) => [a.entity_number, ca, c.entity_number, cc])];
  const blueprint = { blueprint: { item: 'blueprint', label: d.label, description: d.description, version: blueprintVersion(p.gameVersion), icons: d.icons.map((name, i) => ({ index: i + 1, signal: { type: 'item', name } })), entities, wires } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(entities, p);
  assert.deepEqual([env.bounds.left, env.bounds.top], [0, 0]);
  assert.deepEqual([env.width, env.height], [b.width, b.height]);
  const counts = Object.fromEntries([...new Set(entities.map(e => e.name))].sort().map(n => [n, entities.filter(e => e.name === n).length]));
  const footprint = { ...env, includes: d.footprintIncludes, counts, entities: entities.length };
  const names = [...new Set(entities.map(e => e.name))].concat(d.recipes);
  const tech = technologyClosure(p, d.products.filter(x => p.recipes[x]), names);
  const research = operatingResearch(p, d.sizing);
  const closure = [...tech.closure];
  const visit = n => { if (closure.includes(n)) return; for (const q of p.technologies[n].prerequisites || []) visit(q); closure.push(n); };
  for (const n of research.list) visit(n);
  const world = e => ({ x: e.tile.x, y: e.tile.y }), rel = e => ({ x: e.tile.x + dx, y: e.tile.y + dy });
  const portInfo = port => ({
    id: port.id, direction: port.direction, item: port.item, kind: port.kind, entity: port.entity.entity_number, tile: rel(port.entity), worldTile: world(port.entity), worldCentre: { x: port.entity.tile.x + 0.5, y: port.entity.tile.y + 0.5 },
    ...(port.world ? { worldTiles: port.world.map(([x, y]) => ({ x, y })), tiles: port.world.map(([x, y]) => ({ x: x + dx, y: y + dy })) } : {}),
    ...(port.inserter ? { inserter: port.inserter.entity_number, inserterWorldTile: world(port.inserter), inserterWorldCentre: { x: port.inserter.tile.x + 0.5, y: port.inserter.tile.y + 0.5 } } : {}),
    ...(port.request ? { request: port.request } : {}), ...(port.cap ? { cap: port.cap } : {}),
    panel: port.panel.entity_number, label: port.panel.text, perMinute: port.perMinute, maxPerMinute: port.maxPerMinute,
  });
  const all = d.ports.map(portInfo);
  const power = { entry: d.power.entry.entity_number, panel: d.power.panel.entity_number, label: d.power.label, externalPole: { x: d.power.externalPole.x + dx, y: d.power.externalPole.y + dy }, externalPoleWorld: d.power.externalPole, poles: [d.power.entry.entity_number] };
  const machines = L.entities.filter(e => MACHINES.includes(e.name)).map(e => ({ entity: e.entity_number, name: e.name, recipe: e.recipe, role: d.roles.get(e.entity_number), tile: rel(e), worldTile: world(e), direction: e.direction || 0, modules: { [MODULE]: MODULES } }));
  const chests = L.entities.filter(e => /chest$/.test(e.name)).map(e => ({ entity: e.entity_number, name: e.name, tile: rel(e), worldTile: world(e), worldCentre: { x: e.tile.x + 0.5, y: e.tile.y + 0.5 }, ...(e.request_filters ? { request: e.request_filters.sections[0].filters[0].count, item: e.request_filters.sections[0].filters[0].name } : {}) }));
  const z = d.sizing;
  const manifest = {
    schema: 1, id: d.id, revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: d.intendedUse, products: d.products, targets: d.targets, equipment: d.equipment, footprint,
    placement: { frame: 'blueprint tile (x, y) is world tile (x + worldOrigin.x, y + worldOrigin.y); a tile (x, y) has its centre at (x + 0.5, y + 0.5)', worldOrigin: { x: b.x0, y: b.y0 }, surface: 'nauvis', clearedArea: 'x165-195, y50-72' },
    inputPorts: all.filter(x => x.direction === 'in'), outputPorts: all.filter(x => x.direction === 'out'), power, machines, chests, roles: Object.fromEntries(d.roles),
    routes: d.routes, wires: d.wires.map(([a, ca, c, cc]) => [a.entity_number, ca, c.entity_number, cc]),
    technologyClosure: closure, operatingResearch: research, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: z, requests: REQUESTS, caps: CAPS,
    foreignTiles: FOREIGN.map(([label, tiles]) => ({ label, tiles: tiles.length })),
    testFixtures: {
      description: 'Stand-ins the native test adds around the blueprint (never part of the string): brief 4\'s bioflux chamber BF1 with its two bulk inserters into NC, its fuel requester RQ-N4 and inserter, the consumers (requester chests with their requests, drained at their figure), a spoilage source provider, the existing roboport (173,68) with the free robots, outside power.',
      frame: 'every position below is a world tile (the top-left tile of a chamber, the tile of a chest or inserter) except the roboport, whose position is its centre point',
      bf1: { world: [176, 55], inserters: [[179, 55], [179, 57]] }, rqN4: { chest: [177, 53], inserter: [177, 54], request: REQUESTS['RQ-N4'] },
      consumers: [
        { id: 'RQ-N1', world: [166, 59], request: REQUESTS['RQ-N1'], perMinute: CONSUMERS.N1 }, { id: 'RQ-N2', world: [159, 60], request: REQUESTS['RQ-N2'], perMinute: CONSUMERS.N2 },
        { id: 'RQ-N3', world: [188, 59], request: REQUESTS['RQ-N3'], perMinute: CONSUMERS.N3 }, { id: 'RQ-N5', world: [177, 64], request: REQUESTS['RQ-N5'], perMinute: CONSUMERS.N5 },
        ...[[176, 78], [182, 78], [188, 78], [176, 90], [182, 90], [188, 90]].map(([x, y], i) => ({ id: 'YE' + (i + 1), world: [x, y], request: YARD.egg.request, perMinute: YARD.egg.perMinute })),
        ...[[179, 84], [185, 84], [182, 92]].map(([x, y], i) => ({ id: 'YP' + (i + 1), world: [x, y], request: YARD.pack.request, perMinute: YARD.pack.perMinute })),
      ],
      spoilageSource: { id: 'SPOIL-OUT', world: [173, 58] }, roboport: { world: [173, 68] }, chargers: [[183, 47], [195, 66], [165, 47], [160, 72], [185, 72], [150, 56], [196, 80], [166, 82]], topUp: { 'yumako-mash': 30, jelly: 24 },
    },
    status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, worldOrigin: { x: b.x0, y: b.y0 }, inputs: manifest.inputPorts, outputs: manifest.outputPorts, power }, tech, layout: L, d, dx, dy, world: p };
}
