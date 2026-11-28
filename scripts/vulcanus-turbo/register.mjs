// The catalogue record of the Vulcanus turbo belt blueprint, for scripts/index-designed-blueprints.mjs (one line there calls entry()).
// Registered only with a passing native report for the exact string; the figures shown are that report's measured ones.
export async function entry(read, collection) {
  const dir = 'blueprint-sources/vulcanus-turbo', m = await read(dir + '/manifest.json'), reportFile = dir + '/native-report.json', proof = await read(reportFile).catch(() => null);
  if (!proof || proof.passed !== true || proof.blueprintSha256 !== m.candidateSha256) { console.warn('Not registered (no exact-hash passing native report): vulcanus-turbo'); return null; }
  const n = v => Number(v.toFixed(1)), raw = proof.rate.rawPerMinute, out = proof.rate.outputsPerMinute;
  const barrels = { 'lubricant-barrel': raw.lubricant / 50, 'sulfuric-acid-barrel': raw['sulfuric-acid'] / 50 };
  return {
    file: dir + '/blueprint.txt',
    info: { name: 'Vulcanus turbo belts · turbo belt, underground and splitter · 7 / 1 / 1 a minute, caps in one combinator', blueprintSha256: m.candidateSha256,
      inputs: m.inputPorts.map(p => ({ item: p.item, entity: p.entity, side: p.side, perMinute: n(barrels[p.item] ?? raw[p.item] ?? p.perMinute) })),
      outputs: m.outputPorts.map(o => ({ item: o.item, entity: o.chest, perMinute: n(out[o.item]), cap: o.cap })), footprint: m.footprint },
    category: 'Malls · belts and inserters', purpose: 'Mall production', sourceCollection: collection, inputs: m.inputPorts.map(p => p.item), outputs: m.products,
    proof: { passed: proof.passed, blueprintSha256: proof.blueprintSha256, gameVersion: proof.gameVersion, outputsPerMinute: out, footprint: m.footprint, scenarios: Object.fromEntries(proof.phases.map(ph => [ph.phase, { passed: true, ticks: ph.tick }])) },
    report: reportFile, version: proof.gameVersion,
    setup: [
      `Vulcanus, on demand: turbo transport belts, turbo underground belts and turbo splitters, each held at its cap (${m.products.map(i => m.caps[i]).join(' / ')}) in its own passive provider chest; the caps are edited in one constant combinator. Made at ${m.products.map(i => n(out[i])).join(' / ')} a minute when taken at the target rate (${m.products.map(i => m.target[i]).join(' / ')}). Footprint ${m.footprint.width} x ${m.footprint.height}.`,
      `Inputs: lava by pipe (west edge); tungsten ore, calcite, plastic, copper plate and iron plate on belts and lubricant and sulfuric acid as barrels on belts (north-east edge). Drawn a minute at the target: tungsten ore ${n(raw['tungsten-ore'])}, calcite ${n(raw.calcite)}, plastic ${n(raw['plastic-bar'])}, copper ${n(raw['copper-plate'])}, iron ${n(raw['iron-plate'])}, lava ${Math.round(raw.lava)}, lubricant barrels ${n(barrels['lubricant-barrel'])}, acid barrels ${n(barrels['sulfuric-acid-barrel'])}. Stone and empty barrels leave on two belts that must be taken away.`,
      `Native test on a Vulcanus surface with only the technology closure researched: target rate window, capacity window, fill to the caps, a hold at the caps and a cap edit in the combinator, every pipe and chest checked for foreign contents. Power by substations: connect the labelled one.`,
    ],
  };
}
