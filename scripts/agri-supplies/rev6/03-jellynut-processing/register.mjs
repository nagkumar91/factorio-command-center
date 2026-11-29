// The catalogue record of agricultural-loop blueprint 3, revision 6 (jellynut processing, belt-free), for scripts/index-designed-blueprints.mjs (one line there calls entry()).
// Registered as natively tested only with a passing native report for the exact string; the figures shown are that report's measured ones.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/agri-supplies/rev6/03-jellynut-processing', m = await read(dir + '/manifest.json').catch(() => null);
  if (!m) return null;
  const reportFile = dir + '/native-report.json', proof = await read(reportFile).catch(() => null), ok = !!(proof && proof.passed === true && proof.blueprintSha256 === m.candidateSha256);
  if (!ok) console.warn('Registered as untested (no exact-hash passing native report): agri-supplies/rev6/03-jellynut-processing');
  const n = v => Number(v.toFixed(1)), ms = ok && proof.measured, sizing = m.sizing;
  const inM = p => ok ? n(ms.inputsPerMinute[p.id]) : p.perMinute;
  const outM = p => ok ? n(p.item === 'jelly' ? ms.outputsPerMinute.jelly / 2 : ms.outputsPerMinute[p.item]) : p.perMinute;
  return {
    file: dir + '/blueprint.txt',
    info: { name: 'Jellynut processing, revision 6 (crates) · ' + m.targets.jelly + ' jelly a minute', blueprintSha256: m.candidateSha256,
      inputs: m.inputPorts.map(p => ({ item: p.item, entity: p.entity, side: p.side, perMinute: inM(p) })),
      outputs: m.outputPorts.map(o => ({ item: o.item, entity: o.entity, side: o.side, perMinute: outM(o) })), footprint: m.footprint },
    category: 'Supplies · Gleba', purpose: 'Supply production', sourceCollection: collection, inputs: [...new Set(m.inputPorts.map(p => p.item))], outputs: m.products,
    ...(ok ? { proof: { ...proof, outputsPerMinute: ms.outputsPerMinute }, report: reportFile } : {}), version: m.requiredGameVersion,
    setup: [
      `Gleba, closed agricultural loop 3 of 8, revision 6 (no belts). Place with its top-left tile on world tile (${m.worldOrigin.x},${m.worldOrigin.y}): tower T2 at (192.5,56.5) on the natural jellynut soil and one biochamber with four productivity-module-2 (item request) on jellynut processing, the tower feeding it through one inserter. In: nutrients by the requester chest RQ-N3 (188.5,59.5, nutrients ${m.inputPorts[0].request}) and jellynut seeds by the requester chest RQ-S2 (192.5,53.5, ${m.inputPorts[1].request}); out: jelly into the passive provider chests PJ1a (185.5,55.5) and PJ1b (185.5,57.5), each filled only below ${sizing.requests.jellyCapPerChest} jelly by a bulk inserter wired to its chest, and seeds into the passive provider chest S3 (188.5,53.5). At the target it takes ${m.inputPorts.map(p => p.item + ' ' + p.perMinute + '/min').join(', ')} and gives ${m.products.join(' and ')}.`,
      ok ? `Measured over ${ms.steady.minutes} minutes with 100 robots (storage 2, speed 4) and jelly drained at ${m.targets.jelly} a minute: ${n(ms.outputsPerMinute.jelly)} jelly and ${ms.steady.seedsPerMinute} seeds a minute from ${n(ms.steady.fruitPerMinute)} fruit and ${n(ms.steady.nutrientsPerMinute)} nutrients; the oldest jelly drained was ${n(ms.steady.maxAgeAtDrawMinutes)} minutes old. Ask for at most 100 jelly in each requester that takes from PJ1a/PJ1b: a jelly stack holds 100 and a second stack in a requester spoils (native: requests 262 and 119 waste ${n(ms.requestVariants['262-119'].spoiledPerMinute)} jelly a minute, 100 and 100 waste ${n(ms.requestVariants['100-100'].spoiledPerMinute)}).` : 'Static audit only; no native run for this string.',
      'Hand-insert 10 nutrients into the biochamber before the first fruit. Jelly spoils in 4 minutes: the provider chest that the robots do not draw from loses its (small) stack that often. Power by one substation; connect the labelled one.',
    ],
  };
}
