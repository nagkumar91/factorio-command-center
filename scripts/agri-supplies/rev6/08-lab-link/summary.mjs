// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode]?.phases.find(x => x.name === name);
  const rate = ph => r1(ph.deliveredPerMinute.measured);
  const steady = phase('steady', 'steady'), five = phase('eight bots', 'eight bots'), released = phase('labs blocked', 'labs released'), blocked = phase('labs blocked', 'labs blocked'), off = phase('roboport off', 'roboport removed'), before = phase('roboport off', 'steady');
  const rec = ph => ph?.recovery?.secondsToReach ?? null;
  const cons = ph => ph && { fed: ph.conservation.fedTotal, provider: ph.conservation.provider, chests: ph.conservation.chests, inRobots: ph.conservation.inRobots, taken: ph.conservation.taken };
  return {
    steady: { botsUsed: report.runs.steady.scenario.bots, deliveredPerMinute: rate(steady), outputsPerMinute: { 'agricultural-science-pack': rate(steady) }, inputsPerMinute: { 'agricultural-science-pack': r1(steady.fedPerMinute) }, providerDrift: steady.providerDrift, providerLevels: steady.providerLevels, chestMinuteMinimum: steady.chestMinuteMinimum, robotsInFlightMean: r1(steady.robotsInFlightMean), minutes: steady.measuredMinutes },
    battery: { minEnergyJ: steady.battery.minEnergyJ, minLoadedEnergyJ: steady.battery.minLoadedEnergyJ, batteryJ: steady.battery.batteryJ, zeroEnergySamples: steady.battery.zeroEnergySamples, chargingSamplesWithCargo: steady.battery.chargingSamplesWithCargo, chargingSamplesMidRoute: steady.battery.chargingSamplesMidRoute, chargingSamplesEmpty: steady.battery.chargingSamplesEmpty },
    eightBots: { botsUsed: report.runs['eight bots'].scenario.bots, deliveredPerMinute: rate(five), perBot: r1(rate(five) / 8), botsForTarget: Math.ceil(60 / (rate(five) / 8)), robotsInFlightMean: r1(five.robotsInFlightMean) },
    labsBlocked: { blockedDelivered: rate(blocked), providerGrowth: blocked.providerDrift, conservation: cons(blocked), releasedDeliveredPerMinute: rate(released), recoverySeconds: rec(released), conservationAfter: cons(released) },
    roboportOff: { removed: off.events[0] && [off.events[0].x, off.events[0].y], beforePerMinute: rate(before), afterPerMinute: rate(off), recoverySeconds: rec(off), minEnergyBeforeJ: before.battery.minEnergyJ, minEnergyAfterJ: off.battery.minEnergyJ, networksAfter: off.events[0]?.networkAfter?.count },
  };
}
