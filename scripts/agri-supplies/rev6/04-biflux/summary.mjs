// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const steady = phase('steady', 'steady'), ample = phase('steady', 'ample supply'), limit = phase('at the limit', 'at the limit'), greedy = phase('steady', 'nutrient chamber takes all');
  const shares = ph => Object.fromEntries(ph.machines.map(x => [x.role.split(':')[0], x.statusSamples]).map(([k, s]) => { const total = Object.values(s).reduce((a, b) => a + b, 0); return [k, Object.fromEntries(Object.entries(s).map(([n, v]) => [n, Math.round(1000 * v / total) / 10]))]; }));
  // products_finished counts the productivity bonus as extra finished crafts, so real crafts a minute = products / (1 + productivity).
  const crafts = ph => Object.fromEntries(ph.machines.map(x => [x.role.split(':')[0], r1(x.productsPerMinute / (1 + m.sizing.productivity))]));
  const outs = ph => ({ 'bioflux to NC (OUT-1)': r1(ph.drawnPerMinute.nc.measured), 'bioflux into PB (OUT-2)': r1(ph.drawnPerMinute.pReceived.measured), total: r1(ph.totalDrawnPerMinute.measured) });
  const consumed = ph => ({ 'yumako-mash': r1(ph.consumedPerMinute['yumako-mash']), jelly: r1(ph.consumedPerMinute.jelly), nutrients: r1(ph.consumedPerMinute.nutrients) });
  const fedOf = ph => ({ 'yumako-mash': r1(ph.fedPerMinute.mash.measured), jelly: r1(ph.fedPerMinute.jelly.measured), nutrients: r1(ph.fedPerMinute.nutrients.measured) });
  const jelly = report.runs['jelly starved'], bf2 = report.runs['bf2 blocked'], boot = report.runs.bootstrap;
  const rec = (run, name) => run.phases.find(x => x.name === name).recovery?.secondsToReach;
  const hold = (run, name) => run.phases.find(x => x.name === name).holdingsAtEnd;
  const spoilIn = h => ['RQ-M1', 'RQ-J1', 'RQ-M2', 'RQ-J2'].reduce((n, id) => n + (h.requesters[id].spoilage || 0), 0);
  const spoilOut = h => Object.values(h.spoilageOut).reduce((n, c) => n + (c.spoilage || 0), 0);
  const starve = phase('jelly starved', 'jelly withheld'), again = phase('jelly starved', 'jelly again');
  const blocked = phase('bf2 blocked', 'pack line blocked');
  const maxOf = (ph, ids) => Object.fromEntries(ids.map(id => [id, ph.requesterMax[id]]));
  const allPhases = Object.values(report.runs).flatMap(r => r.phases);
  const ratio = Math.max(...allPhases.flatMap(ph => Object.entries(ph.requesterMax).map(([id, v]) => v / m.requests.find(q => q.chest === id).amount)));
  return {
    outputsPerMinute: { bioflux: r1(steady.totalDrawnPerMinute.measured), 'bioflux to NC': r1(steady.drawnPerMinute.nc.measured), 'bioflux into PB': r1(steady.drawnPerMinute.pReceived.measured) },
    inputsPerMinute: { 'yumako-mash': r1(steady.consumedPerMinute['yumako-mash']), jelly: r1(steady.consumedPerMinute.jelly), nutrients: r1(steady.consumedPerMinute.nutrients) },
    steady: { outputs: outs(steady), offered: fedOf(steady), consumed: consumed(steady), craftsPerMinute: crafts(steady), machineStatusPercent: shares(steady), maxAgeSeconds: steady.maxAgeSeconds, chamberAgeSeconds: steady.chamberAgeSeconds, maxSpoilageInRequesters: steady.maxSpoilageInRequesters,
      requesterMax: steady.requesterMax, requesterMin: steady.requesterMin, pbMax: steady.pbMax, pbMin: steady.pbMin, robots: steady.robots, minutes: steady.measuredMinutes },
    ample: { outputs: outs(ample), offered: fedOf(ample), consumed: consumed(ample), maxAgeSeconds: ample.maxAgeSeconds, chamberAgeSeconds: ample.chamberAgeSeconds, maxSpoilageInRequesters: ample.maxSpoilageInRequesters, requesterMax: ample.requesterMax, requesterMin: ample.requesterMin, pbMax: ample.pbMax, pbMin: ample.pbMin, robots: ample.robots, minutes: ample.measuredMinutes },
    nutrientChamberTakesAll: { outputs: outs(greedy), craftsPerMinute: crafts(greedy) },
    atTheLimit: { outputs: outs(limit), consumed: consumed(limit), craftsPerMinute: crafts(limit), machineStatusPercent: shares(limit), robots: limit.robots, minutes: limit.measuredMinutes },
    requesterOverRequestWorstRatio: Math.round(ratio * 100) / 100,
    jellyStarved: { stoppedMinutes: 2, spoilageInRequestersAtEndOfStarve: spoilIn(hold(jelly, 'jelly withheld')), spoilageOutAtEndOfStarve: spoilOut(hold(jelly, 'jelly withheld')), spoilageTakenByRecyclerStandIn: starve.spoilageTakenByRecycler,
      maxSpoilageInRequesters: starve.maxSpoilageInRequesters, recoverySeconds: rec(jelly, 'jelly again'), spoilageInRequestersAfterRecovery: spoilIn(hold(jelly, 'jelly again')), maxAgeSecondsAfterRecovery: again.maxAgeSeconds },
    pbBlocked: { 'bioflux to NC': r1(blocked.drawnPerMinute.nc.measured), 'bioflux into PB': r1(blocked.drawnPerMinute.pReceived.measured), pbAtEnd: hold(bf2, 'pack line blocked').pb, pbMax: blocked.pbMax, craftsPerMinute: crafts(blocked), recoverySeconds: rec(bf2, 'pack line released') },
    bootstrap: { bioflux: r1(phase('bootstrap', 'hand-fed nutrients only').totalDrawnPerMinute.phase * phase('bootstrap', 'hand-fed nutrients only').minutes), handFedNutrientsEach: 10, recoverySeconds: rec(boot, 'fuel from the loop') },
  };
}
