// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const feed = m.inputPorts[0], out = m.outputPorts[0];
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const rates = ph => ({
    outputsPerMinute: { [out.item]: r1(ph.arrivedPerMinute[out.id].measured) },
    inputsPerMinute: { [feed.item]: r1(ph.fedPerMinute[feed.id].measured) },
    chamberCraftsPerMinute: Object.fromEntries(ph.chambers.map(c => [c.id, r1(c.craftsPerMinute)])),
    chamberPacksPerMinute: Object.fromEntries(ph.chambers.map(c => [c.id, r1(c.packsPerMinute)])),
  });
  const working = ph => Object.fromEntries(ph.chambers.map(c => { const s = c.statusSamples, total = Object.values(s).reduce((a, b) => a + b, 0); return [c.id, Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(1000 * v / total) / 10]))]; }));
  const steady = phase('steady', 'steady'), limit = phase('overfed', 'at the limit'), full = phase('chest full', 'chest full'), drain = phase('chest emptied', 'steady'), stall = phase('bioflux stalled', 'bioflux stalled');
  const plenty = phase('eggs plentiful', 'steady');
  const recovery = (mode, name) => phase(mode, name).recovery?.[out.id]?.secondsToReach;
  return {
    outputsPerMinute: rates(steady).outputsPerMinute, inputsPerMinute: rates(steady).inputsPerMinute,
    steady: { ...rates(steady), chamberStatusPercent: working(steady), minutes: steady.measuredMinutes, chestAtEnd: steady.chest.end, eggsPutInPerMinute: r1(steady.eggsPutIn / steady.minutes) },
    atTheLimit: { ...rates(limit), chamberStatusPercent: working(limit), minutes: limit.measuredMinutes, biofluxConsumedPerMinute: r1(limit.consumedPerMinute[feed.id]) },
    eggsPlentiful: { ...rates(plenty), minutes: plenty.measuredMinutes, biofluxConsumedPerMinute: r1(plenty.consumedPerMinute[feed.id]) },
    chestEmptied: { ...rates(drain), levelChangeOverWindow: drain.chest.changeOverWindow, minutes: drain.measuredMinutes },
    chestFull: { chestAtEnd: full.chest.end, secondsToStall: full.secondsToStall, alarmAtEnd: full.alarmAtEnd, packsOnCollectorAtEnd: full.holdingsAtEnd.collectorItems, chamberOutputAtEnd: full.holdingsAtEnd.chambers, biofluxOnLineAtEnd: full.holdingsAtEnd.biofluxLineItems },
    alarm: { below: phase('chest full', 'below the alarm').alarmAtEnd, atThreshold: phase('chest full', 'at the alarm').alarmAtEnd, chestCounts: { below: phase('chest full', 'below the alarm').chest.end, at: phase('chest full', 'at the alarm').chest.end }, whenFull: full.alarmAtEnd, afterEmptied: phase('chest full', 'chest emptied').alarmAtEnd },
    stalled: { minutes: stall.minutes, chamberCraftsInLast5: stall.chambers.map(c => c.productsInLastMinutes), holdingsAtEnd: stall.holdingsAtEnd },
    recoverySeconds: { 'chest emptied': recovery('chest full', 'chest emptied'), 'bioflux again': recovery('bioflux stalled', 'bioflux again') },
    conservation: Object.fromEntries(Object.entries(report.runs).map(([mode, r]) => [mode, r.conservation])),
    eggsOrForeignItemsOnBlueprint: Object.fromEntries(Object.entries(report.runs).map(([mode, r]) => [mode, r.foreignTotal])),
  };
}
