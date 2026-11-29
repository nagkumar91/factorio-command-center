// The catalogue record of revision-6 agricultural-loop blueprint 7 (pack line: bioflux requester chests in, pack provider chests out), for
// scripts/index-designed-blueprints.mjs (one line there calls entry()). Registered only with a passing native report for the exact string.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/agri-supplies/rev6/07-pack-line', m = await read(dir + '/manifest.json').catch(() => null), reportFile = dir + '/native-report.json', proof = m && await read(reportFile).catch(() => null);
  if (!m || !proof || proof.passed !== true || proof.blueprintSha256 !== m.candidateSha256) { console.warn('Not registered (no exact-hash passing native report): agri-supplies/rev6/07-pack-line'); return null; }
  const n = v => Number(v.toFixed(1)), me = proof.measured, packsEach = m.outputPorts.length ? me.outputsPerMinute['agricultural-science-pack'] / m.outputPorts.length : 0;
  return {
    file: dir + '/blueprint.txt',
    info: { name: `Agri pack line rev 6 · ${m.targets['agricultural-science-pack']} science packs a minute by robots`, blueprintSha256: m.candidateSha256,
      inputs: m.inputPorts.map(p => ({ item: p.item, entity: 'requester-chest', side: p.id === 'RQ-B_C' ? 'south' : 'north', perMinute: n(me.inputsPerMinute.bioflux / m.inputPorts.length) })),
      outputs: m.outputPorts.map(o => ({ item: o.item, entity: 'passive-provider-chest', side: o.id === 'PK_A' ? 'north' : 'east', perMinute: n(packsEach) })), footprint: m.footprint },
    category: 'Supplies · Gleba', purpose: 'Supply production', sourceCollection: collection, inputs: [...new Set(m.inputPorts.map(p => p.item))], outputs: m.products,
    proof: { passed: proof.passed, blueprintSha256: proof.blueprintSha256, gameVersion: proof.gameVersion, outputsPerMinute: me.outputsPerMinute }, report: reportFile, version: proof.gameVersion,
    setup: [
      `Gleba loop, revision 6 (robots, no belts), pack line. Place with its top-left tile on world tile (${m.site.originWorldTile.x},${m.site.originWorldTile.y}) in the egg cell yard beside the three pack chambers P-A (181.5,84.5), P-B (189.5,84.5), P-C (185.5,89.5) (the chambers are the egg cell blueprint's, not this one's): three requester chests ask the logistic network for ${m.sizing.request.bioflux} bioflux each (two minutes) and a filtered inserter each puts it into its chamber; a filtered inserter takes the finished packs out of each chamber into its passive provider chest PK_A (180.5,81.5), PK_B (192.5,83.5), PK_C (188.5,89.5), with a lamp on a wire that lights at ${m.sizing.chest.alarmAt} packs (80% of 12 stacks). No egg ever enters a chest or a robot. At the target it takes ${m.inputPorts.map(p => p.id + ' ' + p.perMinute + '/min').join(', ')} and gives ${m.outputPorts.map(p => p.id + ' ' + p.perMinute + '/min').join(', ')}.`,
      `Native test with 100 real logistic robots (storage bonus 2, speed 8.25 tiles a second) and stand-in chambers: ${n(me.outputsPerMinute['agricultural-science-pack'])} packs a minute from ${n(me.inputsPerMinute.bioflux)} bioflux a minute over 30 minutes, ${n(me.robotsTake.labsPerMinute)} packs a minute carried to the labs with the provider chests flat, the chambers stall and the three lamps light when the chests are full, no requester held more than ${me.requesterMaxOverAllScenarios} bioflux. Partially covered: the egg cell's keep-alive and hatch count are not part of this test. Power by one substation; connect the labelled one.`,
    ],
  };
}
