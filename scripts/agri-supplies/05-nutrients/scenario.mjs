// Native scenarios of the nutrients blueprint. Minutes are converted to ticks here; control.lua only runs the list.
// Consumers are drains on the declared belt-end tiles taking exactly their figure from the brief's consumer table (N1, N2, N3 and the north gate; BF1 and BF2
// are stand-in chambers whose fuel inserters, N4 and N5, are part of the blueprint). Each scenario is its own game with a fresh import of the same string.
//   steady        10 minutes warm-up, 30 measured: nutrients made 1,059 +-5%, every consumer takes its figure, nutrients age, loop closed on the start stock
//   black start   60 hand nutrients (10 each in the chamber and the two stand-ins) and every consumer drawing from the first tick: self-feeding within 8 minutes
//   gate stalled  warm-up, the gate takes nothing for 10 minutes (trunk full, tail spoils), then takes again
//   at the limit  the chamber given bioflux without limit and the gate taking everything it can: what the trunk and the chamber's inserters carry
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.99;
export const MADE_RANGE = 0.05;
export const AGE_CEILING = 150;       // seconds, half the nutrients' 300 s life
export const N2_AGE_CEILING = 200;   // seconds: N2's dead-end queue is the longest (14 tiles), accepted against the 300 s life
export const STALE_SPOILAGE = 10;    // spoilage items per 30 minutes from stacks that waited in an idle inserter hand (none reach a consumer: the sink takes them)
export const SELF_FEEDING_MINUTES = 8;
export const HAND = { NC: 10, BF1: 10, BF2: 10 };
export const BF_RATES = { 'B-OUT': 34.5 };
const BF_TOP_UP = { 'yumako-mash': 30, jelly: 24 };

// Stand-ins around the blueprint, in blueprint-frame tiles (from the manifest).
export function fixtures(m) {
  const f = m.testFixtures;
  return {
    chambers: [{ id: 'BF1', tile: f.bf1, recipe: 'bioflux', topUp: BF_TOP_UP, hand: HAND.BF1 }, { id: 'BF2', tile: f.bf2, recipe: 'bioflux', topUp: BF_TOP_UP, hand: HAND.BF2 }],
    drainBelt: { id: 'B-OUT', tile: f.bioDrain, direction: 8 },
    inserters: [
      { id: 'BF1-to-NC-a', name: 'bulk-inserter', tile: f.bf1Inserters[0], direction: 8, from: 'BF1', to: 'NC' },
      { id: 'BF1-to-NC-b', name: 'bulk-inserter', tile: f.bf1Inserters[1], direction: 8, from: 'BF1', to: 'NC' },
      { id: 'BF2-out', name: 'bulk-inserter', tile: f.bf2Inserter, direction: 0, from: 'BF2', to: 'B-OUT' },
    ],
  };
}
export function drains(m) {
  const port = id => m.outputPorts.find(o => o.id === id);
  return [...['N1', 'N2', 'N3', 'N-GATE'].map(id => ({ id, item: 'nutrients', entity: port(id).entity, perMinute: port(id).perMinute, cleans: id === 'N-GATE' })),
    { id: 'B-OUT', item: 'bioflux', fixtureBelt: 'B-OUT', perMinute: BF_RATES['B-OUT'] }];
}
export function scenarios(m) {
  const ids = ['N1', 'N2', 'N3', 'N-GATE', 'B-OUT'], figure = id => drains(m).find(d => d.id === id).perMinute;
  const on = { N1: 'on', N2: 'on', N3: 'on', 'N-GATE': 'on', 'B-OUT': 'on' };
  const gateOff = { ...on, 'N-GATE': 'off' }, gateAll = { ...on, 'N-GATE': 'all' };
  const phase = (name, minutes, draw, extra = {}) => ({ name, ticks: minutes * MINUTES, draw, ...extra });
  const floors = Object.fromEntries(['N1', 'N2', 'N3', 'N-GATE', 'B-OUT'].map(id => [id, +(figure(id) * FLOOR_SHARE).toFixed(2)]));
  const shares = Object.fromEntries(['N1', 'N2', 'N3', 'N-GATE'].map(id => [id, 0.01]));
  const target = m.targets.nutrients, made = { min: +(target * (1 - MADE_RANGE)).toFixed(1), max: +(target * (1 + MADE_RANGE)).toFixed(1) };
  const recover = { recoverTo: { targets: { 'N-GATE': figure('N-GATE') }, share: 0.95, withinSeconds: 120 } };
  void ids;
  return {
    steady: {
      name: 'steady', description: 'every consumer takes its figure; 10 minutes warm-up from the start stock, 30 measured',
      phases: [
        phase('warm-up', 10, on),
        phase('steady', 30, on, { expect: { minDrawn: floors, maxMissedShare: shares, nutrientsMade: made, p95AgeSeconds: { N1: AGE_CEILING, N2: N2_AGE_CEILING, N3: AGE_CEILING, 'N-GATE': AGE_CEILING, trunk: AGE_CEILING }, noFuelStarvation: true, ncWorking: 0.3, chestMax: STALE_SPOILAGE } }),
      ],
    },
    'black start': {
      name: 'black start', description: '60 hand nutrients (10 each in the nutrient chamber, BF1 and BF2) and all five consumers drawing from the first tick',
      phases: [phase('black start', 12, on, { expect: { selfFeeding: { byMinute: SELF_FEEDING_MINUTES }, chestMax: STALE_SPOILAGE } })],
    },
    'gate stalled': {
      name: 'gate stalled', description: 'warm-up, the gate takes nothing for 10 minutes (the trunk fills and its tail spoils), then takes its figure again',
      phases: [
        phase('warm-up', 10, on),
        phase('gate stopped', 10, gateOff, { expect: { minDrawn: { N1: floors.N1, N2: floors.N2, N3: floors.N3, 'B-OUT': floors['B-OUT'] }, maxDrawn: { 'N-GATE': 0 }, chestMin: 1, chestOnlySpoilage: true } }),
        phase('gate released', 15, on, { measureFrom: 5 * MINUTES, expect: { minDrawn: { 'N-GATE': floors['N-GATE'] }, ...recover, chestOnlySpoilage: true, allowForeign: { spoilage: true }, maxAllowedForeign: 16 } }),
      ],
    },
    'consumers stalled': {
      name: 'consumers stalled', description: 'warm-up, then N1, N2 and N3 stop taking for 8 minutes (their belt ends age and spoil), then take their figures again; the gate keeps taking',
      phases: [
        phase('warm-up', 10, on),
        phase('consumers stopped', 8, { ...on, N1: 'off', N2: 'off', N3: 'off' }, { expect: { minDrawn: { 'N-GATE': floors['N-GATE'] }, maxDrawn: { N1: 0, N2: 0, N3: 0 } } }),
        phase('consumers released', 10, on, { measureFrom: 4 * MINUTES, expect: { minDrawn: { N1: floors.N1, N2: floors.N2, N3: floors.N3, 'N-GATE': floors['N-GATE'] }, chestMin: 1, chestOnlySpoilage: true, noStandingSpoilage: true } }),
      ],
    },
    'at the limit': {
      name: 'at the limit', description: 'the chamber is handed bioflux without limit and the gate takes everything it can, the other consumers at their figures',
      phases: [
        phase('warm-up', 5, gateAll, { feedNC: true }),
        phase('at the limit', 10, gateAll, { feedNC: true, expect: { minDrawn: { N1: floors.N1, N2: floors.N2, N3: floors.N3 }, noForeign: true } }),
      ],
    },
  };
}
