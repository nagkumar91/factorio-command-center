// The measured figures of the native report: what the README, the manifest and the site state. Every number is read from the report, none typed in.
export function summarize(report, m) {
  const th = report.runs.throttled, fc = report.runs['fuel cut'], ce = report.runs.ceiling, cl = report.runs['cold loop'], bs = report.runs.bootstrap, lb = report.runs['long block'];
  const phase = (run, name) => run.phases.find(p => p.name === name);
  const steady = phase(th, 'steady'), blocked = phase(th, 'jelly exit blocked'), release = phase(th, 'release'), cut = phase(fc, 'nutrients withheld'), back = phase(fc, 'nutrients supplied'), cap = phase(ce, 'no demand'), cold = phase(cl, 'steady'), boot = phase(bs, '10 nutrients by hand'), longRel = phase(lb, 'release');
  const r = (v, d = 2) => Number(v.toFixed(d));
  return {
    steady: { minutes: Math.round(steady.measuredMinutes), jellyPerMinute: r(steady.perMinute.jellyDrawn), jellyMadePerMinute: r(steady.perMinute.jellyMade), fruitPerMinute: r(steady.perMinute.fruitUsed), nutrientsPerMinute: r(steady.perMinute.nutrientsUsed), seedsPerMinute: r(steady.perMinute.seedsMade), treesMin: steady.trees.min, treesMax: steady.trees.max, towerKW: r(steady.perMinute.towerKW), inserterKW: r(steady.perMinute.inserterKW), starved: steady.starved, chamberStatus: steady.statusSamples.chamber, towerStatus: steady.statusSamples.tower },
    blocked: { jellyPerMinute: r(blocked.perMinute.jellyDrawn), craftsInLastMinutes: blocked.craftsInLastMinutes, treesAtStart: blocked.trees.atStart, treesAtEnd: blocked.trees.atEnd, fruitOnBeltAtEnd: blocked.fruitState.atEnd.belts, fruitInTowerOutputAtEnd: blocked.fruitState.atEnd.towerOut },
    release: { recovery: release.recovery, jellyPerMinute: r(release.perMinute.jellyDrawn), allowedSpoilage: release.allowedForeignItems },
    fuelCut: { jellyPerMinute: r(cut.perMinute.jellyDrawn), craftsInLastMinutes: cut.craftsInLastMinutes, treesAtStart: cut.trees.atStart, treesAtEnd: cut.trees.atEnd, fruitOnBeltAtEnd: cut.fruitState.atEnd.belts, recovery: back.recovery },
    ceiling: { fruitPerMinute: r(cap.perMinute.fruitHarvested), treesMax: cap.trees.max, treesMin: cap.trees.min, armLimitPerMinute: r(m.sizing.armsPerMinute.fruitIn), minutes: Math.round(cap.measuredMinutes), plantableCells: Object.keys(ce.treeCells || {}).length },
    longBlock: { recovery: longRel.recovery, allowedSpoilage: longRel.allowedForeignItems },
    coldLoop: { treesStart: cold.trees.atStart, treesEnd: cold.trees.atEnd, jellyPerMinute: r(cold.perMinute.jellyDrawn), seedsPerMinute: r(cold.perMinute.seedsMade), minutes: Math.round(cold.measuredMinutes) },
    bootstrap: { crafts: r(boot.craftsTotal / (1 + m.sizing.productivity), 0), jelly: r(boot.jellyTotal, 0) },
    transitSeconds: th.transit.seconds ?? null, treesPlanted: th.treesPlanted,
    inputsPerMinute: { nutrients: r(steady.perMinute.nutrientsUsed), 'jellynut-seed': r(steady.perMinute.seedsMade) },
    outputsPerMinute: { jelly: r(steady.perMinute.jellyDrawn), 'jellynut-seed': r(steady.perMinute.seedsMade) },
  };
}
