// Layout of the agricultural lab link, revision 6: three requester chests at the labs, each asking the logistic network for agricultural science packs.
// A pure function of the pinned prototypes. Tiles (x east, y south) are blueprint-relative; the world tile of every chest follows from the one
// anchor, the user's existing requester chest at (81.5,188.5) between labs (78.5,188.5) and (84.5,188.5).
//   col 0..7, row 0..7:  N chest (7,0)  ->  world (81.5,181.5)   north lab group   request 30
//                        W chest (0,7)  ->  world (74.5,188.5)   west lab group    request 30
//                        E chest (7,7)  ->  world (81.5,188.5)   the user's existing requester (anchor)   request 60
// No inserter, no roboport, no robot, no lab is part of the blueprint: the chests must stand where the user's own inserters already take from.
// Revision 6 rules: crates for every hand-off, robots unlimited with storage 2 (payload 3) and speed 4 (8.25 tiles a second), target 60 packs a minute.
import assert from 'node:assert/strict';
import { sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, ITEM } from './lib.mjs';

export const TARGET = 60;                       // packs a minute (brief 7's pack line, the loop's target)
export const REQUEST_MINUTES = 2;               // each request is two minutes of the target, split over the chests
export const ANCHOR = { x: 81.5, y: 188.5 };    // world centre of the existing requester chest = chest E
// The pack line's three passive provider chests PK_A, PK_B, PK_C (briefs 6 and 7; 20 packs a minute each). Brief 7 sets their final tiles: these are assumed
// tiles beside the pack chambers P_A (181.5,84.5), P_B (189.5,84.5), P_C (185.5,89.5), all at y <= 92.5; only the distance to the labs matters here.
export const PROVIDERS = [{ id: 'PK_A', x: 183.5, y: 87.5 }, { id: 'PK_B', x: 191.5, y: 87.5 }, { id: 'PK_C', x: 187.5, y: 92.5 }];
export const PROVIDER = { x: PROVIDERS.reduce((a, q) => a + q.x, 0) / 3, y: PROVIDERS.reduce((a, q) => a + q.y, 0) / 3 };   // centroid, for the distance arithmetic
export const CHESTS = [
  { id: 'N', group: 'north lab group', col: 7, row: 0, request: 30 },
  { id: 'W', group: 'west lab group', col: 0, row: 7, request: 30 },
  { id: 'E', group: 'centre lab pair (existing requester)', col: 7, row: 7, existing: true, request: 60 },
];
export const HANDLING_SECONDS = 4;              // pick up and drop off, from the brief
export const BOTS_PLANNED = 15;
export const BRIEF_DISTANCE = 160;             // the brief's block-to-labs figure (trip 42.8 s, 4.2 packs per bot-minute, 14.3 bots -> 15)
export const SPEED_LEVELS = 4, STORAGE_LEVELS = 2;   // revision 6: worker-robots-speed-1..4 (8.25 tiles a second), worker-robots-storage-1..2 (payload 3)
// The real roboports of the save the native test rebuilds (centres, read from the save copy; every one is in network 2): the nine on or beside the
// block-to-labs line, and the nine more of the loop that joins the block's roboport (173,68) to the lab roboports in the real network (roboports
// 50 tiles apart touch; the nearest link from (173,68) to (176,126) runs 14 hops round the north-west). A robot flies straight whatever the links.
export const ROBOPORTS = [[173, 68], [173, 36], [205, 10], [176, -24], [126, -24], [92, -3], [56, -3], [7, 47], [7, 97], [57, 146], [95, 189], [127, 189], [159, 189], [189, 155], [176, 126], [190, 189], [63, 189], [106, 140]];
const world = c => ({ x: ANCHOR.x + (c.col - 7), y: ANCHOR.y + (c.row - 7) });
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };

