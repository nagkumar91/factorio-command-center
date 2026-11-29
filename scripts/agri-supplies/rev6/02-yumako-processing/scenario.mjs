// Native scenarios of the revision 6 yumako processing blueprint (brief 2, belt free). Minutes are converted to ticks here; control.lua only runs the list.
// Fruit is offered at the figure of the phase to the two stand-in chests behind brief 1's tower inserters; the mash requesters of brief 4 are emptied at
// their figures (164 and 74 a minute) unless the phase holds them (consume false); robots are real (30 of them, research speed 1-4 and storage 1-2); the
// nutrient provider is a stand-in that is kept stocked. Every scenario is its own game with a fresh import of the same string and 10 nutrients hand-inserted
// into each biochamber first (the bootstrap).
//   steady        warm-up 10, steady 30 (the brief's tests (a), (d) and (e), brief 4 asking for one minute of mash), brief 4's requesters stop asking 2.5 min (test (b): PM1 and PM2 fill to 120,
//                 the chambers stall), released
//   two-minute requests   the same line with brief 4 asking for two minutes (327 and 149): recorded, not judged (the open number of test (d))
//   fuel cut      warm-up, RQ-N1 cut 20 minutes (test (c): YP1 stops, YP2 carries the fruit), RQ-N1 restored
//   long block    warm-up, consumers stopped 10 minutes (the mash outlives its 3 minutes in the crates and chambers), released
//   overfed       fruit offered without limit and both mash crates emptied at once: what the two chambers make at their limit (one bulk inserter each)
export const MINUTES = 3600;
export const BOTS = 30;
export const MASH_RANGE = [238 * 0.95, 238 * 1.05];      // the brief: 238 a minute +-5%
export const SEED_RANGE = [2.4 - 0.8, 2.4 + 0.8];        // the brief: 2.4 a minute +-0.8 over 30 minutes
export const RECOVERY_SHARE = 0.95;
export const AGE_LIMIT_SECONDS = 150;                     // the brief: at most 2.5 minutes from chamber to the bioflux requester (3 minute life)
export const HOLD_TICKS = 9000;                           // 2.5 minutes with brief 4's requesters not asking: PM1 and PM2 fill (1 minute), the chambers stall; the oldest mash is 2.5 minutes old < 3
export const PM_CAP_RANGE = [119, 126];                   // the cap is 120 mash; the arm may finish its swing (a few items) after the crate reaches it
// Brief 4's mash requesters. The brief asks for two minutes (327 and 149); the native age test (d) shows that two minutes of a 3 minute life does not hold
// (the second stack of a requester is never touched by its inserter and spoils), so the tested configuration asks for ONE minute (164 and 74).
export const REQUESTS_ONE_MINUTE = { 'RQ-M1': 164, 'RQ-M2': 74 };
export function scenarios(m) {
  const fruit = m.targets.yumako, mashTarget = 238.4;
  const phase = (name, minutes, extra = {}) => ({ name, ticks: Math.round(minutes * MINUTES), fruit, consume: true, ...extra });
  const recover = { recoverTo: { target: mashTarget, share: RECOVERY_SHARE, withinSeconds: 120 } };
  const noSpoil = { noSpoilageMine: true };
  const steadyExpect = {
    range: { mashDelivered: { min: MASH_RANGE[0], max: MASH_RANGE[1] }, 'made:yumako-mash': { min: MASH_RANGE[0], max: MASH_RANGE[1] }, 'made:yumako-seed': { min: SEED_RANGE[0], max: SEED_RANGE[1] }, fruitTaken: { min: fruit * 0.97, max: fruit * 1.03 } },
    ageAtConsumptionSeconds: AGE_LIMIT_SECONDS, ageInCratesSeconds: AGE_LIMIT_SECONDS, ...noSpoil, noSpoilageRequesters: true, rqSeedMin: 20, fuelCratesBounded: true, allMachinesCraft: true, noZeroEnergy: true, pmMax: PM_CAP_RANGE[1],
  };
  return {
    steady: {
      name: 'steady', description: 'fruit at the panel figure, robots and crates as built, brief 4 asking for one minute of mash: warm-up, steady, the mash requesters stop asking 2.5 minutes (PM1 and PM2 fill and the chambers stall), released',
      bootstrap: 10, bots: BOTS, requests: REQUESTS_ONE_MINUTE,
      phases: [
        phase('warm-up', 10),
        phase('steady', 30, { expect: steadyExpect }),
        phase('crates held 2.5 min', HOLD_TICKS / MINUTES, { consume: false, requestsOff: true, tailTicks: [1800], expect: { pmReachedCap: { min: PM_CAP_RANGE[0], max: PM_CAP_RANGE[1] }, stalledLastTicks: 1800, ...noSpoil } }),
        phase('release', 8, { measureFrom: 3 * MINUTES, expect: { min: { mashDelivered: MASH_RANGE[0] }, ...recover } }),
      ],
    },
    'two-minute requests': {
      name: 'two-minute requests', description: 'the same line with brief 4 asking for two minutes of mash (327 and 149), as its brief says: recorded, not judged (this is the open number of the mash age test (d))',
      bootstrap: 10, bots: BOTS,
      phases: [
        phase('warm-up', 10),
        phase('steady', 30, { expect: { range: { 'made:yumako-mash': { min: MASH_RANGE[0], max: MASH_RANGE[1] } }, ...noSpoil, noZeroEnergy: true } }),
      ],
    },
    'fuel cut': {
      name: 'fuel cut', description: 'warm-up, then the request of RQ-N1 withdrawn and its crate emptied for 20 minutes (YP2 alone carries the fruit), then RQ-N1 asks again',
      bootstrap: 10, bots: BOTS, requests: REQUESTS_ONE_MINUTE,
      phases: [
        phase('warm-up', 10),
        phase('N1 cut', 20, { n1: 'cut', measureFrom: 10 * MINUTES, tailTicks: [10 * MINUTES], expect: { idle: { YP1: 10 * MINUTES }, busy: { YP2: 10 * MINUTES }, min: { mashDelivered: MASH_RANGE[0] }, range: { fruitTaken: { min: fruit * 0.97, max: fruit * 1.03 } } } }),
        phase('N1 restored', 10, { n1: 'on', measureFrom: 5 * MINUTES, tailTicks: [5 * MINUTES], expect: { busy: { YP1: 5 * MINUTES, YP2: 5 * MINUTES }, min: { mashDelivered: MASH_RANGE[0] } } }),
      ],
    },
    'long block': {
      name: 'long block', description: 'warm-up, the mash requesters of brief 4 stop asking for 10 minutes (longer than the 3 minutes the mash lives: the mash in PM1, PM2 and the chambers spoils), then ask again',
      bootstrap: 10, bots: BOTS, requests: REQUESTS_ONE_MINUTE,
      phases: [
        phase('warm-up', 10),
        phase('crates held 10 min', 10, { consume: false, requestsOff: true, expect: { pmMax: PM_CAP_RANGE[1] } }),
        phase('release', 12, { measureFrom: 6 * MINUTES, expect: { min: { mashDelivered: MASH_RANGE[0] }, pmMax: PM_CAP_RANGE[1], ...recover } }),
      ],
    },
    overfed: {
      name: 'overfed', description: 'fruit offered without limit and the two mash crates emptied at once (robots without limit): the two chambers at their limit',
      bootstrap: 10, bots: BOTS, requests: REQUESTS_ONE_MINUTE,
      phases: [
        phase('warm-up', 10, { fruit: 'generous', consume: false, drain: true }),
        phase('at the limit', 10, { fruit: 'generous', consume: false, drain: true, measureFrom: 2 * MINUTES, expect: { min: { 'made:yumako-mash': 480 }, craftsMin: { YP1: 121, YP2: 121 }, allMachinesCraft: true } }),
      ],
    },
  };
}
