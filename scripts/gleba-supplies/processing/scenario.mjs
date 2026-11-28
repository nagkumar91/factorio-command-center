// Native scenarios of the Gleba processing blueprint. Minutes are converted to ticks here; control.lua only runs the list.
// Every entrance is offered exactly the figure on its panel (items put on the entrance belt at that rate) unless a phase says otherwise. An exit
// belt is emptied every four ticks except where the phase says it is blocked. Every scenario is its own game with a fresh import of the same string.
//   throttled         10 minutes warm-up, 30 measured (floor 285 mash a minute, 95% of 300), mash exit blocked 15 minutes, then released
//   seeds blocked     5 minutes warm-up, seed exit blocked 20 minutes (mash still drawn), then released
//   fruit withheld    warm-up, fruit stopped 20 minutes (the idle fuel slot may spoil), then fruit again
//   nutrients withheld cold start, nutrients withheld 15 minutes (fruit offered throughout), then supplied
//   overfed           both entrances kept full: what the line makes at its limit
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95;
export const RECOVERY_SHARE = 0.95;
export const SEED_RANGE = [2, 4];       // seeds a minute at 3 expected (0.03 a craft, 100 crafts a minute): over 30 minutes the count is 90 +- 9.5
// After a blocked exit the mash left standing has spoiled: spoilage (and only spoilage) may then leave on the mash exit.
const SPOILAGE = { spoilage: true };
export function scenarios(m) {
  const mash = m.outputPorts.find(o => o.item === 'yumako-mash'), seed = m.outputPorts.find(o => o.item === 'yumako-seed');
  const target = m.targets['yumako-mash'], floor = +(target * FLOOR_SHARE).toFixed(2);
  const fed = Object.fromEntries(m.inputPorts.map(i => [i.id, i.perMinute]));
  const fruit = m.inputPorts.find(i => i.item === 'yumako'), nutrients = m.inputPorts.find(i => i.item === 'nutrients');
  const drained = { [mash.id]: 'all', [seed.id]: 'all' };
  const recover = { recoverTo: { targets: { [mash.id]: target }, share: RECOVERY_SHARE, withinSeconds: 120 } };
  const phase = (name, minutes, draw, extra = {}, feed = fed) => ({ name, ticks: minutes * MINUTES, feed, draw, ...extra });
  return {
    throttled: {
      name: 'throttled', description: 'every entrance offered exactly the figure on its panel: warm-up, steady, mash exit blocked, released',
      phases: [
        phase('warm-up', 10, drained),
        phase('steady', 30, drained, { expect: { minDrawn: { [mash.id]: floor }, rangeDrawn: { [seed.id]: { min: SEED_RANGE[0], max: SEED_RANGE[1] } }, fedRange: { [fruit.id]: { min: fruit.perMinute * 0.97, max: fruit.perMinute * 1.03 } }, allMachinesCraft: true } }),
        phase('mash exit blocked', 15, { ...drained, [mash.id]: 'none' }, { measureFrom: 5 * MINUTES, expect: { maxDrawn: { [mash.id]: 0 }, stopped: 5, allowForeign: SPOILAGE } }),
        phase('release', 15, drained, { measureFrom: 5 * MINUTES, expect: { minDrawn: { [mash.id]: floor }, allowForeign: SPOILAGE, ...recover } }),
      ],
    },
    'seeds blocked': {
      name: 'seeds blocked', description: 'seed exit blocked 20 minutes while the mash exit is drained, then released',
      phases: [
        phase('warm-up', 5, drained),
        phase('seed exit blocked', 20, { ...drained, [seed.id]: 'none' }, { measureFrom: 10 * MINUTES, expect: { maxDrawn: { [seed.id]: 0 }, allowForeign: SPOILAGE } }),
        phase('seed exit released', 15, drained, { measureFrom: 5 * MINUTES, expect: { minDrawn: { [mash.id]: floor }, allowForeign: SPOILAGE, ...recover } }),
      ],
    },
    'nutrients withheld': {
      name: 'nutrients withheld', description: 'cold start; nutrients withheld for 15 minutes (fruit offered), then supplied',
      phases: [
        phase('nutrients withheld', 15, drained, { expect: { maxDrawn: { [mash.id]: 0 } } }, { ...fed, [nutrients.id]: 'none' }),
        phase('nutrients supplied', 15, drained, { measureFrom: 5 * MINUTES, expect: { minDrawn: { [mash.id]: floor }, ...recover } }),
      ],
    },
    'fruit withheld': {
      name: 'fruit withheld', description: 'warm-up, then the fruit belt stops for 20 minutes (nutrients offered throughout: the nutrients in the fuel slot sit idle and may spoil), then fruit again',
      phases: [
        phase('warm-up', 10, drained),
        phase('fruit withheld', 20, drained, { measureFrom: 10 * MINUTES, expect: { maxDrawn: { [mash.id]: 0 }, allowForeign: SPOILAGE } }, { ...fed, [fruit.id]: 'none' }),
        phase('fruit supplied', 15, drained, { measureFrom: 5 * MINUTES, expect: { minDrawn: { [mash.id]: floor }, allowForeign: SPOILAGE, ...recover } }),
      ],
    },
    overfed: {
      name: 'overfed', description: 'both entrances kept full: the line at its limit',
      phases: [
        phase('warm-up', 10, drained, {}, { [fruit.id]: 'generous', [nutrients.id]: 'generous' }),
        phase('at the limit', 20, drained, { expect: { minDrawn: { [mash.id]: target } } }, { [fruit.id]: 'generous', [nutrients.id]: 'generous' }),
      ],
    },
  };
}
