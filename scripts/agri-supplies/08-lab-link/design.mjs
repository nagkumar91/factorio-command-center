// Layout of the agricultural lab link: three requester chests at the labs, each asking the logistic network for agricultural science packs.
// A pure function of the pinned prototypes. Tiles (x east, y south) are blueprint-relative; the world tile of every chest follows from the one
// anchor, the user's existing requester chest at (81.5,188.5) between labs (78.5,188.5) and (84.5,188.5).
//   col 0..7, row 0..7:  N chest (7,0)  ->  world (81.5,181.5)   north lab group
//                        W chest (0,7)  ->  world (74.5,188.5)   west lab group
//                        E chest (7,7)  ->  world (81.5,188.5)   the user's existing requester (anchor)
// No inserter, no roboport, no robot, no lab is part of the blueprint: the chests must stand where the user's own inserters already take from.
import assert from 'node:assert/strict';
import { sha, encodeKeeping, envelope, technologyClosure, blueprintVersion, ITEM } from './lib.mjs';

export const TARGET = 60;                       // packs a minute (brief 7's pack line, the loop's target)
export const REQUEST_MINUTES = 2;               // each request is two minutes of the target, split over the chests
export const ANCHOR = { x: 81.5, y: 188.5 };    // world centre of the existing requester chest = chest E
export const PROVIDER = { x: 196.5, y: 86.5 };  // world centre of the pack line's passive provider chest (brief 7)
export const CHESTS = [
  { id: 'N', group: 'north lab group', col: 7, row: 0 },
  { id: 'W', group: 'west lab group', col: 0, row: 7 },
  { id: 'E', group: 'centre lab pair (existing requester)', col: 7, row: 7, existing: true },
];
export const HANDLING_SECONDS = 4;              // pick up and drop off, from the brief
export const BOTS_PLANNED = 10;
// The real roboports of the save the native test rebuilds (centres, read from the save copy; every one is in network 2): the nine on or beside the
// block-to-labs line, and the nine more of the loop that joins the block's roboport (173,68) to the lab roboports in the real network (roboports
// 50 tiles apart touch; the nearest link from (173,68) to (176,126) runs 14 hops round the north-west). A robot flies straight whatever the links.
export const ROBOPORTS = [[173, 68], [173, 36], [205, 10], [176, -24], [126, -24], [92, -3], [56, -3], [7, 47], [7, 97], [57, 146], [95, 189], [127, 189], [159, 189], [189, 155], [176, 126], [190, 189], [63, 189], [106, 140]];
const world = c => ({ x: ANCHOR.x + (c.col - 7), y: ANCHOR.y + (c.row - 7) });
const joules = s => { const m = /^([\d.]+)(k|M|G)?J$/.exec(s); return Number(m[1]) * ({ k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };

// The arithmetic behind the bot count, from the pinned bot and its researched technologies (worker-robots-speed-1..6, storage-1..3).
export function sizing(p) {
  const bot = p.entities['logistic-robot'], tech = p.technologies;
  const sum = (prefix, type, n) => Array.from({ length: n }, (_, i) => tech[prefix + (i + 1)].effects.filter(e => e.type === type).reduce((a, e) => a + e.modifier, 0)).reduce((a, b) => a + b, 0);
  const speedBonus = sum('worker-robots-speed-', 'worker-robot-speed', 6), storageBonus = sum('worker-robots-storage-', 'worker-robot-storage', 3);
  const tilesPerSecond = bot.speed * (1 + speedBonus) * 60, payload = bot.max_payload_size + storageBonus;
  const distance = Math.hypot(PROVIDER.x - ANCHOR.x, PROVIDER.y - ANCHOR.y), roundTrip = 2 * distance;
  const tripSeconds = roundTrip / tilesPerSecond + HANDLING_SECONDS, tripsPerMinuteEach = 60 / tripSeconds, packsPerMinuteEach = tripsPerMinuteEach * payload;
  const tripsNeededPerMinute = TARGET / payload, botsMinimum = Math.ceil(TARGET / packsPerMinuteEach);
  const moveEnergy = joules(bot.energy_per_move) * roundTrip, idleEnergy = joules(bot.energy_per_tick) * tripSeconds * 60, battery = joules(bot.max_energy);
  return {
    target: TARGET, speedBonus, storageBonus, tilesPerSecond, payload, distance, roundTripTiles: roundTrip, tripSeconds, tripsPerMinuteEach, packsPerMinuteEach,
    tripsNeededPerMinute, botsMinimum, botsPlanned: BOTS_PLANNED, inFlightAtTarget: tripsNeededPerMinute * tripSeconds / 60,
    capacityPlanned: BOTS_PLANNED * packsPerMinuteEach, roundTripEnergyJ: moveEnergy + idleEnergy, batteryJ: battery, outOfEnergySpeedShare: bot.speed_multiplier_when_out_of_energy,
    requestPerChest: Math.ceil(TARGET * REQUEST_MINUTES / CHESTS.length), requestTotal: Math.ceil(TARGET * REQUEST_MINUTES / CHESTS.length) * CHESTS.length,
  };
}

export function design(p, options = {}) {
  const z = sizing(p);
  assert.equal(z.payload, 4); assert.equal(z.botsMinimum, 8);
  const chests = CHESTS.map((c, i) => ({
    entity_number: i + 1, name: 'requester-chest', position: { x: c.col + 0.5, y: c.row + 0.5 },
    request_filters: { sections: [{ index: 1, filters: [{ index: 1, type: 'item', name: ITEM, quality: 'normal', comparator: '=', count: z.requestPerChest }] }] },
  }));
  const blueprint = { blueprint: { item: 'blueprint', label: `Lab link | 3 requester chests | ${ITEM} ${z.requestPerChest} each`, description: `Factorio ${p.gameVersion} Space Age. Three requester chests, each requesting ${z.requestPerChest} agricultural science packs (two minutes of ${TARGET} a minute, split three ways). Paste so that the south-east chest lands on the existing requester at (81.5,188.5); the other two then stand at (74.5,188.5) and (81.5,181.5) and each must touch a lab-feeding inserter of your own layout (no inserter, roboport, robot or lab is part of this blueprint). Packs come by robots over the existing logistic network from the pack line's passive provider chest.`, version: blueprintVersion(p.gameVersion), icons: [{ index: 1, signal: { type: 'item', name: 'requester-chest' } }, { index: 2, signal: { type: 'item', name: ITEM } }], entities: chests } };
  const code = encodeKeeping(blueprint, options.committedCode), hash = sha(code);
  const env = envelope(chests, p);
  assert.deepEqual([env.bounds.left, env.bounds.top, env.width, env.height], [0, 0, 8, 8]);
  const counts = { 'requester-chest': chests.length };
  const footprint = { ...env, includes: 'the three requester chests only; the 8 x 8 box spans the lab group, everything else in it is the user\'s', counts, entities: chests.length };
  const tech = technologyClosure(p, [], ['requester-chest', 'passive-provider-chest', 'roboport', 'logistic-robot']);
  const extra = [];
  for (const n of [...Array(6)].map((_, i) => 'worker-robots-speed-' + (i + 1)).concat([...Array(3)].map((_, i) => 'worker-robots-storage-' + (i + 1)))) {
    const visit = name => { if (extra.includes(name) || tech.closure.includes(name)) return; for (const q of p.technologies[name].prerequisites || []) visit(q); extra.push(name); };
    visit(n);
  }
  const closure = [...tech.closure, ...extra];
  const tile = (c, e) => ({ x: c.col, y: c.row, entity: e.entity_number });
  const outputPorts = CHESTS.map((c, i) => ({ id: 'OUT-' + (i + 1), item: ITEM, kind: 'requester-chest', side: 'any', entity: chests[i].entity_number, chest: c.id, group: c.group, tile: { x: c.col, y: c.row }, world: world(c), request: z.requestPerChest, perMinute: +(TARGET / CHESTS.length).toFixed(1), existing: !!c.existing }));
  const inputPorts = [{ id: 'IN-1', item: ITEM, kind: 'logistic network', side: 'none', entity: null, from: 'passive provider chest of the pack line (brief 7)', world: PROVIDER, perMinute: TARGET }];
  const manifest = {
    schema: 1, id: '08-lab-link', revision: 1, candidateSha256: hash, requiredGameVersion: p.gameVersion, prototypeSha256: options.prototypeSha256,
    intendedUse: 'agricultural science packs from the pack line\'s passive provider chest to the labs by existing logistic robots: the requester chests at the labs and their requests',
    products: [], targets: { [ITEM]: TARGET }, equipment: { chests: 'requester-chest', robots: 'existing logistic-robot, 10 of them', roboports: 'existing, none added', labs: 'existing, none added', modules: 0, quality: 'normal' }, footprint,
    inputPorts, outputPorts, requests: outputPorts.map(o => ({ entity: o.entity, chest: o.chest, item: ITEM, amount: o.request, world: o.world })),
    anchor: { chest: 'E', world: ANCHOR }, provider: PROVIDER, roboports: ROBOPORTS.map(([x, y]) => ({ x, y })), machines: [], routes: [],
    technologyClosure: closure, requirements: tech.requirements.filter(r => !r.enabledByDefault).map(r => ({ recipe: r.recipe, technology: r.selected })),
    sizing: z, status: { static: 'static-audit.json', native: 'native-report.json; qualified only when that report passed for candidateSha256' },
  };
  return { blueprint, code, hash, manifest, footprint, ports: { candidateSha256: hash, inputs: inputPorts, outputs: outputPorts, power: null }, tech, chests };
}
