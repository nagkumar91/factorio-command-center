// Native scenarios of the yumako processing blueprint (brief 2). Minutes are converted to ticks here; control.lua only runs the list.
// Every entrance is offered exactly the figure on its panel (items put on its belt tile at that rate) unless a phase says otherwise. The mash
// tiles (the exits) are emptied every four ticks except where the phase says they are blocked; the seed chests are never emptied. Every scenario
// is its own game with a fresh import of the same string, 10 nutrients hand-inserted into each biochamber first (the bootstrap).
//   steady          warm-up 10, steady 30 (the brief's test (a), (d) and (e)), mash tiles blocked 2 minutes (test (b)), released
//   fuel cut        warm-up, nutrients N1 cut 20 minutes (test (c): YP1 stops, YP2 carries the fruit), N1 restored
//   long block      warm-up, mash tiles blocked 10 minutes (the mash outlives its 3 minutes), released
//   overfed         every entrance kept full: what the two chambers make at their limit
export const MINUTES = 3600;
export const MASH_RANGE = [238 * 0.95, 238 * 1.05];      // the brief: 238 a minute +-5%
export const SEED_RANGE = [2.4 - 0.8, 2.4 + 0.8];        // the brief: 2.4 a minute +-0.8 over 30 minutes
export const RECOVERY_SHARE = 0.95;
export const MASH_AGE_LIMIT_SECONDS = 20;               // mash at the mash tiles at most this old (the brief allows 60 s all the way to brief 4)
// After a long blockage the mash left standing has spoiled: spoilage (and only spoilage) may then be found in the seed chests and on the mash tiles.
const SPOILAGE = { spoilage: true };
export function scenarios(m) {
  const port = id => m.inputPorts.find(x => x.id === id);
  const mashIds = m.outputPorts.filter(o => o.item === 'yumako-mash').map(o => o.id);
  const fed = { 'IN-FRUIT': port('IN-FRUIT').perMinute, N1: port('N1').perMinute, N2: port('N2').perMinute };
  const fruitTarget = m.targets.yumako, mashTarget = 238.4;
  const drained = Object.fromEntries(mashIds.map(id => [id, 'all']));
  const blocked = Object.fromEntries(mashIds.map(id => [id, 'none']));
  const recover = { recoverTo: { targets: { 'yumako-mash': mashTarget }, share: RECOVERY_SHARE, withinSeconds: 120 } };
  const phase = (name, minutes, draw, extra = {}, feed = fed) => ({ name, ticks: minutes * MINUTES, feed, draw, ...extra });
  const steadyExpect = { minDrawn: { 'yumako-mash': MASH_RANGE[0] }, maxDrawn: { 'yumako-mash': MASH_RANGE[1] }, rangeDrawn: { 'yumako-seed': { min: SEED_RANGE[0], max: SEED_RANGE[1] } }, fedRange: { 'IN-FRUIT': { min: fruitTarget * 0.97, max: fruitTarget * 1.03 } }, allMachinesCraft: true, mashAgeSeconds: MASH_AGE_LIMIT_SECONDS };
  const full = { 'IN-FRUIT': 'generous', N1: 'generous', N2: 'generous' };
  return {
    steady: {
      name: 'steady', description: 'every entrance offered exactly the figure on its panel: warm-up, steady, mash tiles blocked 2 minutes, released',
      bootstrap: 10,
      phases: [
        phase('warm-up', 10, drained),
        phase('steady', 30, drained, { expect: steadyExpect }),
        phase('mash blocked 2 min', 2, blocked, { measureFrom: 1 * MINUTES, expect: { maxDrawn: { 'yumako-mash': 0 }, stopped: 1, noSpoilageAnywhere: true } }),
        phase('release', 8, drained, { measureFrom: 3 * MINUTES, expect: { minDrawn: { 'yumako-mash': MASH_RANGE[0] }, ...recover } }),
      ],
    },
    'fuel cut': {
      name: 'fuel cut', description: 'warm-up, then nutrients N1 cut for 20 minutes (fruit and N2 offered as before, N2 as much as its chamber burns), then N1 restored',
      bootstrap: 10,
      phases: [
        phase('warm-up', 10, drained),
        phase('N1 cut', 20, drained, { measureFrom: 10 * MINUTES, expect: { idle: { YP1: 10 }, busy: { YP2: 10 }, minDrawn: { 'yumako-mash': MASH_RANGE[0] }, fedRange: { 'IN-FRUIT': { min: fruitTarget * 0.97, max: fruitTarget * 1.03 }, N1: { min: 0, max: 0 } }, allowForeign: SPOILAGE } }, { ...fed, N1: 'none', N2: 'generous' }),
        phase('N1 restored', 10, drained, { measureFrom: 5 * MINUTES, expect: { busy: { YP1: 5, YP2: 5 }, minDrawn: { 'yumako-mash': MASH_RANGE[0] }, allowForeign: SPOILAGE } }),
      ],
    },
    'long block': {
      name: 'long block', description: 'warm-up, mash tiles blocked 10 minutes (longer than the 3 minutes the mash lives), then released',
      bootstrap: 10,
      phases: [
        phase('warm-up', 10, drained),
        phase('mash blocked 10 min', 10, blocked, { measureFrom: 2 * MINUTES, expect: { maxDrawn: { 'yumako-mash': 0 }, allowForeign: SPOILAGE } }),
        phase('release', 12, drained, { measureFrom: 6 * MINUTES, expect: { minDrawn: { 'yumako-mash': MASH_RANGE[0] }, allowForeign: SPOILAGE, ...recover } }),
      ],
    },
    overfed: {
      name: 'overfed', description: 'fruit and nutrients kept full: the two chambers at their limit',
      bootstrap: 10,
      phases: [
        phase('warm-up', 10, drained, {}, full),
        phase('at the limit', 10, drained, { expect: { minDrawn: { 'yumako-mash': mashTarget }, allMachinesCraft: true } }, full),
      ],
    },
  };
}
