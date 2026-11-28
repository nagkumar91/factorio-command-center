// The measured figures of a native report, in one shape the manifest, the README and the site read. Every number comes from the report.
const r1 = v => Math.round(v * 10) / 10;
export function summarize(report, m) {
  const item = Object.fromEntries([...m.inputPorts, ...m.outputPorts].map(x => [x.id, x.item]));
  const phase = (mode, name) => report.runs[mode].phases.find(x => x.name === name);
  const rates = ph => ({
    outputsPerMinute: Object.fromEntries(m.outputPorts.map(o => [o.item, r1(ph.drawnPerMinute[o.id].measured)])),
    inputsPerMinute: Object.fromEntries(m.inputPorts.map(i => [i.item, r1(ph.fedPerMinute[i.id].measured)])),
    consumedPerMinute: Object.fromEntries(m.inputPorts.map(i => [i.item, r1(ph.consumedPerMinute[i.id])])),
  });
  const working = ph => { const s = ph.machines[0].statusSamples, total = Object.values(s).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(1000 * v / total) / 10])); };
  const steady = phase('throttled', 'steady'), limit = phase('overfed', 'at the limit');
  const recovery = (mode, name) => phase(mode, name).recovery?.[m.outputPorts.find(o => o.item === 'yumako-mash').id]?.secondsToReach;
  const held = (mode, name) => phase(mode, name).holdingsAtEnd;
  return {
    outputsPerMinute: rates(steady).outputsPerMinute, inputsPerMinute: rates(steady).inputsPerMinute,
    steady: { ...rates(steady), machineStatusPercent: working(steady), minutes: steady.measuredMinutes },
    atTheLimit: { ...rates(limit), machineStatusPercent: working(limit), minutes: limit.measuredMinutes },
    recoverySeconds: { 'mash exit released': recovery('throttled', 'release'), 'seed exit released': recovery('seeds blocked', 'seed exit released'), 'nutrients supplied': recovery('nutrients withheld', 'nutrients supplied'), 'fruit supplied': recovery('fruit withheld', 'fruit supplied') },
    blocked: {
      mashExit: { minutes: phase('throttled', 'mash exit blocked').minutes, crafts: phase('throttled', 'mash exit blocked').machines[0].products, holdingsAtEnd: held('throttled', 'mash exit blocked') },
      seedExit: { minutes: phase('seeds blocked', 'seed exit blocked').minutes, mashPerMinuteLast10: r1(phase('seeds blocked', 'seed exit blocked').drawnPerMinute[m.outputPorts.find(o => o.item === 'yumako-mash').id].measured), holdingsAtEnd: held('seeds blocked', 'seed exit blocked') },
    },
    cold: { nutrientsWithheldMash: r1(phase('nutrients withheld', 'nutrients withheld').drawnPerMinute[m.outputPorts.find(o => o.item === 'yumako-mash').id].phase), fruitWithheldMashLast10: r1(phase('fruit withheld', 'fruit withheld').drawnPerMinute[m.outputPorts.find(o => o.item === 'yumako-mash').id].measured) },
    spoilageItemsLeftOnMashExit: Object.fromEntries(Object.entries({ 'mash exit blocked': phase('throttled', 'mash exit blocked'), release: phase('throttled', 'release'), 'seed exit blocked': phase('seeds blocked', 'seed exit blocked'), 'fruit withheld': phase('fruit withheld', 'fruit withheld') }).map(([k, ph]) => [k, ph.allowedForeignItems])),
  };
}
