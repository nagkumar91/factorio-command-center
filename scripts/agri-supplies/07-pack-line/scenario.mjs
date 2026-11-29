// Native scenarios of the agricultural pack line. Minutes are converted to ticks here; control.lua only runs the list.
// The bioflux entrance is offered exactly the figure on its panel (items put on the entrance belt at that rate) unless a phase says otherwise. The three pack
// chambers are stand-ins for the egg cell's: the harness keeps each stocked with pentapod eggs (put straight into the chamber, never on this blueprint) and
// with nutrients as fuel, nothing else. The chest is emptied (a stand-in for the lab robots) at the rate a phase says, or not at all.
// Every scenario is its own game with a fresh import of the same string.
//   steady           (a)+(b) 10 minutes warm-up, 30 measured: bioflux 34.5 a minute in, chest not emptied: every chamber gets its share, packs reach the chest at 60 a minute
//   chest full       (c) alarm below and at 80%; chest filled to 9,600: collector backs up, chambers stall, alarm lit, nothing lost; then emptied fast: recovery, alarm off
//   chest emptied    (d) robots empty the chest at 60 a minute: the chest level stays flat
//   bioflux stalled  (e) belt stalled 10 minutes: chambers stop, nothing lost, recovery
//   eggs plentiful   eggs not limiting: the line feeds the chambers in belt order (A, B, C); the total is still 60 a minute
//   overfed          bioflux offered without limit and the chest emptied at once: what the line makes at its limit
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95;          // of 60 a minute
export const CHAMBER_SHARE = 0.9;         // no chamber below 90% of its share (brief)
export const RECOVERY_SHARE = 0.95;
export function scenarios(m) {
  const feed = m.inputPorts[0], out = m.outputPorts[0];
  const target = m.targets['agricultural-science-pack'], floor = +(target * FLOOR_SHARE).toFixed(2), ceil = +(target * (2 - FLOOR_SHARE)).toFixed(2);
  const share = +(m.sizing.perMinute.perChamberBioflux * CHAMBER_SHARE).toFixed(2);
  const fed = { [feed.id]: feed.perMinute };
  const chest = m.sizing.chest;
  const none = { [out.id]: 'none' };
  const phase = (name, minutes, draw, extra = {}, feeds = fed) => ({ name, ticks: minutes * MINUTES, feed: feeds, draw, ...extra });
  const recover = { recoverTo: { targets: { [out.id]: target }, share: RECOVERY_SHARE, withinSeconds: 150 } };
  return {
    steady: {
      name: 'steady', description: 'bioflux offered exactly 34.5 a minute, chest not emptied: warm-up then 30 minutes measured',
      phases: [
        phase('warm-up', 10, none),
        phase('steady', 30, none, { expect: { minArrived: { [out.id]: floor }, maxArrived: { [out.id]: ceil }, minCraftsEach: share, fedRange: { [feed.id]: { min: feed.perMinute * 0.97, max: feed.perMinute * 1.03 } }, allChambersCraft: true, alarm: 'off', conserved: true } }),
      ],
    },
    'chest full': {
      name: 'chest full', description: 'alarm at 80% (7,680 of 9,600), chest filled, collector backed up for 20 minutes, then emptied fast',
      phases: [
        phase('below the alarm', 1, none, { chestSet: chest.alarmAbove, expect: { alarm: 'off' } }, { [feed.id]: 'none' }),
        phase('at the alarm', 1, none, { chestSet: chest.alarmAt, expect: { alarm: 'on' } }, { [feed.id]: 'none' }),
        phase('chest empty again', 1, none, { chestSet: 0, expect: { alarm: 'off' } }, { [feed.id]: 'none' }),
        phase('warm-up', 5, none),
        phase('chest full', 20, none, { chestSet: chest.capacity, measureFrom: 10 * MINUTES, expect: { maxArrived: { [out.id]: 0 }, stopped: 5, alarm: 'on', chestAtLeast: chest.capacity, chestAtMost: chest.capacity, conserved: true } }),
        phase('chest emptied', 15, { [out.id]: 400 }, { measureFrom: 5 * MINUTES, expect: { minArrived: { [out.id]: floor }, alarm: 'off', conserved: true, ...recover } }),
      ],
    },
    'chest emptied': {
      name: 'chest emptied', description: 'robots take 60 packs a minute from the chest: steady state, the level stays flat',
      phases: [
        phase('warm-up', 10, { [out.id]: target }),
        phase('steady', 25, { [out.id]: target }, { measureFrom: 5 * MINUTES, expect: { minArrived: { [out.id]: floor }, chestFlat: 60, minCraftsEach: share, alarm: 'off', conserved: true } }),
      ],
    },
    'bioflux stalled': {
      name: 'bioflux stalled', description: 'bioflux belt stalled 10 minutes, then released',
      phases: [
        phase('warm-up', 10, { [out.id]: target }),
        phase('bioflux stalled', 10, { [out.id]: target }, { measureFrom: 5 * MINUTES, expect: { maxArrived: { [out.id]: 0 }, stopped: 5, conserved: true }, }, { [feed.id]: 'none' }),
        phase('bioflux again', 15, { [out.id]: target }, { measureFrom: 5 * MINUTES, expect: { minArrived: { [out.id]: floor }, conserved: true, ...recover } }),
      ],
    },
    'eggs plentiful': {
      name: 'eggs plentiful', description: 'every chamber has all the eggs it can use (the egg cell is not the limit): the bioflux line feeds the chambers in the order of the belt, packs still reach 60 a minute',
      phases: [
        phase('warm-up', 10, none, { eggs: 'plenty' }),
        phase('steady', 30, none, { eggs: 'plenty', expect: { minArrived: { [out.id]: floor }, maxArrived: { [out.id]: ceil }, conserved: true } }),
      ],
    },
    overfed: {
      name: 'overfed', description: 'bioflux kept full and the chest emptied at once: the line at its limit',
      phases: [
        phase('warm-up', 10, { [out.id]: 'all' }, { eggs: 'plenty' }, { [feed.id]: 'generous' }),
        phase('at the limit', 20, { [out.id]: 'all' }, { eggs: 'plenty', expect: { minArrived: { [out.id]: target }, conserved: true } }, { [feed.id]: 'generous' }),
      ],
    },
  };
}