// The arithmetic behind the bot count, from the pinned bot and its researched technologies (worker-robots-speed-1..4, storage-1..2).
const sumTech = (p, prefix, type, n) => Array.from({ length: n }, (_, i) => p.technologies[prefix + (i + 1)].effects.filter(e => e.type === type).reduce((a, e) => a + e.modifier, 0)).reduce((a, b) => a + b, 0);
export function sizing(p) {
  const bot = p.entities['logistic-robot'];
  const speedBonus = sumTech(p, 'worker-robots-speed-', 'worker-robot-speed', SPEED_LEVELS), storageBonus = sumTech(p, 'worker-robots-storage-', 'worker-robot-storage', STORAGE_LEVELS);
  const tilesPerSecond = bot.speed * (1 + speedBonus) * 60, payload = bot.max_payload_size + storageBonus;
  const trip = d => 2 * d / tilesPerSecond + HANDLING_SECONDS;
  // the flight of each pack: from the nearest provider chest to the chest it goes to; the mean over the three requests (weights = requests) and over the three provider chests
  const legs = CHESTS.map(c => { const w = world(c); const ds = PROVIDERS.map(q => Math.hypot(q.x - w.x, q.y - w.y)); return { chest: c.id, request: c.request, distances: ds, mean: ds.reduce((a, b) => a + b, 0) / ds.length }; });
  const requestTotal = CHESTS.reduce((a, c) => a + c.request, 0);
  const distance = legs.reduce((a, l) => a + l.mean * l.request, 0) / requestTotal;
  const distanceMin = Math.min(...legs.flatMap(l => l.distances)), distanceMax = Math.max(...legs.flatMap(l => l.distances));
  const roundTrip = 2 * distance, tripSeconds = trip(distance), tripsPerMinuteEach = 60 / tripSeconds, packsPerMinuteEach = tripsPerMinuteEach * payload;
  const briefTripSeconds = trip(BRIEF_DISTANCE), briefPacksPerMinuteEach = 60 / briefTripSeconds * payload;
  const tripsNeededPerMinute = TARGET / payload, botsMinimum = Math.ceil(TARGET / packsPerMinuteEach), botsBrief = TARGET / briefPacksPerMinuteEach;
  const moveEnergy = joules(bot.energy_per_move) * roundTrip, idleEnergy = joules(bot.energy_per_tick) * tripSeconds * 60, battery = joules(bot.max_energy);
  return {
    target: TARGET, speedBonus, storageBonus, tilesPerSecond, payload, distance, distanceMin, distanceMax, legs, roundTripTiles: roundTrip, tripSeconds, tripsPerMinuteEach, packsPerMinuteEach,
    brief: { distance: BRIEF_DISTANCE, tripSeconds: briefTripSeconds, packsPerMinuteEach: briefPacksPerMinuteEach, botsExact: botsBrief, bots: Math.ceil(botsBrief) },
    tripsNeededPerMinute, botsMinimum, botsPlanned: BOTS_PLANNED, inFlightAtTarget: tripsNeededPerMinute * tripSeconds / 60,
    capacityPlanned: BOTS_PLANNED * packsPerMinuteEach, roundTripEnergyJ: moveEnergy + idleEnergy, batteryJ: battery, outOfEnergySpeedShare: bot.speed_multiplier_when_out_of_energy,
    requestTotal, requests: Object.fromEntries(CHESTS.map(c => [c.id, c.request])),
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  assert.equal(z.payload, 3); assert.equal(z.requestTotal, TARGET * REQUEST_MINUTES);
  const chests = CHESTS.map((c, i) => ({
    entity_number: i + 1, name: 'requester-chest', position: { x: c.col + 0.5, y: c.row + 0.5 },
    request_filters: { sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: ITEM, quality: 'normal', comparator: '=', count: c.request }] }] },
  }));
  const blueprint = { blueprint: { item: 'blueprint', label: `Lab link rev 6 | 3 requester chests | ${ITEM} ${CHESTS.map(c => c.request).join('+')}`, description: `Factorio ${p.gameVersion} Space Age, revision 6. Three requester chests requesting ${CHESTS.map(c => c.id + ' ' + c.request).join(', ')} agricultural science packs (${z.requestTotal} in all: two minutes of ${TARGET} a minute). Paste so that the south-east chest lands on the existing requester at (81.5,188.5); the other two then stand at (74.5,188.5) and (81.5,181.5) and each must touch a lab-feeding inserter of your own layout (no inserter, roboport, robot or lab is part of this blueprint). Packs come by robots over the existing logistic network from the pack line's passive provider chests PK_A, PK_B, PK_C (20 packs a minute each).`, version: blueprintVersion(p.gameVersion), icons: [{ index: 1, signal: { type: 'item', name: 'requester-chest' } }, { index: 2, signal: { type: 'item', name: ITEM } }], entities: chests } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(chests, p);
  assert.deepEqual([env.bounds.left, env.bounds.top, env.width, env.height], [0, 0, 8, 8]);
  const counts = { 'requester-chest': chests.length };
  const footprint = { ...env, includes: 'the three requester chests only; the 8 x 8 box spans the lab group, everything else in it is the user\'s', counts, entities: chests.length };
  const tech = technologyClosure(p, [], ['requester-chest', 'passive-provider-chest', 'roboport', 'logistic-robot']);
  const extra = [];
  for (const n of [...Array(SPEED_LEVELS)].map((_, i) => 'worker-robots-speed-' + (i + 1)).concat([...Array(STORAGE_LEVELS)].map((_, i) => 'worker-robots-storage-' + (i + 1)))) {
    const visit = name => { if (extra.includes(name) || tech.closure.includes(name)) return; for (const q of p.technologies[name].prerequisites || []) visit(q); extra.push(name); };
    visit(n);
  }
  const closure = [...tech.closure, ...extra];
  const tile = (c, e) => ({ x: c.col, y: c.row, entity: e.entity_number });
  const outputPorts = CHESTS.map((c, i) => ({ id: 'OUT-' + (i + 1), item: ITEM, kind: 'requester-chest', side: 'any', entity: chests[i].entity_number, chest: c.id, group: c.group, tile: { x: c.col, y: c.row }, world: world(c), request: c.request, perMinute: +(TARGET * c.request / z.requestTotal).toFixed(1), existing: !!c.existing }));
  const inputPorts = PROVIDERS.map((q, i) => ({ id: 'IN-' + (i + 1), item: ITEM, kind: 'logistic network', side: 'none', entity: null, from: `passive provider chest ${q.id} of the pack line (briefs 6 and 7)`, chest: q.id, world: { x: q.x, y: q.y }, perMinute: TARGET / PROVIDERS.length }));
  const manifest = {
    schema: 1, id: '08-lab-link', revision: 6, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: 'agricultural science packs from the pack line\'s three passive provider chests PK_A, PK_B, PK_C to the labs by logistic robots (unlimited, storage 2, speed 4): the requester chests at the labs and their requests',
    products: [], targets: { [ITEM]: TARGET }, equipment: { chests: 'requester-chest', robots: `logistic-robot, unlimited (${z.botsPlanned} planned), storage 2 (payload 3), speed 4 (8.25 tiles a second)`, roboports: 'existing, none added', labs: 'existing, none added', modules: 0, quality: 'normal' }, footprint,
    inputPorts, outputPorts, requests: outputPorts.map(o => ({ entity: o.entity, chest: o.chest, item: ITEM, amount: o.request, world: o.world })),
    anchor: { chest: 'E', world: ANCHOR }, providers: PROVIDERS, provider: PROVIDER, roboports: ROBOPORTS.map(([x, y]) => ({ x, y })), machines: [], routes: [],
    technologyClosure: closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: z, status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, inputs: inputPorts, outputs: outputPorts, power: null }, tech, chests };
}
