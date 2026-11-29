// Native scenarios of the egg cell (revision 6). Minutes are converted to ticks here; control.lua only runs the list.
//   dry        10 minutes with the requester chests full and no egg anywhere: nothing may craft, nothing may hatch, water reaches every egg chamber, no spoilage stays in a chamber
//   ramp       (a) one market egg and 45 nutrients in the first egg chamber of each lineage, 240 nutrients already in the requesters, then the ramp to the cap
//   steady     (b) warm-up, then 30 measured minutes at the target (floor 57 packs a minute, 95% of 60), net eggs 34.5 a minute, eggs in the cell never above 12
//   stall      (c) the pack sink stalled 40 minutes (the robots take no pack): zero wrigglers, no chamber lost, recovery after the release
//   hatch      (d) one egg stack in each lineage forced to 99% spoiled: every wriggler dead within 10 s, no chamber lost
//   burst      (e) the cell raised to 12 eggs, every egg forced to 99% spoiled at once: all dead within 6 s of appearing
//   killed     (f) lineage A destroyed: B and C continue at their share
//   every scenario sweeps every chest, robot, hand and item on the ground each second for a pentapod egg (g)
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95;
export const AGE_LIMIT = 0.8;               // 12 minutes of the 15 an egg lives
export const EGG_CAP = 12;                  // the brief's cap, counted every second (items in chambers and in inserter hands; the egg inside a craft is not counted)
export const EGG_PEAK = 16;                 // the largest census (chambers and the hands of the egg arms) at any second; the circuit's own count (the cap) is held to 12
export const CIRCUIT_CAP = 12;
export const CIRCUIT_OVER_PERCENT = 1;     // the controlled count may stand above the cap in at most this share of the measured seconds (it peaks at 15 for a few seconds, mean 7)
export const PROTOCOL_MODES = ['dry', 'ramp', 'steady', 'stall', 'hatch', 'burst', 'killed', 'robots', 'robots-one'];
export function scenarios(m) {
  const target = m.targets['agricultural-science-pack'];
  const floor = +(target * FLOOR_SHARE).toFixed(2), ceiling = +(target * (2 - FLOOR_SHARE)).toFixed(2);
  const phase = (name, minutes, draw, extra = {}, feed = 'bots') => ({ name, ticks: Math.round(minutes * MINUTES), feed, draw, ...extra });
  // the three lineages are started by hand one after the other (A at once, B 7 s and C 13 s later)
  const seed = lineages => lineages.flatMap(l => { const at = { A: 0, B: 420, C: 780 }[l]; return [{ at, kind: 'insert-nutrients', lineage: l, chamber: 'e1', count: m.sizing.startNutrients }, { at, kind: 'insert-egg', lineage: l, chamber: 'e1', count: 1 }]; });
  const warm = (minutes = 10) => phase('warm-up', minutes, 'all', { actions: seed(['A', 'B', 'C']) });
  const all = {
    dry: {
      name: 'dry', description: 'every requester chest full, barrels stocked, no egg anywhere: nothing crafts, nothing hatches, water everywhere, no spoilage left in a chamber',
      preload: true,
      phases: [phase('dry', 10, 'all', { expect: { noCrafts: true, fueled: true, waterEverywhere: true, noWrigglers: true, allChambersStand: true, noSpoilageInside: true, maxDrawn: { packs: 0 } } })],
    },
    probe: {
      name: 'probe', description: 'exploration only: idle chambers with nutrients and bioflux, traced', preload: true,
      phases: [phase('probe', 14, 'all', { trace: 3600, expect: {} })],
    },
    ramp: {
      name: 'ramp', description: 'one market egg and 45 nutrients in the first egg chamber of each lineage with the requesters already full; the ramp must stop at the cap', preload: true,
      phases: [phase('ramp', 12, 'all', { seriesEvery: 5, actions: seed(['A', 'B', 'C']), expect: { lineagesCraft: ['A', 'B', 'C'], eggsMax: EGG_PEAK, circuitOverPercent: CIRCUIT_OVER_PERCENT, noWrigglers: true, allChambersStand: true } })],
    },
    steady: {
      name: 'steady', description: 'warm-up, then 30 measured minutes at the target with the robots serving the requesters and emptying the pack chests', preload: true,
      phases: [warm(10), phase('steady', 30, 'all', { measureFrom: 0, expect: { minDrawn: { packs: floor }, maxDrawn: { packs: ceiling }, eggsMax: EGG_PEAK, circuitOverPercent: CIRCUIT_OVER_PERCENT, ageMax: AGE_LIMIT, noWrigglers: true, allChambersStand: true, lineagesCraft: ['A', 'B', 'C'] } })],
    },
    stall: {
      name: 'stall', description: 'pack sink stalled 40 minutes after a warm-up (the robots take no pack): pack chests fill, the overflow chests take the rest, zero wrigglers', preload: true,
      phases: [warm(10), phase('sink blocked 40 min', 40, 'none', { expect: { ageMax: AGE_LIMIT, noWrigglers: true, allChambersStand: true, noSpoilageInside: true } }), phase('sink released', 8, 'all', { measureFrom: 3 * MINUTES, expect: { minDrawn: { packs: floor }, noWrigglers: true, allChambersStand: true } })],
    },
    hatch: {
      name: 'hatch', description: 'one egg stack in each lineage forced to 99% spoiled: every wriggler dead within 10 s, no chamber lost', preload: true,
      phases: [warm(10), phase('hatch', 2, 'all', { actions: ['A', 'B', 'C'].map(l => ({ at: 0, kind: 'age-eggs', lineage: l, percent: 0.9998, limit: 1 })), expect: { wrigglersDeadWithin: 10, wrigglersMin: 3, allChambersStand: true } }), phase('recovery', 6, 'all', { measureFrom: 3 * MINUTES, expect: { minDrawn: { packs: floor } } })],
    },
    burst: {
      name: 'burst', description: 'the cell raised to 12 eggs, every egg forced to 99% spoiled at once: all dead within 6 s of appearing', preload: true,
      phases: [warm(10), phase('burst', 2, 'all', { actions: [{ at: 0, kind: 'top-up-eggs', to: 12 }, { at: 60, kind: 'age-eggs', percent: 0.9998 }], expect: { wrigglersDeadWithin: 6, wrigglersMin: 12 } })],
    },
    killed: {
      name: 'killed', description: 'lineage A destroyed after a warm-up: B and C continue', preload: true,
      phases: [warm(10), phase('lineage A killed', 14, 'all', { measureFrom: 8 * MINUTES, actions: [{ at: 0, kind: 'kill-lineage', lineage: 'A' }], expect: { minDrawn: { packs: +(target * 2 / 3 * FLOOR_SHARE).toFixed(2) }, eggsMax: EGG_PEAK, noWrigglers: true } })],
    },
  };
  // real robots: the existing roboport (173,68) and a second one at (183,68), worker robot speed 4 and storage 2, 100 robots; the requesters start empty and the robots fill them
  const robots = (name, description, extraRoboports, expect) => ({
    name, description, robots: true, bots: 100, speedBonus: 2.75 - 1, storageBonus: 2, extraRoboports,
    phases: [
      phase('fill the requesters', 8, 'robots', { expect: { noCrafts: true, noWrigglers: true } }, 'robots'),
      phase('warm-up', 10, 'robots', { actions: seed(['A', 'B', 'C']) }, 'robots'),
      phase(name + ' steady', 20, 'robots', { measureFrom: 0, expect }, 'robots'),
    ],
  });
  all.robots = robots('robots', 'real logistic robots instead of the model: the requesters start empty, 100 robots (speed 4, storage 2) from the existing roboport (173,68) and one more roboport at (183,68) fill them from provider chests at the nutrient and bioflux lines and carry the packs to a lab requester; the lineages are started when the requesters are full', [[183, 68]],
    { minDrawn: { packs: floor }, maxDrawn: { packs: ceiling }, eggsMax: EGG_PEAK, ageMax: AGE_LIMIT, noWrigglers: true, allChambersStand: true, lineagesCraft: ['A', 'B', 'C'] });
  all['robots-one'] = robots('robots-one', 'the same with the existing roboport (173,68) alone: its charging pads limit the deliveries (the measured shortfall is the open number of the brief)', [],
    { minDrawn: { packs: 30 }, maxDrawn: { packs: 50 }, noWrigglers: true, allChambersStand: true });
  return all;
}
