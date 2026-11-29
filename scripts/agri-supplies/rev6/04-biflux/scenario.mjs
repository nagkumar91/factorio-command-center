// Native scenarios of the biflux blueprint, revision 6. Minutes are converted to ticks here; control.lua only runs the list.
// The chambers get everything through the six requester chests by real logistic robots (speed 4, storage 2) from passive provider chests that stand for the
// upstream blueprints; each provider is fed the per-minute figure of the brief (mash 238.4, jelly 190.7, nutrients 67.5) and stops at one minute of it. The two
// exits are drawn at the brief's rates (NC 76.1 a minute out of the two NC chests, the pack line 34.5 a minute out of three requesters that stand for brief 7)
// unless a phase says otherwise. Every scenario is its own game with a fresh import.
//   steady           10 minutes warm-up, 30 measured with every provider fed exactly the brief's figure (bioflux 110.6 +-5%, NC >= 74, PB receives >= 33), 15 minutes with
//                    the providers at 125% so the requesters really hold their two minutes (age, over-request and fill bounds), then 10 minutes with NC taking everything
//   jelly starved    10 minutes warm-up, jelly withheld 5 minutes (chambers stop, mash ages and spoils, filter inserters move it out), jelly again
//   bootstrap        cold start with 10 nutrients hand-put into each chamber and no other fuel for 6 minutes (first bioflux), then fuel by robots
//   bf2 blocked      warm-up, the pack line stops taking for 10 minutes (BF2 stops at the PB cap, BF1 still serves NC), released
//   at the limit     every provider kept full, every exit drawn without limit: what the two chambers make at their limit
export const MINUTES = 3600;
export const FLOOR_SHARE = 0.95, CEILING_SHARE = 1.05, RECOVERY_SHARE = 0.95;
export const MASH_AGE_LIMIT_SECONDS = 150, JELLY_AGE_LIMIT_SECONDS = 180;   // the master plan's age test: mash <= 2.5 min, jelly <= 3 min (lives 3 and 4 min)
export const BOOTSTRAP_BIOFLUX = 20, HAND_FUEL = 10, BOTS = 60;
export const NC_FLOOR = 74, PB_FLOOR = 33;
// World tile centres of the fixtures that belong to other blueprints or to the save (the roboport stands at its real place).
export const STAND_INS = {
  roboport: { x: 173, y: 68 },
  providers: { mash: { x: 166.5, y: 58.5, item: 'yumako-mash' }, jelly: { x: 186.5, y: 59.5, item: 'jelly' }, nutrients: { x: 184.5, y: 53.5, item: 'nutrients' } },
  ncSinks: [{ x: 180.5, y: 55.5 }, { x: 180.5, y: 57.5 }],
  recycler: { x: 188.5, y: 61.5, request: 720 },
  packChests: [{ x: 172.5, y: 84.5 }, { x: 180.5, y: 84.5 }, { x: 188.5, y: 84.5 }], packRequest: 23,
};
export function scenarios(m) {
  const z = m.sizing, pm = z.perMinute;
  const fed = { mash: +pm['yumako-mash'].toFixed(1), jelly: +pm.jelly.toFixed(1), nutrients: +(pm.nutrientsBF1 + pm.nutrientsBF2).toFixed(1) };
  const nc = m.targets['bioflux-nutrient-chamber'], pack = m.targets['bioflux-pack-line'], total = nc + pack;
  const floor = +(total * FLOOR_SHARE).toFixed(2), ceiling = +(total * CEILING_SHARE).toFixed(2);
  const drawn = { nc, p: pack, sr: 'all' };
  const recover = { recoverTo: { target: total, share: RECOVERY_SHARE, withinSeconds: 180, windowSeconds: 60 } };
  const phase = (name, minutes, draw, extra = {}, feed = fed) => ({ name, ticks: minutes * MINUTES, feed, draw, ...extra });
  const full = { mash: 'generous', jelly: 'generous', nutrients: 'generous' };
  const ample = { mash: +(fed.mash * 1.25).toFixed(1), jelly: +(fed.jelly * 1.25).toFixed(1), nutrients: +(fed.nutrients * 1.25).toFixed(1) };   // the providers keep up with the demand and then some, so the requesters really hold their two minutes
  return {
    steady: {
      name: 'steady', bots: BOTS, prefillPB: z.pbCap, description: 'every provider fed exactly the brief\'s figure; NC drawn at 76.1 and the pack line at 34.5 a minute',
      phases: [
        phase('warm-up', 10, drawn),
        phase('steady', 30, drawn, { expect: { minTotal: { min: floor, max: ceiling }, minNC: NC_FLOOR, minPB: PB_FLOOR, maxAgeSeconds: { 'yumako-mash': MASH_AGE_LIMIT_SECONDS, jelly: JELLY_AGE_LIMIT_SECONDS }, maxSpoilageInRequesters: z.stack['yumako-mash'], noSpoilageStuckInMachines: true, allMachinesCraft: true } }),
        phase('ample supply', 15, drawn, { measureFrom: 5 * MINUTES, expect: { minTotal: { min: floor, max: ceiling }, minNC: NC_FLOOR, minPB: PB_FLOOR, fillsRequesters: 0.9, maxAgeSeconds: { 'yumako-mash': MASH_AGE_LIMIT_SECONDS, jelly: JELLY_AGE_LIMIT_SECONDS }, maxSpoilageInRequesters: z.stack['yumako-mash'], noSpoilageStuckInMachines: true, allMachinesCraft: true } }, ample),
        phase('nutrient chamber takes all', 10, { nc: 'all', p: pack, sr: 'all' }, { measureFrom: 4 * MINUTES, expect: { minTotal: { min: floor, max: 1e9 } } }, { ...fed, nutrients: 'generous' }),
      ],
    },
    'jelly starved': {
      name: 'jelly starved', bots: BOTS, prefillPB: z.pbCap, description: 'warm-up, then jelly withheld 5 minutes (the chambers stop, mash ages in its requesters and spoils), then jelly again',
      phases: [
        phase('warm-up', 10, drawn),
        phase('jelly withheld', 5, drawn, { flush: ['jelly'], expect: { stopped: 2, spoilageAtEndInRequesters: z.stack['yumako-mash'], recyclerTakes: true } }, { ...fed, jelly: 'none' }),
        phase('jelly again', 15, drawn, { measureFrom: 5 * MINUTES, expect: { minTotal: { min: floor, max: 1e9 }, noSpoilageStuckInMachines: true, spoilageAtEndInRequesters: z.stack['yumako-mash'], ...recover } }, ample),
      ],
    },
    bootstrap: {
      name: 'bootstrap', bots: BOTS, handFuel: HAND_FUEL, description: `cold start, ${HAND_FUEL} nutrients put by hand into each chamber's fuel slot, mash and jelly by robots, no other fuel; then nutrients by robots`,
      phases: [
        phase('hand-fed nutrients only', 6, { nc: 'all', p: 'all', sr: 'all' }, { expect: { minTotalCount: BOOTSTRAP_BIOFLUX } }, { ...fed, nutrients: 'none' }),
        phase('fuel from the loop', 15, drawn, { measureFrom: 5 * MINUTES, expect: { minTotal: { min: floor, max: 1e9 }, ...recover } }, ample),
      ],
    },
    'bf2 blocked': {
      name: 'bf2 blocked', bots: BOTS, prefillPB: z.pbCap, description: 'warm-up, then the pack line stops taking for 10 minutes (BF2 stops at the PB cap while NC keeps taking); then released',
      phases: [
        phase('warm-up', 10, drawn),
        phase('pack line blocked', 10, { nc: 'all', p: 'none', sr: 'all' }, { measureFrom: 4 * MINUTES, expect: { minNC: NC_FLOOR, maxPB: 1, pbAtCap: true, stoppedMachine: { role: 'BF2: bioflux for the pack line', minutes: 3 } } }),
        phase('pack line released', 10, drawn, { measureFrom: 4 * MINUTES, expect: { minTotal: { min: floor, max: 1e9 }, noSpoilageStuckInMachines: true, ...recover } }, ample),
      ],
    },
    'at the limit': {
      name: 'at the limit', bots: BOTS, description: 'every provider kept full and every exit drawn without limit: the two chambers at their limit',
      phases: [
        phase('warm-up', 8, { nc: 'all', p: 'all', sr: 'all' }, {}, full),
        phase('at the limit', 12, { nc: 'all', p: 'all', sr: 'all' }, { expect: { minTotal: { min: +(2 * z.maxPerMinuteEach.bioflux * 0.93).toFixed(2), max: 1e9 }, allMachinesCraft: true } }, full),
      ],
    },
  };
}
