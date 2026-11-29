// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const steady = phase('steady', 'steady'), limit = phase('at the limit', 'at the limit'), greedy = phase('steady', 'nutrient chamber takes all');
  const shares = ph => Object.fromEntries(ph.machines.map(x => [x.role.split(':')[0], x.statusSamples]).map(([k, s]) => { const total = Object.values(s).reduce((a, b) => a + b, 0); return [k, Object.fromEntries(Object.entries(s).map(([n, v]) => [n, Math.round(1000 * v / total) / 10]))]; }));
  // products_finished counts the productivity bonus as extra finished crafts, so real crafts a minute = products / (1 + productivity).
  const crafts = ph => Object.fromEntries(ph.machines.map(x => [x.role.split(':')[0], r1(x.productsPerMinute / (1 + m.sizing.productivity))]));
  const outs = ph => ({ 'bioflux to the nutrient chamber (OUT-1)': r1(ph.drawnPerMinute['OUT-1'].measured), 'bioflux on B-OUT (OUT-2)': r1(ph.drawnPerMinute['OUT-2'].measured), total: r1(ph.totalDrawnPerMinute.measured) });
  const ins = ph => Object.fromEntries(m.inputPorts.map(i => [i.id + ' ' + i.item, r1(ph.fedPerMinute[i.id].measured)]));
  const consumed = ph => Object.fromEntries(m.inputPorts.map(i => [i.id + ' ' + i.item, r1(ph.consumedPerMinute[i.id])]));
  const jelly = report.runs['jelly starved'], bf2 = report.runs['bf2 blocked'], boot = report.runs.bootstrap;
  const rec = (run, name) => run.phases.find(x => x.name === name).recovery?.secondsToReach;
  const holdings = (run, name) => run.phases.find(x => x.name === name).holdingsAtEnd;
  const chestSpoilage = h => h.spoilageChests.reduce((n, c) => n + (c.contents.spoilage || 0), 0);
  const inMachines = h => Object.fromEntries(h.machine.map(x => [x.role.split(':')[0], x.input]));
  return {
    outputsPerMinute: { bioflux: r1(steady.totalDrawnPerMinute.measured), 'bioflux to the nutrient chamber': r1(steady.drawnPerMinute['OUT-1'].measured), 'bioflux on B-OUT': r1(steady.drawnPerMinute['OUT-2'].measured) },
    inputsPerMinute: { 'yumako-mash': r1(steady.fedPerMinute['IN-1'].measured + steady.fedPerMinute['IN-2'].measured), jelly: r1(steady.fedPerMinute['IN-3'].measured), nutrients: r1(steady.fedPerMinute['IN-4'].measured + steady.fedPerMinute['IN-5'].measured) },
    steady: { outputs: outs(steady), inputs: ins(steady), consumed: consumed(steady), craftsPerMinute: crafts(steady), machineStatusPercent: shares(steady), maxAgeSeconds: steady.maxAgeSeconds, minutes: steady.measuredMinutes },
    nutrientChamberTakesAll: { outputs: outs(greedy), craftsPerMinute: crafts(greedy) },
    atTheLimit: { outputs: outs(limit), inputs: ins(limit), consumed: consumed(limit), craftsPerMinute: crafts(limit), machineStatusPercent: shares(limit), minutes: limit.measuredMinutes },
    jellyStarved: { stoppedMinutes: 2, mashAgeAtEndSeconds: phase('jelly starved', 'jelly withheld').maxAgeSeconds['yumako-mash'], spoilageSecondsOnFeedBelts: phase('jelly starved', 'jelly withheld').spoilageSeenOnFeedBelts, machineInputsAtEndOfStarve: inMachines(holdings(jelly, 'jelly withheld')), spoilageInChestsAfterStarve: chestSpoilage(holdings(jelly, 'jelly withheld')), recoverySeconds: rec(jelly, 'jelly again'), spoilageInChestsAfterRecovery: chestSpoilage(holdings(jelly, 'jelly again')) },
    bf2Blocked: { 'bioflux to the nutrient chamber': r1(phase('bf2 blocked', 'B-OUT blocked').drawnPerMinute['OUT-1'].measured), 'bioflux on B-OUT': r1(phase('bf2 blocked', 'B-OUT blocked').drawnPerMinute['OUT-2'].measured), craftsPerMinute: crafts(phase('bf2 blocked', 'B-OUT blocked')), recoverySeconds: rec(bf2, 'B-OUT released') },
    bootstrap: { bioflux: r1(phase('bootstrap', 'hand-fed nutrients only').totalDrawnPerMinute.phase * phase('bootstrap', 'hand-fed nutrients only').minutes), handFedNutrientsEach: 10, recoverySeconds: rec(boot, 'fuel from the loop') },
  };
}
