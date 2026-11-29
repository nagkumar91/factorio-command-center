// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  // products_finished counts every finished product including the productivity bonus: crafts = finished / (1 + productivity)
  const crafts = (ph, recipe) => ph.machines.filter(x => x.recipe === recipe).reduce((a, x) => a + x.measuredPerMinute, 0) / (1 + m.sizing.productivity);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const steady = phase('steady', 'steady');
  const eggSeconds = steady.eggSeconds.slice(Math.round(steady.measuredFromMinute * 60));
  const rampSeries = report.runs.ramp.series;
  const firstAt = n => { const s = rampSeries.find(x => x.eggs >= n); return s ? s.tick / 60 : null; };
  const wr = (mode, name) => { const ph = phase(mode, name), w = Object.values(ph.wrigglers.list); return { wrigglers: w.length, maxSecondsToDie: r2(Math.max(0, ...w.filter(x => x.died).map(x => (x.died - x.born) / 60))), alive: w.filter(x => !x.died).length, chambersLost: ph.wrigglers.chambersLost, eggsAtAction: ph.actionLog?.find(a => a.action === 'age-eggs')?.eggsAtAction, touched: ph.actionLog?.find(a => a.action === 'age-eggs')?.touched }; };
  const dry = phase('dry', 'dry'), stall = phase('stall', 'sink blocked 40 min'), after = phase('stall', 'sink released'), killed = phase('killed', 'lineage A killed');
  const rob = (mode, name) => { const ph = phase(mode, name); return { packsPerMinute: r1(ph.drawnPerMinute.packs.measured), nutrientsTakenPerMinute: r1(ph.robots.takenMeasuredPerMinute.nutrients), biofluxTakenPerMinute: r1(ph.robots.takenMeasuredPerMinute.bioflux), robots: ph.robots.bots, robotsAwayMean: r1(ph.robots.awayMean), robotsAwayMax: ph.robots.awayMax, requesterMinNutrients: ph.robots.requesterMin.nutrients, requesterMinBioflux: ph.robots.requesterMin.bioflux, eggsMax: ph.eggMax, noEggInAnyChestOrRobot: ph.chestEggMax === 0 }; };
  const sweeps = Object.values(report.runs).flatMap(run => run.phases).reduce((a, ph) => ({ sweeps: a.sweeps + ph.sweeps, eggsFound: Math.max(a.eggsFound, ph.chestEggMax, ph.handEggMax) }), { sweeps: 0, eggsFound: 0 });
  return {
    outputsPerMinute: { 'agricultural-science-pack': r1(steady.drawnPerMinute.packs.measured) },
    inputsPerMinute: { bioflux: r1(steady.fedItemPerMinute.bioflux.measured), nutrients: r1(steady.fedItemPerMinute.nutrients.measured), 'water-barrel': r1(steady.barrelsUsed / steady.minutes) },
    steadyTankWater: Math.round(steady.water.tank), warmUpPacksPerMinute: r1(phase('steady', 'warm-up').drawnPerMinute.packs.measured),
    steady: {
      packsPerMinute: r1(steady.drawnPerMinute.packs.measured), nutrientsUsedPerMinute: r1(steady.flow.nutrients.usedPerMinute), biofluxUsedPerMinute: r1(steady.flow.bioflux.usedPerMinute), bioflux: r1(steady.fedItemPerMinute.bioflux.measured), nutrients: r1(steady.fedItemPerMinute.nutrients.measured), minutes: steady.measuredMinutes,
      eggCraftsPerMinute: r1(crafts(steady, 'pentapod-egg')), packCraftsPerMinute: r1(crafts(steady, 'agricultural-science-pack')), netEggsPerMinute: r1(crafts(steady, 'agricultural-science-pack')),
      eggsMax: steady.eggMaxMeasured, eggsMean: r1(mean(eggSeconds)), eggsAboveTwelvePercent: r1(100 * eggSeconds.filter(v => v > 12).length / eggSeconds.length),
      circuitEggsMax: steady.circuitMaxMeasured, circuitEggsMean: r1(steady.circuitMean), circuitAboveTwelvePercent: r1(steady.circuitOverPercent),
      oldestEggMinutes: r1(steady.ageMaxMeasured * m.sizing.eggSpoilMinutes), perLineageMax: steady.perMax, barrelsUsedPerMinute: r1(steady.barrelsUsed / steady.minutes), spoilageTakenPerMinute: r1(steady.spoilTaken / steady.minutes),
    },
    dry: { waterInEveryEggChamber: Object.values(dry.water).every(v => v > 0), tankWater: dry.water.tank, craftsMade: dry.machines.reduce((a, x) => a + x.products, 0), barrelsUsed: dry.barrelsUsed, spoilageTaken: dry.spoilTaken, nutrientsFedPerMinute: r1(dry.fedItemPerMinute.nutrients.phase) },
    ramp: { marketEggs: 3, secondsToTotal: { 6: firstAt(6), 9: firstAt(9), 12: firstAt(12) }, eggsMax: report.runs.ramp.phases[0].eggMax, circuitEggsMax: report.runs.ramp.phases[0].circuitMax },
    stall: { minutes: 40, eggsMax: stall.eggMax, oldestEggMinutes: r1(stall.ageMax * m.sizing.eggSpoilMinutes), wrigglers: stall.wrigglers.seen, packChests: stall.packChests, overflowChests: stall.overflow, chambersStanding: stall.chambersStanding, packsAfterRelease: r1(after.drawnPerMinute.packs.measured) },
    hatch: wr('hatch', 'hatch'), burst: wr('burst', 'burst'),
    killed: { packsPerMinute: r1(killed.drawnPerMinute.packs.measured), chambersStanding: killed.chambersStanding, eggsMax: killed.eggMax },
    robots: rob('robots', 'robots steady'), robotsOne: rob('robots-one', 'robots-one steady'),
    eggSweep: sweeps,
  };
}
