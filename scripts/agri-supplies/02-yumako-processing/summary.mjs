// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const items = ['yumako', 'nutrients'], outs = ['yumako-mash', 'yumako-seed'];
  const rates = ph => ({
    outputsPerMinute: { ...Object.fromEntries(outs.map(i => [i, r1(ph.drawnPerMinute[i].measured)])), ...Object.fromEntries(m.outputPorts.map(o => [o.id, r1(ph.drawnPerMinute[o.id].measured)])) },
    inputsPerMinute: { ...Object.fromEntries(items.map(i => [i, r1(ph.fedPerMinute[i].measured)])), ...Object.fromEntries(m.inputPorts.map(i => [i.id, r1(ph.fedPerMinute[i.id].measured)])) },
  });
  const crafts = ph => Object.fromEntries(ph.machines.map(x => [x.role, r1(x.productsPerMinute)]));
  const status = ph => Object.fromEntries(ph.machines.map(x => { const total = Object.values(x.statusSamples).reduce((a, b) => a + b, 0); return [x.role, Object.fromEntries(Object.entries(x.statusSamples).map(([k, v]) => [k, Math.round(1000 * v / total) / 10]))]; }));
  const steady = phase('steady', 'steady'), limit = phase('overfed', 'at the limit'), cut = phase('fuel cut', 'N1 cut'), restored = phase('fuel cut', 'N1 restored');
  const blocked = phase('steady', 'mash blocked 2 min'), long = phase('long block', 'mash blocked 10 min'), longRelease = phase('long block', 'release');
  const rec = (mode, name) => phase(mode, name).recovery?.['yumako-mash']?.secondsToReach;
  const chestSpoilage = ph => Object.fromEntries(Object.entries(ph.holdingsAtEnd.chests).map(([id, c]) => [id, c.spoilage || 0]));
  const chestSeeds = ph => Object.fromEntries(Object.entries(ph.holdingsAtEnd.chests).map(([id, c]) => [id, c['yumako-seed'] || 0]));
  const perChamberLimit = Object.fromEntries(m.outputPorts.filter(o => o.item === 'yumako-mash').map(o => [o.id, r1(limit.drawnPerMinute[o.id].measured)]));
  const age = ph => ph.worstMashAgeSeconds === undefined ? null : r1(ph.worstMashAgeSeconds);
  return {
    outputsPerMinute: rates(steady).outputsPerMinute, inputsPerMinute: rates(steady).inputsPerMinute,
    steady: { ...rates(steady), chamberCraftsPerMinute: crafts(steady), machineStatusPercent: status(steady), minutes: steady.measuredMinutes, worstMashAgeAtMashTilesSeconds: age(steady), meanMashAgeAtMashTilesSeconds: Object.fromEntries(Object.entries(steady.ageOfMashAtExitSeconds).map(([k, v]) => [k, r1(v.meanSeconds)])), seedChestsAtEnd: chestSeeds(steady) },
    atTheLimit: { ...rates(limit), chamberCraftsPerMinute: crafts(limit), machineStatusPercent: status(limit), minutes: limit.measuredMinutes, mashPerChamberPerMinute: perChamberLimit, mashPerChamberPerSecond: Object.fromEntries(Object.entries(perChamberLimit).map(([k, v]) => [k, Math.round(v / 6) / 10])) },
    mashBlocked2min: { minutes: blocked.minutes, craftsInLastMinute: blocked.machines.map(x => [x.role, x.craftsInLast['1']]), holdingsAtEnd: blocked.holdingsAtEnd, spoilageItemsOnMashTiles: blocked.allowedForeignItems },
    fuelCut: { N1CutMashPerMinute: r1(cut.drawnPerMinute['yumako-mash'].measured), chamberCraftsPerMinute: crafts(cut), craftsInLast10Min: Object.fromEntries(cut.machines.map(x => [x.role, x.craftsInLast['10']])), fruitTakenPerMinute: r1(cut.fedPerMinute['IN-FRUIT'].measured), nutrientsTakenPerMinute: { N1: r1(cut.fedPerMinute.N1.measured), N2: r1(cut.fedPerMinute.N2.measured) }, restoredMashPerMinute: r1(restored.drawnPerMinute['yumako-mash'].measured), restoredChamberCraftsPerMinute: crafts(restored) },
    longBlock: { minutes: long.minutes, spoilageItemsFoundOutsideSteady: long.allowedForeignItems, seedChestSpoilageAtEnd: chestSpoilage(long), seedChestSeedsAtEnd: chestSeeds(long), spoilageOnMashTilesAfterRelease: longRelease.allowedForeignItems, holdingsAtEnd: long.holdingsAtEnd },
    recoverySeconds: { 'mash tiles released (2 min block)': rec('steady', 'release'), 'N1 restored': null, 'mash tiles released (10 min block)': rec('long block', 'release') },
  };
}
