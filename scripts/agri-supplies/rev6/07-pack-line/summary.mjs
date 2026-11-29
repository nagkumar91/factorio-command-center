// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const requesterMax = ph => Object.fromEntries(Object.entries(ph.requesters).map(([id, v]) => [id, v.max]));
  const robots = ph => ({ busyMax: ph.robots.busyMax, busyMean: r1(ph.robots.busyMean), planned: ph.robots.planned });
  const crafts = ph => Object.fromEntries(ph.chambers.map(c => [c.id, r1(c.craftsPerMinute)]));
  const alarm = ph => Object.fromEntries(Object.entries(ph.providers).map(([id, v]) => [id, { lit: v.alarm.lit, signal: v.alarm.signal }]));
  const steady = phase('steady', 'steady'), take = phase('robots take', 'steady'), full = phase('chest full', 'chest full'), stall = phase('bioflux stalled', 'bioflux stalled'), limit = phase('limit', 'at the limit');
  const recovery = (mode, name) => phase(mode, name).recovery?.secondsToReach;
  return {
    outputsPerMinute: { 'agricultural-science-pack': r1(steady.providersChangePerMinute) }, inputsPerMinute: { bioflux: r1(steady.consumedPerMinute) },
    steady: { minutes: steady.measuredMinutes, packsArrivedPerMinute: r1(steady.providersChangePerMinute), packsMadePerMinute: r1(steady.packsMadePerMinute), biofluxConsumedPerMinute: r1(steady.consumedPerMinute), biofluxPutInPerMinute: r1(steady.fedPerMinute.measured),
      chamberCraftsPerMinute: crafts(steady), requesterMax: requesterMax(steady), providersEnd: Object.fromEntries(Object.entries(steady.providers).map(([id, v]) => [id, v['end']])), robots: robots(steady), alarm: alarm(steady) },
    robotsTake: { minutes: take.measuredMinutes, labsPerMinute: r1(take.labsPerMinute.measured), packsMadePerMinute: r1(take.packsMadePerMinute), providerChange: Object.fromEntries(Object.entries(take.providers).map(([id, v]) => [id, v.changeOverWindow])), providerMax: Object.fromEntries(Object.entries(take.providers).map(([id, v]) => [id, v.max])), requesterMax: requesterMax(take), robots: robots(take), chamberCraftsPerMinute: crafts(take) },
    alarm: { below: alarm(phase('chest full', 'below the alarm')), atThreshold: alarm(phase('chest full', 'at the alarm')), counts: { below: Object.values(phase('chest full', 'below the alarm').providers).map(v => v['end']), at: Object.values(phase('chest full', 'at the alarm').providers).map(v => v['end']) }, whenFull: alarm(full), afterEmptied: alarm(phase('chest full', 'chests emptied')) },
    chestFull: { minutes: full.minutes, providersEnd: Object.fromEntries(Object.entries(full.providers).map(([id, v]) => [id, v['end']])), secondsToStall: full.secondsToStall, requesterMax: requesterMax(full), requesterAtEnd: Object.fromEntries(Object.entries(full.requesters).map(([id, v]) => [id, v.atEnd])), wrigglers: full.wrigglers, craftsInLast5: full.chambers.map(c => c.productsInLastMinutes) },
    stalled: { minutes: stall.minutes, craftsInLast5: stall.chambers.map(c => c.productsInLastMinutes), requesterMax: requesterMax(stall) },
    atTheLimit: { packsMadePerMinute: r1(limit.packsMadePerMinute), biofluxConsumedPerMinute: r1(limit.consumedPerMinute), labsPerMinute: r1(limit.labsPerMinute.measured), requesterMax: requesterMax(limit), robots: robots(limit), chamberPacksPerMinute: Object.fromEntries(limit.chambers.map(c => [c.id, r1(c.packsPerMinute)])) },
    recoverySeconds: { 'chests emptied': recovery('chest full', 'chests emptied'), 'bioflux again': recovery('bioflux stalled', 'bioflux again') },
    conservation: Object.fromEntries(Object.entries(report.runs).map(([mode, r]) => [mode, r.conservation])),
    eggsOrForeignItemsInChestsHandsRobots: Object.fromEntries(Object.entries(report.runs).map(([mode, r]) => [mode, r.foreignTotal])),
    requesterMaxOverAllScenarios: Math.max(...Object.values(report.runs).flatMap(r => r.stations.map(s => s.rqMax))),
  };
}
