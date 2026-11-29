// Native scenarios of the jellynut processing blueprint (brief 3). Minutes are converted to ticks here; control.lua only runs the list.
// Every scenario is its own game with a fresh import of the same string, on a Gleba surface laid out like the save around the tower.
//   throttled   (a)(b)(e) jelly exit drawn at exactly the target (27.4 fruit a minute of demand): 10 minutes warm-up, 30 measured: jelly 191 +-5%, seeds >= 0.5,
//                         nothing starved; then the jelly exit blocked 4 minutes (the chamber stalls, fruit backs up, the tower stops, nothing lost), then released
//   fuel cut    (c)       the nutrients entrance empty for 12 minutes: the chamber stalls, no spoilage on the exit; nutrients again: back to rate
//   ceiling     (d)       no demand at all (every fruit taken off the fruit belt, the tower's seeds topped up, the chamber idle): what the tower and its two arms deliver
// The transit of jelly from the chamber's exit belts to J-OUT (e) is timed in the first scenario.
export const MINUTES = 3600;
export const DRAW_SHARE = 0.05, FLOOR_SEEDS = 0.5, RECOVERY_SHARE = 0.95, CEILING_FLOOR = 150;
const SPOILAGE = { spoilage: true };
export function scenarios(m) {
  const target = m.targets.jelly, z = m.sizing, fruit = z.perMinute.jellynut, fuel = z.perMinute.nutrients;
  const recover = { recoverTo: { target, share: RECOVERY_SHARE, withinSeconds: 120, windowSeconds: 60 } };
  const phase = (name, minutes, extra = {}) => ({ name, ticks: minutes * MINUTES, nutrients: 'generous', draw: target, ...extra });
  return {
    throttled: {
      name: 'throttled', description: 'jelly drawn at the target; steady 30 minutes; the jelly exit blocked 4 minutes; released',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 30, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, fuelRange: { min: +(fuel * 0.9).toFixed(2), max: +(fuel * 1.1).toFixed(2) }, fruitRange: { min: +(fruit * 0.95).toFixed(2), max: +(fruit * 1.05).toFixed(2) }, notStarved: { share: 0.02, shortage: 0.10 } } }),
        phase('jelly exit blocked', 4, { draw: 'none', expect: { maxDrawn: 0, stopped: 2, towerStopped: 2, fruitBackedUp: 3, noLoss: true } }),
        phase('release', 8, { draw: 'all', measureFrom: 2 * MINUTES, expect: { allowForeign: SPOILAGE, ...recover, minDrawn: target } }),
      ],
    },
    'fuel cut': {
      name: 'fuel cut', description: 'warm-up at the target; the nutrients entrance empty 12 minutes; nutrients again',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('nutrients withheld', 12, { nutrients: 'none', draw: 'all', measureFrom: 6 * MINUTES, expect: { maxDrawn: 0, stopped: 4, towerStopped: 4, fruitBackedUp: 3 } }),
        phase('nutrients supplied', 8, { draw: 'all', measureFrom: 2 * MINUTES, expect: { allowForeign: SPOILAGE, ...recover, minDrawn: target } }),
      ],
    },
    'cold loop': {
      name: 'cold loop', description: 'only 3 jellystems stand and no seed anywhere: the loop (seeds to the provider chest, the roboport, the requester chest, the tower) keeps the target for an hour',
      plant: 3,
      phases: [
        phase('warm-up', 15, { expect: { allowForeign: SPOILAGE } }),
        phase('steady', 60, { expect: { drawRange: { min: +(target * (1 - DRAW_SHARE)).toFixed(2), max: +(target * (1 + DRAW_SHARE)).toFixed(2) }, minSeeds: FLOOR_SEEDS, minTreesEnd: 3, notStarved: { share: 0.02, shortage: 0.10 } } }),
      ],
    },
    bootstrap: {
      name: 'bootstrap', description: 'nothing on the nutrients entrance: the trees ripen five minutes, then 10 nutrients are put into the chamber by hand (the brief\'s bootstrap) and what they make is counted',
      phases: [
        phase('trees ripen', 5, { nutrients: 'none', draw: 'all' }),
        phase('10 nutrients by hand', 5, { nutrients: 'none', draw: 'all', handFuel: 10, expect: { minJellyTotal: 60, allowForeign: SPOILAGE } }),
      ],
    },
    'long block': {
      name: 'long block', description: 'warm-up at the target; the jelly exit blocked 15 minutes with nutrients still offered (they spoil standing on the entrance tile and in the fuel slot); released',
      phases: [
        phase('warm-up', 10, { expect: { allowForeign: SPOILAGE } }),
        phase('jelly exit blocked', 15, { draw: 'none', expect: { maxDrawn: 0, stopped: 3 } }),
        phase('release', 10, { draw: 'all', measureFrom: 4 * MINUTES, expect: { allowForeign: SPOILAGE, ...recover, minDrawn: target } }),
      ],
    },
    ceiling: {
      name: 'ceiling', description: 'no demand: every fruit taken off the belt, seeds topped up, chamber without fuel',
      phases: [
        phase('no demand', 35, { nutrients: 'none', draw: 'none', fruitSink: true, topUpSeeds: true, measureFrom: 15 * MINUTES, expect: { ceiling: CEILING_FLOOR } }),
      ],
    },
  };
}
