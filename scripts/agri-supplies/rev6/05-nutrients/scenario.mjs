// Native scenarios of the revision-6 nutrients blueprint. Minutes are converted to ticks here; control.lua only runs the list.
// The consumers are requester chests (RQ-N1, RQ-N2, RQ-N3, RQ-N5 and nine chests of the Egg Cell yard) whose nutrients are taken out at the brief's figure; BF1 is a real
// chamber and takes its fuel (RQ-N4) and gives NC its bioflux; RQ-N6, RQ-N7 and RQ-SP are the blueprint's own. Each scenario is its own game with a fresh import of the same string.
//   steady     black start from the 30 hand nutrients and every consumer drawing from the first tick (self-feeding by minute 8), then 30 measured minutes at the design spoilage rate
//   spoilage   spoilage into a provider chest at 25 a minute and at 360 a minute (SR's maximum): what SR takes, makes, burns, what is left
//   capped     every consumer stops for 3 minutes: PN1 and PN2 reach their caps and NC stalls without overflow; the consumers return and are served again
//   limit      the two output inserters alone (the chests emptied by the harness, bioflux without limit), then the robots alone (consumers take everything)
export const MINUTES = 3600;
export const MADE_RANGE = 0.05;
export const FLOOR_SHARE = 0.99;
export const STOCK_SHARE = 0.5;
export const SELF_FEEDING_MINUTES = 8;
export const HAND = { NC: 10, SR: 10, BF1: 10 };
export const BOTS = 200;
export const FILL_MINUTES = 20;      // the requests of the consumers (2,130 nutrients) fill from the surplus of the bioflux chamber (about 100 a minute) before the measured 30 minutes
export const CHARGERS = Number(process.env.AGRI6_CHARGERS ?? 1);   // extra roboports (no robots) standing near the work as charging stations; default 1: one charging stand-in beside the existing roboport; 0 = only the existing roboport
export const PN_HAND = 12;            // items an output inserter's hand holds above the cap (bulk inserter with the operating research)
export const SINK_FLOOR = 1080;       // 18 a second: what the brief asks of the two output inserters together
const DESIGN_SPOIL = 25, MAX_SPOIL = 360;

export function scenarios(m) {
  const target = m.targets.nutrients, made = { min: +(target * (1 - MADE_RANGE)).toFixed(1), max: +(target * (1 + MADE_RANGE)).toFixed(1) };
  const z = m.sizing, consumers = m.testFixtures.consumers, total = consumers.reduce((a, c) => a + c.perMinute, 0);
  const phase = (name, minutes, draw, extra = {}) => ({ name, ticks: minutes * MINUTES, draw, ...extra });
  const srDesign = z.sr.design.madePerMinute, srMax = z.sr.maxMadePerMinute;
  return {
    steady: {
      name: 'steady', bots: BOTS, chargers: CHARGERS, description: 'black start: 30 hand nutrients (10 each in NC, SR and BF1) and every consumer drawing from the first tick; then 30 measured minutes with 25 spoilage a minute entering the loop',
      phases: [
        phase('black start', 12, 'on', { spoil: DESIGN_SPOIL, expect: { selfFeeding: { byMinute: SELF_FEEDING_MINUTES }, pnCap: PN_HAND } }),
        phase('fill', FILL_MINUTES, 'on', { spoil: DESIGN_SPOIL, expect: { pnCap: PN_HAND } }),
        phase('steady', 30, 'on', { spoil: DESIGN_SPOIL, expect: { ncMade: made, allDrawnShare: FLOOR_SHARE, minStockShare: STOCK_SHARE, noFuelStarvation: true, pnCap: PN_HAND, noSpoiledAtConsumers: true, srMade: { min: +(srDesign * 0.8).toFixed(2), max: +(srDesign * 1.2).toFixed(2) } } }),
        // finding, no pass or fail: the consumers' own inserters take from the first stack, so a request above one stack (100) leaves stale stacks that spoil in the chest
        phase('inserter order', 15, 'on', { spoil: DESIGN_SPOIL, order: 'inserter' }),
      ],
    },
    spoilage: {
      name: 'spoilage', bots: BOTS, chargers: CHARGERS, description: 'warm-up on the loaded loop, then spoilage into a provider chest at 25 a minute (10 minutes), at 360 a minute (10 minutes, SR\'s maximum intake), then none (5 minutes)',
      phases: [
        phase('warm-up', 10, 'on'),
        phase('design 25 a minute', 10, 'on', { spoil: DESIGN_SPOIL, measureFrom: 3 * MINUTES, expect: { srTaken: { min: DESIGN_SPOIL * 0.8, max: DESIGN_SPOIL * 1.2 }, srMade: { min: +(srDesign * 0.8).toFixed(2), max: +(srDesign * 1.2).toFixed(2) }, sourceDrained: 40, pn3Spoiled: { min: 0.45, max: 1 }, allDrawnShare: FLOOR_SHARE, pnCap: PN_HAND } }),
        phase('maximum 360 a minute', 10, 'on', { spoil: MAX_SPOIL, measureFrom: 3 * MINUTES, expect: { srTaken: { min: MAX_SPOIL * 0.9, max: MAX_SPOIL * 1.01 }, srMade: { min: +(srMax * 0.9).toFixed(2), max: +(srMax * 1.01).toFixed(2) }, allDrawnShare: FLOOR_SHARE, pnCap: PN_HAND } }),
        phase('drain', 6, 'on', { expect: { sourceDrained: 3, allDrawnShare: FLOOR_SHARE } }),
      ],
    },
    capped: {
      name: 'capped', bots: BOTS, chargers: CHARGERS, description: 'warm-up, every consumer stops for 3 minutes (PN1 and PN2 reach their caps, NC stalls; a longer stop would let their own chests spoil: the nutrients live 5 minutes), then they take their figures again',
      phases: [
        phase('warm-up', 10, 'on'),
        phase('consumers stopped', 3, 'off', { expect: { pnCap: PN_HAND, ncStalls: true, maxDrawnTotal: 0 } }),
        phase('consumers released', 12, 'on', { measureFrom: 6 * MINUTES, expect: { allDrawnShare: FLOOR_SHARE, pnCap: PN_HAND, recoverTo: { target: total, share: 0.9, withinSeconds: 240 } } }),
      ],
    },
    limit: {
      name: 'limit', bots: BOTS, chargers: CHARGERS, description: 'the two NC output inserters alone (PN1 and PN2 emptied by the harness, bioflux without limit), then the robots alone (every consumer takes everything it is brought, bioflux without limit)',
      phases: [
        phase('inserters alone', 8, 'off', { sinkPN: true, feedNC: true, feedFuel: true, measureFrom: 3 * MINUTES, expect: { sunkAtLeast: SINK_FLOOR } }),
        phase('robots at the limit', 10, 'all', { feedNC: true, measureFrom: 4 * MINUTES, expect: { minDrawnTotal: Math.round(total) } }),
      ],
    },
  };
}
