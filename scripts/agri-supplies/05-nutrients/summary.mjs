// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const ids = ['N1', 'N2', 'N3', 'N-GATE'];
  const steady = phase('steady', 'steady'), bio = m.sizing.biofluxPerCraft, perCraft = m.sizing.nutrientsPerCraft;
  const taken = ph => Object.fromEntries([...ids, 'B-OUT'].map(id => [id, r1(ph.drawnPerMinute[id].measured)]));
  const age = (ph, id) => { const s = ph.ageStats[id]; return { mean: r1(s.mean), p50: r1(s.p50), p95: r1(s.p95), max: r1(s.max) }; };
  const machine = (ph, id) => ph.machines.find(x => x.entity === id);
  const nc = steady.machines[0], made = steady.nutrientsMadePerMinute.window;
  const stop = phase('gate stalled', 'gate stopped'), release = phase('gate stalled', 'gate released');
  const cs = phase('consumers stalled', 'consumers stopped'), cr = phase('consumers stalled', 'consumers released');
  const limit = phase('at the limit', 'at the limit'), black = phase('black start', 'black start');
  const sumChest = ph => Object.values(ph.chest).reduce((a, b) => a + b, 0);
  return {
    outputsPerMinute: { nutrients: r1(made), ...Object.fromEntries(ids.map(id => [id, r1(steady.drawnPerMinute[id].measured)])) },
    inputsPerMinute: { bioflux: r1(made / perCraft * bio) },
    steady: {
      minutes: steady.measuredMinutes, nutrientsMadePerMinute: r1(made), biofluxIntoChamberPerMinute: r1(made / perCraft * bio), takenPerMinute: taken(steady), missedPerMinute: Object.fromEntries(ids.map(id => [id, r1(steady.missedPerMinute[id])])),
      nutrientsBurnedPerMinute: r1(steady.nutrientsBurnedPerMinute.phase), chamberWorkingShare: r1(steady.ncWorkingShare * 100), chamberFuelEmptySeconds: nc.fuelEmptySeconds, handFedNutrients: report.runs.steady.handFedNutrients,
      ageSeconds: Object.fromEntries([...ids, 'trunk'].map(id => [id, age(steady, id)])), staleHandSeconds: r1(steady.handOldestSeconds), spoilageChestAfter40Minutes: sumChest(steady),
    },
    blackStart: { selfFeedingMinute: black.selfFeedingMinute, handFedNutrients: report.runs['black start'].handFedNutrients, minutes: black.minutes, nutrientsMadePerMinute: r1(black.nutrientsMadePerMinute.phase) },
    gateStalled: {
      stoppedMinutes: stop.minutes, takenWhileStopped: taken(stop), spoilageInChestsAfterStop: sumChest(stop), spoilageOnGateTailAtEnd: stop.tailSpoilageAtEnd,
      bf2FuelEmptySeconds: machine(stop, 'BF2').fuelEmptySeconds, ncFuelEmptySeconds: stop.machines[0].fuelEmptySeconds,
      recoverySeconds: release.recovery['N-GATE'].secondsToReach, spoilageThatReachedTheGate: release.allowedForeignItems, takenAfterRelease: taken(release),
    },
    consumersStalled: { stoppedMinutes: cs.minutes, spoilageInChestsAfterStop: sumChest(cs), takenAfterRelease: taken(cr), standingSpoilageAtEnd: cr.standingSpoilageAtEnd, spoilageInChestsAtEnd: sumChest(cr) },
    atTheLimit: { gatePerMinute: r1(limit.drawnPerMinute['N-GATE'].measured), nutrientsMadePerMinute: r1(limit.nutrientsMadePerMinute.phase), chamberWorkingShare: r1(limit.machines[0].statusSamples.working / Object.values(limit.machines[0].statusSamples).reduce((a, b) => a + b, 0) * 100) },
  };
}
