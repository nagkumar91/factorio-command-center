// Native scenarios of the biflux blueprint. Minutes are converted to ticks here; control.lua only runs the list.
// Every entrance is offered exactly the figure on its panel (items put on the entrance belt at that rate; the nutrient-chamber stand-in chest for
// IN-4) unless a phase says otherwise. The two exits are drawn at the brief's rates (OUT-1 into the nutrient chamber 76.1 a minute, OUT-2 on the
// bioflux belt 34.5 a minute: that is what those consumers take) unless a phase says otherwise. Every scenario is its own game with a fresh import.
//   steady           10 minutes warm-up, 30 measured (bioflux 110.6 +-5%, nutrient chamber >= 74, B-OUT >= 33, mash age <= 90 s), then 10 minutes with
//                    the nutrient chamber taking everything it is offered and fuel not limiting (how the two chambers share)
//   jelly starved    10 minutes warm-up, jelly withheld 5 minutes (chambers stop, mash backs up), jelly again
//   bootstrap        cold start with 10 nutrients hand-put into each chamber and no other fuel for 6 minutes (first bioflux), then fuel from the loop
//   bf2 blocked      warm-up, B-OUT blocked 10 minutes (BF1 still serves the nutrient chamber), released
//   at the limit     every entrance kept full, every exit drawn without limit: what the two chambers make at their limit
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95, CEILING_SHARE = 1.05;
export const RECOVERY_SHARE = 0.95;
export const MASH_AGE_LIMIT_SECONDS = 90, JELLY_AGE_LIMIT_SECONDS = 120;
export const BOOTSTRAP_BIOFLUX = 20, HAND_FUEL = 10;
export function scenarios(m) {
  const port = id => [...m.inputPorts, ...m.outputPorts].find(x => x.id === id);
  const nc = port('OUT-1'), pack = port('OUT-2');
  const fed = Object.fromEntries(m.inputPorts.map(i => [i.id, i.perMinute]));
  const total = nc.perMinute + pack.perMinute, floor = +(total * FLOOR_SHARE).toFixed(2), ceiling = +(total * CEILING_SHARE).toFixed(2);
  const drawn = { 'OUT-1': nc.perMinute, 'OUT-2': pack.perMinute };
  const all = { 'OUT-1': 'all', 'OUT-2': 'all' };
  const recover = { recoverTo: { ids: ['OUT-1', 'OUT-2'], target: total, share: RECOVERY_SHARE, withinSeconds: 180, windowSeconds: 60 } };
  const phase = (name, minutes, draw, extra = {}, feed = fed) => ({ name, ticks: minutes * MINUTES, feed, draw, ...extra });
  const full = Object.fromEntries(m.inputPorts.map(i => [i.id, 'generous']));
  const pct = (v, s) => +(v * s).toFixed(2);
  return {
    steady: {
      name: 'steady', description: 'every entrance offered exactly the figure on its panel; nutrient chamber drawn at 76.1 and B-OUT at 34.5 a minute',
      phases: [
        phase('warm-up', 10, drawn),
        phase('steady', 30, drawn, { expect: {
          minTotal: { min: floor, max: ceiling }, minDrawn: { 'OUT-1': 74, 'OUT-2': 33 },
          fedRange: { 'IN-1': { min: pct(fed['IN-1'], 0.97), max: pct(fed['IN-1'], 1.03) }, 'IN-2': { min: pct(fed['IN-2'], 0.97), max: pct(fed['IN-2'], 1.03) }, 'IN-3': { min: pct(fed['IN-3'], 0.97), max: pct(fed['IN-3'], 1.03) } },
          maxAgeSeconds: { 'yumako-mash': MASH_AGE_LIMIT_SECONDS, jelly: JELLY_AGE_LIMIT_SECONDS }, noSpoilageOnBelts: true, noSpoilageStuckInMachines: true, allMachinesCraft: true } }),
        phase('nutrient chamber takes all', 10, { 'OUT-1': 'all', 'OUT-2': pack.perMinute }, { measureFrom: 4 * MINUTES, expect: { minTotal: { min: floor, max: 1e9 } } }, { ...fed, 'IN-4': 'generous', 'IN-5': 'generous' }),
      ],
    },
    'jelly starved': {
      name: 'jelly starved', description: 'warm-up, then jelly withheld 5 minutes (the chambers stop, mash backs up), then jelly again',
      phases: [
        phase('warm-up', 10, drawn),
        phase('jelly withheld', 5, drawn, { measureFrom: 0, expect: { stopped: 2 } }, { ...fed, 'IN-3': 'none' }),
        phase('jelly again', 15, drawn, { measureFrom: 5 * MINUTES, expect: { minTotal: { min: floor, max: ceiling }, noSpoilageStuckInMachines: true, ...recover } }),
      ],
    },
    bootstrap: {
      name: 'bootstrap', description: `cold start, ${HAND_FUEL} nutrients put by hand into each chamber's fuel slot, mash and jelly offered, no other fuel; then fuel from the loop`,
      handFuel: HAND_FUEL,
      phases: [
        phase('hand-fed nutrients only', 6, all, { expect: { minTotalCount: BOOTSTRAP_BIOFLUX } }, { ...fed, 'IN-4': 'none', 'IN-5': 'none' }),
        phase('fuel from the loop', 15, drawn, { measureFrom: 5 * MINUTES, expect: { minTotal: { min: floor, max: ceiling }, ...recover } }),
      ],
    },
    'bf2 blocked': {
      name: 'bf2 blocked', description: 'warm-up, then the B-OUT belt blocked 10 minutes while the nutrient chamber keeps taking; then released',
      phases: [
        phase('warm-up', 10, drawn),
        phase('B-OUT blocked', 10, { 'OUT-1': 'all', 'OUT-2': 'none' }, { measureFrom: 4 * MINUTES, expect: { minDrawn: { 'OUT-1': 74 }, maxDrawn: { 'OUT-2': 0 }, stoppedMachine: { role: 'BF2: bioflux for the pack line', minutes: 3 } } }),
        phase('B-OUT released', 10, drawn, { measureFrom: 4 * MINUTES, expect: { minTotal: { min: floor, max: ceiling }, noSpoilageStuckInMachines: true, ...recover } }),
      ],
    },
    'at the limit': {
      name: 'at the limit', description: 'every entrance kept full and every exit drawn without limit: the two chambers at their limit',
      phases: [
        phase('warm-up', 8, all, {}, full),
        phase('at the limit', 12, all, { expect: { minTotal: { min: pct(2 * m.sizing.maxPerMinuteEach.bioflux, 0.93), max: 1e9 }, allMachinesCraft: true } }, full),
      ],
    },
  };
}
