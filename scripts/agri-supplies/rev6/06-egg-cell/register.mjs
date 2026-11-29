// The catalogue record of the egg cell, revision 6 (scripts/index-designed-blueprints.mjs calls entry() from one line).
// Registered as natively tested only from its own passing native report for the exact string; otherwise listed as untested.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/agri-supplies/rev6/06-egg-cell', m = await read(dir + '/manifest.json').catch(() => null);
  if (!m) return null;
  const reportFile = dir + '/native-report.json', proof = await read(reportFile).catch(() => null), ok = !!(proof && proof.passed === true && proof.blueprintSha256 === m.candidateSha256);
  const ms = ok && proof.measured, n = v => Number(v.toFixed(1));
  const rate = item => ok ? ms.inputsPerMinute[item] : m.inputPorts.filter(p => p.item === item).reduce((a, p) => a + p.perMinute, 0);
  return {
    file: dir + '/blueprint.txt',
    info: { name: 'Egg cell rev 6 · ' + m.targets['agricultural-science-pack'] + ' agricultural science packs a minute · crates only', blueprintSha256: m.candidateSha256,
      inputs: [{ item: 'nutrients', entity: 'requester-chest', side: 'crates', perMinute: n(rate('nutrients')) }, { item: 'bioflux', entity: 'requester-chest', side: 'crates', perMinute: n(rate('bioflux')) }, { item: 'water-barrel', entity: 'steel-chest', side: 'hand', perMinute: n(ok ? ms.inputsPerMinute['water-barrel'] : m.sizing.perMinute.waterBarrels) }],
      outputs: [{ item: 'agricultural-science-pack', entity: 'passive-provider-chest', side: 'crates', perMinute: n(ok ? ms.outputsPerMinute['agricultural-science-pack'] : 60) }], footprint: m.footprint },
    category: 'Supplies · Gleba', purpose: 'Supply production', sourceCollection: collection, inputs: ['nutrients', 'bioflux', 'water-barrel'], outputs: m.products,
    ...(ok ? { proof: { passed: proof.passed, blueprintSha256: proof.blueprintSha256, gameVersion: proof.gameVersion, outputsPerMinute: ms.outputsPerMinute }, report: reportFile } : {}),
    version: m.requiredGameVersion,
    setup: [`Gleba, revision 6 (no belts). The only place pentapod eggs exist: three sealed egg lineages (2 egg chambers and 1 pack chamber each, nine biochambers with four productivity-module-2) in a closed 25 x 25 yard with a stone wall ring and eight laser turrets. Paste with its top-left tile on world tile (170,74). Robots fill 18 requester chests (nutrients 100 per egg-chamber chest, 66 for a pack chamber; bioflux 23) and empty three pack chests PK_A (182,81), PK_B (190,87), PK_C (186,92) (20 packs a minute each, cap 600) and nine spoilage chests; water comes in barrels you stock by hand into three steel chests at (188..190,75). ${ok ? `Native test: ${n(ms.steady.packsPerMinute)} packs a minute over 30 minutes, ${n(ms.steady.nutrientsUsedPerMinute)} nutrients and ${n(ms.steady.biofluxUsedPerMinute)} bioflux a minute used, a 40-minute stalled pack sink with zero wrigglers (overflow chests), forced hatch and burst killed by the lasers, a lost lineage, no egg in any chest or robot in ${ms.eggSweep.sweeps} sweeps; with real robots ${n(ms.robots.packsPerMinute)} packs a minute with two roboports and ${n(ms.robotsOne.packsPerMinute)} with the existing roboport alone.` : 'Static audit only; no native run for this string.'} Start each lineage by hand with a market egg and 45 nutrients in its first egg chamber. Power by one labelled substation at (173,75); the outside substation goes at (173,72).`],
  };
}
