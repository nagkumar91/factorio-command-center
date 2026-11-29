// Native scenarios of the lab link. Minutes are converted to ticks here; control.lua only runs the list.
// The pack line puts `feed` packs a minute into the provider chest; the labs take `sink` packs a minute out of the three requester chests
// (an equal share each; 'all' takes everything there is, 'none' takes nothing). Every scenario is its own game with a fresh import of the same string.
//   steady        (a) 15 bots, 60 a minute fed and taken: 10 minutes warm-up, 30 measured (delivered at least 58, provider flat); (e) no robot ever at zero energy
//   eight bots    (b) 8 bots, labs ask 60 a minute: the delivery the bots can carry (the margin; the brief says about 34 a minute)
//   labs blocked  (c) labs stop taking for 10 minutes while the pack line keeps feeding, then take everything: nothing lost, delivery recovers
//   roboport off  (d) the roboport at (176,126), on the line next to the block, is removed after 10 minutes of steady delivery: the bots reroute, delivery recovers
export const MINUTES = 3600;
export const TARGET = 60;
export const FLOOR = 58;
export const RECOVERY_SHARE = 0.95;
export const REMOVED_ROBOPORT = [176, 126];
export function scenarios(m) {
  const phase = (name, minutes, feed, sink, extra = {}) => ({ name, ticks: minutes * MINUTES, feed, sink, ...extra });
  const roboportIndex = m.roboports.findIndex(r => r.x === REMOVED_ROBOPORT[0] && r.y === REMOVED_ROBOPORT[1]);
  return {
    steady: {
      name: 'steady', bots: 15, description: '15 robots; the pack line feeds 60 a minute and the labs take 60 a minute: warm-up, then 30 measured minutes',
      phases: [phase('warm-up', 10, TARGET, TARGET), phase('steady', 30, TARGET, TARGET, { measureFrom: 0, expect: { minDelivered: FLOOR, maxProviderDrift: 40, network: 1 } })],
    },
    'eight bots': {
      name: 'eight bots', bots: 8, description: '8 robots; the labs ask for 60 a minute and the pack line has it: what 8 robots carry (the brief: about 34 a minute)',
      phases: [phase('warm-up', 10, TARGET, TARGET), phase('eight bots', 20, TARGET, TARGET, { expect: { minDelivered: 28, maxDelivered: 46, network: 1 } })],
    },
    'labs blocked': {
      name: 'labs blocked', bots: 15, description: '15 robots; steady, then the labs take nothing for 10 minutes (requester chests full) while the pack line keeps feeding, then the labs take everything',
      phases: [
        phase('warm-up', 10, TARGET, TARGET),
        phase('labs blocked', 10, TARGET, 'none', { expect: { maxDelivered: 0, minProviderGrowth: 400 } }),
        phase('labs released', 15, TARGET, 'all', { measureFrom: 5 * MINUTES, expect: { minDelivered: 58, recoverTo: { target: TARGET, share: RECOVERY_SHARE, withinSeconds: 120, windowSeconds: 60 } } }),
      ],
    },
    'roboport off': {
      name: 'roboport off', bots: 15, description: `15 robots; steady for 10 minutes, then the roboport at (${REMOVED_ROBOPORT}) is removed: the bots reroute, delivery recovers`,
      phases: [
        phase('warm-up', 10, TARGET, TARGET),
        phase('steady', 10, TARGET, TARGET, { expect: { minDelivered: FLOOR } }),
        phase('roboport removed', 15, TARGET, TARGET, { events: [{ at: 1, roboport: roboportIndex + 1 }], measureFrom: 5 * MINUTES, expect: { minDelivered: FLOOR, network: 1, recoverTo: { target: TARGET, share: RECOVERY_SHARE, withinSeconds: 120, windowSeconds: 60 } } }),
      ],
    },
  };
}
