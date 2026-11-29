// Native scenarios of the jellynut processing blueprint, revision 6 (brief 3, belt-free). Minutes are converted to ticks here; control.lua only runs the list.
// Every scenario is its own game with a fresh import of the same string, on a Gleba surface laid out like the save around the tower. The jelly leaves by
// the robots from PJ1a/PJ1b to the requester chests RQ-J1 (262) and RQ-J2 (119) of the next blueprint, which the harness drains.
//   throttled    (a)(d)  jelly drained at exactly the target (27.4 fruit a minute of demand): 10 minutes warm-up, 30 measured: jelly 191 +-5 %, seeds >= 0.5 a minute,
//                         nothing starved, the oldest jelly drained at most 3 minutes old (it lives 4), a provider chest never above 95 + one swing
//   full chests  (b)     no demand from the start: requesters and both provider chests fill, the gate stops the arms, the chamber stalls, the tower stops, nothing lost; then drained
//   fuel cut     (c)     the nutrients provider empty for 12 minutes: the chamber stalls, no spoilage left anywhere; nutrients again: back to rate
//   ceiling      (e)     no demand, fruit taken off the tower output: what the tower delivers on its own
//   cold loop, bootstrap: seeds round the loop from 3 trees; the 10 hand nutrients of the brief
export const MINUTES = 3600;
export const DRAW_SHARE = 0.05, FLOOR_SEEDS = 0.5, RECOVERY_SHARE = 0.95, CEILING_FLOOR = 137, MAX_AGE = 3, SWING = 12, REQUESTS = [100, 100];
const SPOILAGE = { spoilage: true };
export function scenarios(m) {
  const target = m.targets.jelly, z = m.sizing, fruit = z.perMinute.jellynut, fuel = z.perMinute.nutrients;
  const cap = z.requests.jellyCapPerChest, PJ_MAX = cap + SWING;
  const recover = { recoverTo: { target, share: RECOVERY_SHARE, withinSeconds: 120, windowSeconds: 60 } };
  const phase = (name, minutes, extra = {}) => ({ name, ticks: minutes * MINUTES, nutrients: 'generous', draw: target, ...extra });
  const all = {
    throttled: {
      name: 'throttled', description: 'jelly drained from RQ-J1/RQ-J2 at the target; steady 30 minutes: rate, seeds, fuel, fruit, jelly age, provider chest cap',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 30, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, fuelRange: { min: +(fuel * 0.9).toFixed(2), max: +(fuel * 1.1).toFixed(2) }, fruitRange: { min: +(fruit * 0.95).toFixed(2), max: +(fruit * 1.05).toFixed(2) }, notStarved: { share: 0.02, shortage: 0.10 }, maxAge: MAX_AGE, pjMax: PJ_MAX, allowForeign: SPOILAGE, spoilBound: { pj: cap / 2, rq: 0 } } }),
      ],
    },
    'full chests': {
      name: 'full chests', description: 'trees ripen five minutes; no demand at all: requesters and both provider chests fill, the arms stop at 95, the chamber stalls, the tower stops, nothing lost; then drained',
      phases: [
        phase('trees ripen', 5, { nutrients: 'none', draw: 'all' }),
        phase('chests fill, no demand', 3, { draw: 'none', expect: { maxDrawn: 0, stopped: 1, towerStopped: 1, fruitBackedUp: 10, pjFull: cap, pjMax: PJ_MAX, noLoss: true } }),
        phase('release', 8, { draw: 'all', measureFrom: 2 * MINUTES, expect: { allowForeign: SPOILAGE, ...recover, minDrawn: target } }),
      ],
    },
    'fuel cut': {
      name: 'fuel cut', description: 'warm-up at the target; the nutrients provider empty 12 minutes; nutrients again',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('nutrients withheld', 12, { nutrients: 'none', draw: 'all', measureFrom: 6 * MINUTES, expect: { maxDrawn: 0, stopped: 4, towerStopped: 4, fruitBackedUp: 10, noSpoilageAtEnd: true } }),
        phase('nutrients supplied', 8, { draw: 'all', measureFrom: 2 * MINUTES, expect: { allowForeign: SPOILAGE, ...recover, minDrawn: target } }),
      ],
    },
    'cold loop': {
      name: 'cold loop', description: 'only 3 jellystems stand and no seed anywhere: the loop (seeds to S3, the robots, RQ-S2, the tower) keeps the target for an hour',
      plant: 3,
      phases: [
        phase('warm-up', 30, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 60, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, minTreesEnd: 3, notStarved: { share: 0.02, shortage: 0.10 }, allowForeign: SPOILAGE, spoilBound: { pj: cap / 2, rq: 0 } } }),
      ],
    },
    bootstrap: {
      name: 'bootstrap', description: 'nothing offered as fuel: the trees ripen five minutes, then 10 nutrients are put into the chamber by hand (the brief\'s bootstrap) and what they make is counted',
      phases: [
        phase('trees ripen', 5, { nutrients: 'none', draw: 'all' }),
        phase('10 nutrients by hand', 5, { nutrients: 'none', draw: 'all', handFuel: 10, expect: { minJellyTotal: 60, allowForeign: SPOILAGE } }),
      ],
    },
    ceiling: {
      name: 'ceiling', description: 'no demand: every fruit taken off the tower output, seeds topped up, chamber without fuel',
      phases: [
        phase('no demand', 35, { nutrients: 'none', draw: 'none', fruitSink: true, topUpSeeds: true, measureFrom: 15 * MINUTES, expect: { ceiling: CEILING_FLOOR } }),
      ],
    },
    'cap 95': {
      name: 'cap 95', cap: 95, description: 'the brief\'s cap of 95 jelly (one minute) per provider chest instead of the blueprint\'s ' + cap + ' (the harness changes only the two circuit constants after the import): jelly drained at the target; the waste of the chest nobody draws from is measured, not a failure',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 30, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, maxAge: MAX_AGE, pjMax: 95 + SWING, allowForeign: SPOILAGE } }),
      ],
    },
    'requests 262-119': {
      name: 'requests 262-119', requests: [262, 119], description: 'the brief\'s two minute requests of the next blueprint (RQ-J1 262, RQ-J2 119, above the 100 a jelly stack holds): jelly drained at the target; the age at the draw and the waste are measured, the waste is not a failure',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 30, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, maxAge: MAX_AGE, allowForeign: SPOILAGE } }),
      ],
    },
    'requests 131-60': {
      name: 'requests 131-60', requests: [131, 60], description: 'one minute requests (RQ-J1 131, RQ-J2 60): jelly drained at the target; age and waste measured',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 30, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, maxAge: MAX_AGE, allowForeign: SPOILAGE } }),
      ],
    },
  };
  return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { requests: REQUESTS, ...v }]));
}
