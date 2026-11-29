// The measured figures of a native report, in one shape the manifest, the README, the index and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const w = v => v.window ?? v.phase;
  const stock = ph => Object.fromEntries(Object.entries(ph.minStockShare).map(([k, v]) => [k, r2(v.share)]));
  const lowest = ph => { const e = Object.entries(ph.minStockShare).sort((a, b) => a[1].share - b[1].share)[0]; return { requester: e[0], share: r2(e[1].share) }; };
  const steady = phase('steady', 'steady'), black = phase('steady', 'black start'), order = phase('steady', 'inserter order');
  const design = phase('spoilage', 'design 25 a minute'), max = phase('spoilage', 'maximum 360 a minute'), drain = phase('spoilage', 'drain');
  const stopped = phase('capped', 'consumers stopped'), released = phase('capped', 'consumers released');
  const alone = phase('limit', 'inserters alone'), robots = phase('limit', 'robots at the limit');
  const made = w(steady.ncNutrientsPerMinute), bio = w(steady.ncBiofluxPerMinute);
  const sumSpoiled = ph => Object.values(ph.spoiledAtConsumers).reduce((a, v) => a + v, 0);
  return {
    outputsPerMinute: { nutrients: r1(made), PN3: r1(w(steady.srNutrientsPerMinute)) },
    inputsPerMinute: { bioflux: r1(bio), spoilage: r1(w(steady.srSpoilageTakenPerMinute)) },
    steady: {
      minutes: steady.measuredMinutes, nutrientsMadePerMinute: r1(made), biofluxIntoNCPerMinute: r1(bio), takenPerMinute: r1(steady.drawnTotalPerMinute.measured), srTakesSpoilagePerMinute: r1(w(steady.srSpoilageTakenPerMinute)), srMakesPerMinute: r2(w(steady.srNutrientsPerMinute)),
      nutrientsBurnedPerMinute: r1(steady.nutrientsBurnedPerMinute.phase), ncWorkingShare: r2(steady.workingShare.nc), maxHeld: steady.maxPN, lowestRequester: lowest(steady), minStockShare: stock(steady),
      handFedNutrients: report.runs.steady.handFedNutrients, botsInFlight: { mean: r1(steady.robots.inFlight.mean), p95: steady.robots.inFlight.p95 }, botsSeen: steady.robots.seen, spoiledAtConsumers: sumSpoiled(steady),
    },
    blackStart: { selfFeedingMinute: black.selfFeedingMinute, handFedNutrients: report.runs.steady.handFedNutrients, takenPerMinute: r1(black.drawnTotalPerMinute.measured) },
    spoilage: {
      design: { injectedPerMinute: r1(design.spoilageInjectedPerMinute), srTakesPerMinute: r1(w(design.srSpoilageTakenPerMinute)), srMakesPerMinute: r2(w(design.srNutrientsPerMinute)), pn3SpoilPercentMax: r2(design.pn3SpoilPercentMax), sourceAtEnd: design.spoilageSource.atEnd, sourceMax: design.spoilageSource.max, srWorkingShare: r2(design.workingShare.sr) },
      maximum: { injectedPerMinute: r1(max.spoilageInjectedPerMinute), srTakesPerMinute: r1(w(max.srSpoilageTakenPerMinute)), srMakesPerMinute: r1(w(max.srNutrientsPerMinute)), burnedPerMinute: r1(max.nutrientsBurnedPerMinute.phase), srWorkingShare: r2(max.workingShare.sr), sourceMax: max.spoilageSource.max, srInputPeak: max.srInputPeak, takenByConsumersPerMinute: r1(max.drawnTotalPerMinute.measured), srFuelEmptySeconds: max.fuelEmptySeconds.sr },
      drainedSourceAtEnd: drain.spoilageSource.atEnd,
    },
    capped: { stoppedMinutes: stopped.minutes, maxHeld: stopped.maxPN, ncStatusAtEnd: stopped.ncStatusAtEnd, ncOutputAtEnd: stopped.ncOutputStacks, takenWhileStopped: r1(stopped.drawnTotalPerMinute.measured), spoiledAtConsumersAfterStop: sumSpoiled(stopped), recoverySeconds: released.recovery.secondsToReach, takenAfterRelease: r1(released.drawnTotalPerMinute.measured) },
    limit: { insertersAlonePerMinute: r1(alone.sunkPerMinute), insertersAlonePerSecond: r1(alone.sunkPerMinute / 60), ncWorkingShare: r2(alone.workingShare.nc), robotsDeliveredPerMinute: r1(robots.drawnTotalPerMinute.measured), robotsTripsPerMinute: r1(robots.drawnTotalPerMinute.measured / 3), botsInFlightMean: r1(robots.robots.inFlight.mean), botsInFlightP95: robots.robots.inFlight.p95, botMinEnergyJ: Math.round(robots.robots.minEnergyJ) },
    findings: {
      insertersFirstStack: { minutes: order.minutes, spoiledInConsumerChestsPerMinute: r1((order.spoilageAtEnd.consumers) / order.minutes), ncNutrientsPerMinute: r1(order.ncNutrientsPerMinute.phase), lowestRequester: lowest(order), note: 'a request above one stack (100) leaves stale stacks when the consumer\'s inserter takes from the first stack' },
    },
  };
}
