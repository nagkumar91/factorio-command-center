// Native scenarios of the revision-6 agricultural pack line. Minutes are converted to ticks here; control.lua only runs the list.
// The robots are real (the roboport (173,68) with 100 logistic robots, storage bonus 2, speed 8.25 tiles/s): bioflux goes from the provider chest PB
// (180.5,61.5) to the three requester chests, packs from the three provider chests to a lab-side requester chest, whose contents the harness removes at
// the phase rate (the labs). The three pack chambers are stand-ins for the egg cell's; the harness keeps each stocked with pentapod eggs (put straight
// into the chamber, never into any chest or robot) and with nutrients as fuel. Every scenario is its own game with a fresh import of the same string.
//   steady         (a)+(b) PB gets 34.5 bioflux a minute, no robot takes packs: each chamber gets its share, packs reach the provider chests at 60 a minute
//   robots take    (d) the labs take 60 packs a minute through the robots: the provider chests stay flat, the labs get 60
//   chest full     (c) alarm below and at 12 stacks x 80%; provider chests at 9,600 for 40 minutes: chambers stall, alarm lit, nothing lost; then emptied: recovery
//   bioflux stalled  PB gets nothing for 10 minutes: chambers stop, nothing lost, recovery
//   limit          bioflux unlimited, labs take all: what the line makes at its limit
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95;          // of 60 a minute
export const CHAMBER_SHARE = 0.9;         // no chamber below 90% of its share (brief)
export const RECOVERY_SHARE = 0.95;
export function scenarios(m) {
  const target = m.targets['agricultural-science-pack'], floor = +(target * FLOOR_SHARE).toFixed(2), ceil = +(target * (2 - FLOOR_SHARE)).toFixed(2);
  const share = +(m.sizing.perMinute.perChamberBioflux * CHAMBER_SHARE).toFixed(2);
  const flux = +m.sizing.perMinute.bioflux.toFixed(2), ceiling = m.sizing.request.ceiling;
  const chest = m.sizing.chest;
  const phase = (name, minutes, feed, labs, extra = {}) => ({ name, ticks: minutes * MINUTES, feed, labs, ...extra });
  const recover = { recoverTo: { target, share: RECOVERY_SHARE, withinSeconds: 150, windowSeconds: 60 } };
  return {
    steady: {
      name: 'steady', description: `PB gets ${flux} bioflux a minute, no robot takes packs: warm-up then 30 minutes measured`,
      phases: [
        phase('warm-up', 10, flux, 'off'),
        phase('steady', 30, flux, 'off', { expect: { minPacksMade: floor, minArrived: floor, maxArrived: ceil, fedRange: { min: +(flux * 0.97).toFixed(2), max: +(flux * 1.03).toFixed(2) }, minCraftsEach: share, allChambersCraft: true, requesterAtMost: ceiling, alarm: 'off', conserved: true } }),
      ],
    },
    'robots take': {
      name: 'robots take', description: 'the labs take 60 packs a minute through the robots: steady state, the provider chests stay flat',
      phases: [
        phase('warm-up', 10, flux, target),
        phase('steady', 25, flux, target, { measureFrom: 5 * MINUTES, expect: { minPacksMade: floor, labsAtLeast: floor, providerFlat: 60, minCraftsEach: share, requesterAtMost: ceiling, alarm: 'off', conserved: true } }),
      ],
    },
    'chest full': {
      name: 'chest full', description: `alarm at 80% of 12 stacks (${chest.alarmAt} of ${chest.alarmCapacity}), provider chests filled to ${chest.capacity} for 40 minutes, then emptied`,
      phases: [
        phase('below the alarm', 1, 'none', 'off', { chestSet: chest.alarmAbove, expect: { alarm: 'off' } }),
        phase('at the alarm', 1, 'none', 'off', { chestSet: chest.alarmAt, expect: { alarm: 'on' } }),
        phase('chests empty again', 1, 'none', 'off', { chestSet: 0, expect: { alarm: 'off' } }),
        phase('warm-up', 5, flux, 'off'),
        phase('chest full', 40, flux, 'off', { chestSet: chest.capacity, measureFrom: 10 * MINUTES, expect: { providersAre: chest.capacity, stopped: 5, alarm: 'on', requesterAtMost: ceiling, conserved: true } }),
        phase('chests emptied', 15, flux, 'off', { chestSet: 0, measureFrom: 5 * MINUTES, expect: { minPacksMade: floor, alarm: 'off', requesterAtMost: ceiling, conserved: true, ...recover } }),
      ],
    },
    'bioflux stalled': {
      name: 'bioflux stalled', description: 'PB gets nothing for 10 minutes, then bioflux again',
      phases: [
        phase('warm-up', 10, flux, target),
        phase('bioflux stalled', 10, 'none', target, { measureFrom: 5 * MINUTES, expect: { stopped: 5, requesterAtMost: ceiling, conserved: true } }),
        phase('bioflux again', 15, flux, target, { measureFrom: 5 * MINUTES, expect: { minPacksMade: floor, requesterAtMost: ceiling, conserved: true, ...recover } }),
      ],
    },
    limit: {
      name: 'limit', description: 'bioflux unlimited, eggs unlimited, the labs take every pack: what the line makes at its limit',
      phases: [
        phase('warm-up', 10, 'generous', 'all', { eggs: 'plenty' }),
        phase('at the limit', 20, 'generous', 'all', { eggs: 'plenty', expect: { minPacksMade: target, requesterAtMost: ceiling, conserved: true } }),
      ],
    },
  };
}
