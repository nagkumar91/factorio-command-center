// The catalogue record of agricultural-loop blueprint 4 (biflux), revision 6 (belt-free), for scripts/index-designed-blueprints.mjs (one line there calls entry()).
// Registered only with a passing native report for the exact string; the figures shown are that report's measured ones.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/agri-supplies/rev6/04-biflux', m = await read(dir + '/manifest.json').catch(() => null), reportFile = dir + '/native-report.json', proof = m && await read(reportFile).catch(() => null);
  if (!m || !proof || proof.passed !== true || proof.blueprintSha256 !== m.candidateSha256) { console.warn('Not registered (no exact-hash passing native report): agri-supplies/rev6/04-biflux'); return null; }
  const n = v => Number(v.toFixed(1)), ms = proof.measured, st = ms.steady;
  const perItem = { 'yumako-mash': ms.inputsPerMinute['yumako-mash'], jelly: ms.inputsPerMinute.jelly, nutrients: ms.inputsPerMinute.nutrients };
  const share = item => m.inputPorts.filter(p => p.item === item).reduce((a, p) => a + p.perMinute, 0);
  return {
    file: dir + '/blueprint.txt',
    info: { name: `Bioflux rev 6 · ${n(m.sizing.perMinute.bioflux)} bioflux a minute by robots`, blueprintSha256: m.candidateSha256,
      inputs: m.inputPorts.map(p => ({ item: p.item, entity: p.chest, side: p.side, perMinute: n(perItem[p.item] * p.perMinute / share(p.item)) })),
      outputs: [{ item: 'bioflux', entity: 'bulk-inserter', side: 'east', perMinute: n(st.outputs['bioflux to NC (OUT-1)']) }, { item: 'bioflux', entity: 'passive-provider-chest', side: 'robots', perMinute: n(st.outputs['bioflux into PB (OUT-2)']) }], footprint: m.footprint },
    category: 'Supplies · Gleba', purpose: 'Supply production', sourceCollection: collection, inputs: [...new Set(m.inputPorts.map(p => p.item))], outputs: m.products,
    proof: { passed: proof.passed, blueprintSha256: proof.blueprintSha256, gameVersion: proof.gameVersion, outputsPerMinute: ms.outputsPerMinute, footprint: m.footprint, scenarios: Object.fromEntries(Object.keys(proof.runs).map(k => [k, { passed: proof.runs[k].passed === true }])) },
    report: reportFile, version: proof.gameVersion,
    setup: [
      `Nauvis (agricultural loop, revision 6, belt-free). Two biochambers on bioflux, each with 4 productivity module 2 (requested by the blueprint). Place with its top-left tile on world tile (${m.worldOrigin.x}, ${m.worldOrigin.y}). In: six requester chests filled by logistic robots (${m.requests.map(q => `${q.chest} ${q.amount} ${q.item}`).join(', ')}). Out: BF1 hands bioflux straight to the nutrient chamber (181.5, 56.5) through two bulk inserters; BF2 fills the passive provider chest PB (180.5, 61.5) up to ${m.sizing.pbCap}; expired mash and jelly go into six passive provider chests. At the target it takes ${n(m.sizing.perMinute['yumako-mash'])} mash, ${n(m.sizing.perMinute.jelly)} jelly and ${n(m.sizing.perMinute.nutrientsBF1 + m.sizing.perMinute.nutrientsBF2)} nutrients a minute and gives ${n(m.sizing.perMinute.bioflux)} bioflux.`,
      `Native test with ${proof.runs.steady.scenario?.bots ?? 60} real logistic robots (speed 4, storage 2) in the roboport at (173, 68): measured over 30 minutes ${n(st.outputs.total)} bioflux a minute (NC ${n(st.outputs['bioflux to NC (OUT-1)'])}, into PB ${n(st.outputs['bioflux into PB (OUT-2)'])}); no requester above ${ms.requesterOverRequestWorstRatio} x its request; oldest mash ${n(st.maxAgeSeconds['yumako-mash'])} s and jelly ${n(st.maxAgeSeconds.jelly)} s in the requesters. Hand-insert 10 nutrients into each biochamber before the first mash. Power by one substation; connect the labelled one.`,
    ],
  };
}
