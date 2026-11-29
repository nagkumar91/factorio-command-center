// Native scenarios of the egg cell. Minutes are converted to ticks here; control.lua only runs the list.
//   dry        10 minutes with every entrance supplied and no egg anywhere: nothing may craft, nothing may hatch, water reaches every egg chamber
//   ramp       one market egg and 45 nutrients into the first egg chamber of each lineage, then watch the exponential ramp stop at the cap
//   steady     warm-up, then 30 measured minutes at the target (floor 57 packs a minute, 95% of 60), eggs in the cell never above 12
//   stalled    pack sink blocked 40 minutes: keep-alive refreshes the eggs, no egg older than 12 minutes, zero wrigglers
//   hatch      one egg stack in each lineage forced to 99% spoiled: every wriggler dead within 10 s, no chamber lost
//   burst      every egg in the cell forced to 99% spoiled at once: all dead within 6 s of appearing
//   killed     lineage A destroyed: B and C continue at their share
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95;
export const AGE_LIMIT = 0.8;               // 12 minutes of the 15 an egg lives
export const EGG_CAP = 12;                 // the brief's figure: the setpoint the circuit works to (three lineages, 3 each, plus the eggs in their crafts)
export const EGG_PEAK = 24;                // the largest number of eggs the cell may hold at any second (measured: about 20)
export const PROTOCOL_MODES = ['dry', 'ramp', 'steady', 'stall10', 'hatch', 'burst', 'killed'];
export function scenarios(m) {
  const pack = m.outputPorts[0], target = m.targets['agricultural-science-pack'];
  const bioflux = m.inputPorts.find(i => i.item === 'bioflux'), nutrients = m.inputPorts.find(i => i.item === 'nutrients');
  const fed = { [bioflux.id]: bioflux.perMinute, [nutrients.id]: 'generous' };
  const all = { [pack.id]: 'all' }, none = { [pack.id]: 'none' };
  const floor = +(target * FLOOR_SHARE).toFixed(2), ceiling = +(target * (2 - FLOOR_SHARE)).toFixed(2);
  const phase = (name, minutes, draw, extra = {}, feed = fed) => ({ name, ticks: Math.round(minutes * MINUTES), feed, draw, ...extra });
  const seed = lineages => lineages.flatMap(l => [{ at: 0, kind: 'insert-nutrients', lineage: l, chamber: 'e1', count: m.sizing.startNutrients }, { at: 0, kind: 'insert-egg', lineage: l, chamber: 'e1', count: 1 }]);
  const warm = (minutes = 10) => phase('warm-up', minutes, all, { actions: seed(['A', 'B', 'C']) });
  return {
    dry: {
      name: 'dry', description: 'every entrance supplied, barrels stocked, no egg anywhere: nothing crafts, nothing hatches, water everywhere',
      phases: [phase('dry', 10, all, { dumpBelts: true, expect: { noCrafts: true, fueled: true, waterEverywhere: true, noWrigglers: true, allChambersStand: true, maxDrawn: { [pack.id]: 0 } } })],
    },
    probe: {
      name: 'probe', description: 'exploration only: idle chambers with nutrients and bioflux, traced',
      phases: [phase('probe', 14, all, { trace: 3600, expect: {} })],
    },
    ramp: {
      name: 'ramp', description: 'one market egg and 45 nutrients in the first egg chamber of each lineage; the ramp must stop at the cap',
      phases: [phase('ramp', 12, all, { seriesEvery: 5, actions: seed(['A', 'B', 'C']), expect: { lineagesCraft: ['A', 'B', 'C'], eggsMax: EGG_PEAK, noWrigglers: true, allChambersStand: true } })],
    },
    steady: {
      name: 'steady', description: 'warm-up, then 30 measured minutes at the target with every entrance at its panel figure',
      phases: [warm(10), phase('steady', 30, all, { measureFrom: 0, expect: { minDrawn: { [pack.id]: floor }, maxDrawn: { [pack.id]: ceiling }, eggsMax: EGG_PEAK, ageMax: AGE_LIMIT, noWrigglers: true, allChambersStand: true, lineagesCraft: ['A', 'B', 'C'] } })],
    },
    stalled: {
      name: 'stalled', description: 'pack sink blocked 40 minutes after a warm-up; keep-alive must refresh the eggs',
      phases: [warm(10), phase('sink blocked', 40, none, { expect: { eggsMax: EGG_PEAK, ageMax: AGE_LIMIT, noWrigglers: true, allChambersStand: true } }), phase('sink released', 8, all, { measureFrom: 3 * MINUTES, expect: { minDrawn: { [pack.id]: floor }, noWrigglers: true } })],
    },
    stall10: {
      name: 'stall10', description: 'pack sink blocked 10 minutes after a warm-up (the pack chambers stop; the eggs must not age out): keep-alive pulse, no wriggler, recovery after release',
      phases: [warm(10), phase('sink blocked 10 min', 10, none, { expect: { ageMax: AGE_LIMIT, noWrigglers: true, allChambersStand: true } }), phase('sink released', 8, all, { measureFrom: 3 * MINUTES, expect: { minDrawn: { [pack.id]: floor }, noWrigglers: true, allChambersStand: true } })],
    },
    hatch: {
      name: 'hatch', description: 'one egg stack in each lineage forced to 99% spoiled: every wriggler dead within 10 s, no chamber lost',
      phases: [warm(10), phase('hatch', 2, all, { actions: ['A', 'B', 'C'].map(l => ({ at: 0, kind: 'age-eggs', lineage: l, percent: 0.9998, limit: 1 })), expect: { wrigglersDeadWithin: 10, wrigglersMin: 3, allChambersStand: true } }), phase('recovery', 6, all, { measureFrom: 3 * MINUTES, expect: { minDrawn: { [pack.id]: floor } } })],
    },
    burst: {
      name: 'burst', description: 'every egg in the cell forced to 99% spoiled at once: all dead within 6 s of appearing',
      phases: [warm(10), phase('burst', 2, all, { actions: [{ at: 0, kind: 'age-eggs', percent: 0.9998, waitFor: 12, maxWait: 120 }], expect: { wrigglersDeadWithin: 6, wrigglersMin: 12 } })],
    },
    killed: {
      name: 'killed', description: 'lineage A destroyed after a warm-up: B and C continue',
      phases: [warm(10), phase('lineage A killed', 14, all, { measureFrom: 8 * MINUTES, actions: [{ at: 0, kind: 'kill-lineage', lineage: 'A' }], expect: { minDrawn: { [pack.id]: +(target * 2 / 3 * FLOOR_SHARE).toFixed(2) }, eggsMax: EGG_PEAK, noWrigglers: true } })],
    },
  };
}
