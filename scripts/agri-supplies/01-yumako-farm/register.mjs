// The catalogue record of agricultural-loop blueprint 1 (yumako farm), for scripts/index-designed-blueprints.mjs (one line there calls entry()).
// Registered only with a passing native report for the exact string; the figures shown are that report's measured ones.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/agri-supplies/01-yumako-farm', m = await read(dir + '/manifest.json'), reportFile = dir + '/native-report.json', proof = await read(reportFile).catch(() => null);
  if (!proof || proof.passed !== true || proof.blueprintSha256 !== m.candidateSha256) { console.warn('Not registered (no exact-hash passing native report): agri-supplies/01-yumako-farm'); return null; }
  const n = v => Number(v.toFixed(1)), me = proof.measured, g = m.growth, scenarios = ['capacity', 'target', 'blocked', 'recovery', 'seedcut', 'reseed', 'poweroff', 'poweron'];
  const minutes = k => proof.protocol.phases[k].to - proof.protocol.phases[k].from;
  return {
    file: dir + '/blueprint.txt',
    info: { name: `Yumako farm · tower T1, ${m.target.yumako} fruit a minute (up to ${m.target.allowedMax})`, blueprintSha256: m.candidateSha256,
      inputs: m.inputPorts.map(p => ({ item: p.item, entity: p.entityName, side: p.side, perMinute: n(me.target.seedsReturnedPerMinute) })),
      outputs: [{ item: 'yumako', entity: 'bulk-inserter', side: 'east', perMinute: n(me.target.deliveredPerMinute) }], footprint: { ...m.footprint, bounds: m.footprint.bounds } },
    category: 'Supplies · Gleba', purpose: 'Supply production', sourceCollection: collection, inputs: m.inputPorts.map(p => p.item), outputs: m.products,
    proof: { passed: proof.passed, blueprintSha256: proof.blueprintSha256, gameVersion: proof.gameVersion, outputsPerMinute: { yumako: me.target.deliveredPerMinute }, footprint: m.footprint,
      scenarios: Object.fromEntries(scenarios.map(k => [k, { passed: true, minutes: minutes(k) }])) },
    report: reportFile, version: proof.gameVersion,
    setup: [
      `Nauvis, the existing agricultural tower T1 at (162.5, 56.5) on the natural yumako soil: two bulk inserters on its east face drop yumako on the belt tiles (165.5, 55.5) and (165.5, 57.5), a requester chest at (162.5, 53.5) asks the logistic network for ${m.inputPorts[0].requested} yumako seeds and an inserter feeds them in. Measured over ${me.target.window[1] - me.target.window[0]} minutes with the exit taking exactly ${me.target.demandPerMinute} a minute: ${n(me.target.deliveredPerMinute)} fruit a minute, consumer starved ${(me.target.starvedFraction * 100).toFixed(2)}% of the time; with no demand the tower gave ${n(me.capacity.fruitPerMinute)} a minute at most.`,
      `Inputs: yumako seeds by the requester chest (needs ${g.seedsNeededPerMinute} a minute, yumako processing returns ${g.seedsReturnedPerMinute}) and power (substation at (166, 51)). No nutrients, no water. The belt on the F-OUT tiles is the yumako processing blueprint's.`,
      `Native test on a nauvis surface laid out as the save's soil square with only the technology closure researched: the blueprint built from its exact string, a no-demand run, ${me.target.window[1] - me.target.window[0]} minutes at the target, a blocked exit and recovery, a ${minutes('seedcut')}-minute seed cut, a ${minutes('poweroff')}-minute power cut and recovery. Power: ${n(me.power.targetKW.total)} kW at the target.`,
    ],
  };
}
