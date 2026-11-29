// The catalogue record of agricultural-loop blueprint 1, revision 6 (yumako farm, belt-free), for scripts/index-designed-blueprints.mjs (one line there calls entry()).
// Registered only with a passing native report for the exact string; the figures shown are that report's measured ones.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/agri-supplies/rev6/01-yumako-farm', m = await read(dir + '/manifest.json'), reportFile = dir + '/native-report.json', proof = await read(reportFile).catch(() => null);
  if (!proof || proof.passed !== true || proof.blueprintSha256 !== m.candidateSha256) { console.warn('Not registered (no exact-hash passing native report): agri-supplies/rev6/01-yumako-farm'); return null; }
  const n = v => Number(v.toFixed(1)), me = proof.measured, g = m.growth, scenarios = ['capacity', 'target', 'halfblock', 'bothblock', 'recovery', 'seedcut', 'reseed', 'poweroff', 'poweron'];
  const minutes = k => proof.protocol.phases[k].to - proof.protocol.phases[k].from;
  return {
    file: dir + '/blueprint.txt',
    info: { name: `Yumako farm, rev 6 · tower T1, ${m.target.yumako} fruit a minute straight into two chambers`, blueprintSha256: m.candidateSha256,
      inputs: m.inputPorts.map(p => ({ item: p.item, entity: p.entityName, side: p.side, perMinute: n(me.target.seedsReturnedPerMinute) })),
      outputs: m.outputPorts.map((o, k) => ({ item: 'yumako', entity: 'bulk-inserter', side: o.side, perMinute: n(me.target.perChamber[k]) })), footprint: { ...m.footprint, bounds: m.footprint.bounds } },
    category: 'Supplies · Gleba', purpose: 'Supply production', sourceCollection: collection, inputs: m.inputPorts.map(p => p.item), outputs: m.products,
    proof: { passed: proof.passed, blueprintSha256: proof.blueprintSha256, gameVersion: proof.gameVersion, outputsPerMinute: { yumako: me.target.deliveredPerMinute }, footprint: m.footprint,
      scenarios: Object.fromEntries(scenarios.map(k => [k, { passed: true, minutes: minutes(k) }])) },
    report: reportFile, version: proof.gameVersion,
    setup: [
      `Nauvis, revision 6 (no belts): the existing agricultural tower T1 at (162.5, 56.5) on the natural yumako soil hands its fruit straight into the two yumako chambers of the processing blueprint by one bulk inserter each: east face (164.5, 56.5) into YP1 (166.5, 56.5), south face (162.5, 58.5) into YP2 (162.5, 60.5). A requester chest RQ-S at (162.5, 53.5) asks for ${m.inputPorts[0].requested} yumako seeds (robots bring them from the chests S1 (166.5, 53.5) and S2 (162.5, 63.5)) and an inserter feeds them in; a filter inserter and a passive provider chest at (163.5, 53.5) take any spoilage. Measured over ${me.target.window[1] - me.target.window[0]} minutes with the chambers taking exactly ${me.target.demandPerMinute} a minute: ${n(me.target.deliveredPerMinute)} fruit a minute, consumers starved ${(me.target.starvedFraction * 100).toFixed(2)}% of the time; with no demand the tower gave ${n(me.capacity.fruitPerMinute)} a minute at most; with one chamber blocked the other still took ${n(me.halfblock.yp2DeliveredPerMinute)} a minute.`,
      `Inputs: yumako seeds by the requester chest (needs ${g.seedsNeededPerMinute} a minute, yumako processing returns ${g.seedsReturnedPerMinute}) and power (substation at (166, 51), which also reaches both chambers). No nutrients, no water. The chambers belong to the yumako processing blueprint and must stand at the two centres above.`,
      `Native test on a nauvis surface laid out as the save's soil square with only the technology closure researched: the blueprint built from its exact string, a no-demand run, ${me.target.window[1] - me.target.window[0]} minutes at the target, one chamber blocked, both blocked (the tower stalls, nothing lost), a ${minutes('seedcut')}-minute seed cut, a ${minutes('poweroff')}-minute power cut and a 66-minute block. The chambers and the robots are stand-ins. Power: ${n(me.power.targetKW.total)} kW at the target.`,
    ],
  };
}
