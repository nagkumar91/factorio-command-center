// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
// A chamber's finished products count the productivity extras: crafts x 1.74, so mash = 2 x products and fruit = products / 1.74.
const PRODUCTIVITY = 1.74;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const chamber = (ph, role) => ph.machines.find(x => x.role === role);
  const status = ph => Object.fromEntries(ph.machines.map(x => { const total = Object.values(x.statusSamples).reduce((a, b) => a + b, 0); return [x.role, Object.fromEntries(Object.entries(x.statusSamples).map(([k, v]) => [k, Math.round(1000 * v / total) / 10]))]; }));
  const perChamber = (ph, f) => ({ YP1: f(chamber(ph, 'YP1')), YP2: f(chamber(ph, 'YP2')) });
  const rates = ph => {
    const mash = perChamber(ph, c => c.craftsPerMinuteMeasured * 2), fruit = perChamber(ph, c => c.craftsPerMinuteMeasured / PRODUCTIVITY);
    const pm = ph.perMinute;
    return {
      outputsPerMinute: { 'yumako-mash': r1(pm['made:yumako-mash']), 'yumako-seed': r1(pm['made:yumako-seed']), PM1: r1(mash.YP1), PM2: r1(mash.YP2), S1: r2(pm['made:yumako-seed'] / 2), S2: r2(pm['made:yumako-seed'] / 2) },
      inputsPerMinute: { yumako: r1(pm.fruitTaken), nutrients: r1(pm['used:nutrients']), 'IN-FRUIT-1': r1(fruit.YP1), 'IN-FRUIT-2': r1(fruit.YP2), 'RQ-N1': r1(pm['used:nutrients'] / 2), 'RQ-N2': r1(pm['used:nutrients'] / 2) },
      mashDeliveredToBrief4PerMinute: r1(pm.mashDelivered),
    };
  };
  const worst = o => Math.max(0, ...Object.values(o || {}));
  const steady = phase('steady', 'steady'), hold = phase('steady', 'crates held 2.5 min'), release = phase('steady', 'release');
  const two = phase('two-minute requests', 'steady'), cut = phase('fuel cut', 'N1 cut'), restored = phase('fuel cut', 'N1 restored');
  const longHold = phase('long block', 'crates held 10 min'), longRelease = phase('long block', 'release'), limit = phase('overfed', 'at the limit');
  const spoilageOf = ph => ({ spoilageSecondsAnywhere: ph.samples.spoilageSeconds, mostSpoilageInOneCrate: ph.samples.spoilageMax });
  const seedsEnd = ph => ({ S1: ph.holdingsAtEnd.crates.S1['yumako-seed'] || 0, S2: ph.holdingsAtEnd.crates.S2['yumako-seed'] || 0, RQS: ph.holdingsAtEnd.RQS['yumako-seed'] || 0 });
  return {
    outputsPerMinute: rates(steady).outputsPerMinute, inputsPerMinute: rates(steady).inputsPerMinute,
    steady: {
      ...rates(steady), minutes: steady.measuredMinutes, chamberProductsPerMinute: perChamber(steady, c => r1(c.craftsPerMinuteMeasured)), machineStatusPercent: status(steady),
      worstMashAgeAtBioFluxInserterSeconds: r1(steady.worstAgeAtConsumptionSeconds), meanMashAgeAtBioFluxInserterSeconds: Object.fromEntries(Object.entries(steady.ageAtConsumption).map(([k, v]) => [k, r1(v.meanSeconds)])),
      worstMashAgeInCratesSeconds: r1(steady.worstAgeInCratesSeconds), pmMaxMash: steady.samples.pmMax, pmMeanMash: Object.fromEntries(Object.entries(steady.samples.pmMeanContent).map(([k, v]) => [k, r1(v)])),
      requesterMashMax: steady.samples.rqMax, rqSeedRange: [steady.samples.rqSeedMin, steady.samples.rqSeedMax], seedsAtEnd: seedsEnd(steady), fuelCrateRange: { min: steady.samples.nutrientsMin, max: steady.samples.nutrientsMax },
      robotsCarryingMean: r1(steady.samples.botsCarryingMean), robotsCarryingMax: steady.samples.botsCarryingMax, ...spoilageOf(steady),
    },
    cratesHeld: { minutes: hold.minutes, worstMashAgeAtBioFluxInserterAfterTheStopSeconds: r1(worst(Object.fromEntries(Object.entries(release.ageAtConsumption).map(([k, v]) => [k, v.maxSeconds])))), pmMaxMash: hold.samples.pmMax, pmOldestMashSeconds: Object.fromEntries(Object.entries(hold.samples.pmAgeMaxSeconds).map(([k, v]) => [k, r1(v)])), craftsInLast30s: hold.machines.map(x => [x.role, x.craftsInLast['1800']]), chamberStatusAtEnd: Object.fromEntries(hold.machines.map(x => [x.role, x.statusAtEnd])), outputMashMax: hold.samples.outputMashMax, ...spoilageOf(hold) },
    recoverySeconds: { 'requesters ask again after 2.5 min': release.recovery?.secondsToReach ?? null, 'requesters ask again after 10 min': longRelease.recovery?.secondsToReach ?? null },
    twoMinuteRequests: { ...rates(two), mashLostToSpoilageInBrief4PerMinute: { 'RQ-M1': r1(two.perMinute.spoiledM1), 'RQ-M2': r1(two.perMinute.spoiledM2) }, worstMashAgeAtBioFluxInserterSeconds: r1(two.worstAgeAtConsumptionSeconds ?? worst(Object.fromEntries(Object.entries(two.ageAtConsumption).map(([k, v]) => [k, v.maxSeconds])))), worstMashAgeInRequesterSeconds: r1(worst(two.samples.rqAgeMaxSeconds)), requesterSpoilageItems: two.samples.rqSpoilage, requesterMashMin: two.samples.rqMin['RQ-M2'], ...spoilageOf(two) },
    fuelCut: { N1CutMashPerMinute: r1(cut.perMinute.mashDelivered), chamberProductsPerMinute: perChamber(cut, c => r1(c.craftsPerMinuteMeasured)), craftsInLast10Min: Object.fromEntries(cut.machines.map(x => [x.role, x.craftsInLast['36000']])), fruitTakenPerMinute: r1(cut.perMinute.fruitTaken), nutrientsBurnedPerMinute: r1(cut.perMinute['used:nutrients']), restoredMashPerMinute: r1(restored.perMinute.mashDelivered), restoredChamberProductsPerMinute: perChamber(restored, c => r1(c.craftsPerMinuteMeasured)) },
    longBlock: { minutes: longHold.minutes, pmMaxMash: longHold.samples.pmMax, ...spoilageOf(longHold), holdingsAtEnd: longHold.holdingsAtEnd.crates, releaseMashPerMinute: r1(longRelease.perMinute.mashDelivered) },
    atTheLimit: { ...rates(limit), minutes: limit.measuredMinutes, chamberProductsPerMinute: perChamber(limit, c => r1(c.craftsPerMinuteMeasured)), mashPerChamberPerMinute: perChamber(limit, c => r1(c.craftsPerMinuteMeasured * 2)), mashPerChamberPerSecond: perChamber(limit, c => r2(c.craftsPerMinuteMeasured * 2 / 60)) },
  };
}
