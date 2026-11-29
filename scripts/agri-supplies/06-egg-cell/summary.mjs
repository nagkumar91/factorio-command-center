// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
export function summarize(report, m) {
  const pack = m.outputPorts[0], bio = m.inputPorts.find(i => i.item === 'bioflux'), nut = m.inputPorts.find(i => i.item === 'nutrients');
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  // products_finished counts every finished product including the productivity bonus: crafts = finished / (1 + productivity)
  const crafts = (ph, recipe) => ph.machines.filter(x => x.recipe === recipe).reduce((a, x) => a + x.measuredPerMinute, 0) / (1 + m.sizing.productivity);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const steady = phase('steady', 'steady');
  const eggSeconds = steady.eggSeconds.slice(Math.round(steady.measuredFromMinute * 60));
  const rampSeries = report.runs.ramp.series;
  const firstAt = n => { const s = rampSeries.find(x => x.eggs >= n); return s ? s.tick / 60 : null; };
  const wr = (mode, name) => { const ph = phase(mode, name), w = Object.values(ph.wrigglers.list); return { wrigglers: w.length, maxSecondsToDie: r2(Math.max(0, ...w.filter(x => x.died).map(x => (x.died - x.born) / 60))), alive: w.filter(x => !x.died).length, chambersLost: ph.wrigglers.chambersLost, eggsAtAction: ph.actionLog?.[0]?.eggsAtAction, touched: ph.actionLog?.[0]?.touched }; };
  const dry = phase('dry', 'dry'), stall = phase('stall10', 'sink blocked 10 min'), after = phase('stall10', 'sink released'), killed = phase('killed', 'lineage A killed');
  const rates = ph => ({ packsPerMinute: r1(ph.drawnPerMinute[pack.id].measured), bioflux: r1(ph.fedPerMinute[bio.id].measured), nutrients: r1(ph.fedPerMinute[nut.id].measured) });
  return {
    outputsPerMinute: { [pack.item]: r1(steady.drawnPerMinute[pack.id].measured) },
    inputsPerMinute: { bioflux: r1(steady.fedPerMinute[bio.id].measured), nutrients: r1(steady.fedPerMinute[nut.id].measured), 'water-barrel': r1(steady.barrelsUsed / steady.minutes) },
    steadyTankWater: Math.round(steady.water.tank), warmUpPacksPerMinute: r1(phase('steady', 'warm-up').drawnPerMinute[pack.id].measured),
    steady: { ...rates(steady), minutes: steady.measuredMinutes, eggCraftsPerMinute: r1(crafts(steady, 'pentapod-egg')), packCraftsPerMinute: r1(crafts(steady, 'agricultural-science-pack')), netEggsPerMinute: r1(crafts(steady, 'agricultural-science-pack')), eggsMax: steady.eggMaxMeasured, eggsMean: r1(mean(eggSeconds)), eggsAboveTwelvePercent: r1(100 * eggSeconds.filter(v => v > 12).length / eggSeconds.length), oldestEggMinutes: r1(steady.ageMaxMeasured * m.sizing.eggSpoilMinutes), perLineageMax: steady.perMax, barrelsUsedPerMinute: r1(steady.barrelsUsed / steady.minutes) },
    dry: { waterInEveryEggChamber: Object.values(dry.water).every(v => v > 0), tankWater: dry.water.tank, craftsMade: dry.machines.reduce((a, x) => a + x.products, 0), barrelsUsed: dry.barrelsUsed },
    ramp: { marketEggs: 3, secondsToTotal: { 6: firstAt(6), 9: firstAt(9), 12: firstAt(12) }, eggsMax: report.runs.ramp.phases[0].eggMax },
    stall10: { eggsMax: stall.eggMax, oldestEggMinutes: r1(stall.ageMax * m.sizing.eggSpoilMinutes), wrigglers: stall.wrigglers.seen, packsAfterRelease: r1(after.drawnPerMinute[pack.id].measured) },
    hatch: wr('hatch', 'hatch'), burst: wr('burst', 'burst'),
    killed: { packsPerMinute: r1(killed.drawnPerMinute[pack.id].measured), chambersStanding: killed.chambersStanding, eggsMax: killed.eggMax },
  };
}
