// The native protocol of the egg cell, in one place (hashed into every report).
export const PROTOCOL = Object.freeze({
  seed: 21026, externalPowerWatts: 60000000, barrelsPerChest: 480, botTripTicks: 600, roboportPowerWatts: 10000000,
  surface: 'gleba (game.planets.gleba.create_surface, ground set to midland-turquoise-bark, all natural entities removed)',
  research: 'exactly manifest.technologyClosure plus laser weapons damage 1-6, laser shooting speed 1-7, logistic robotics, worker robot speed 1-4 and worker robot storage 1-2 with their prerequisites (the owner has them); inserter capacity bonus zero',
  feed: 'requester chests: the robots are modelled (unlimited, one trip of 600 ticks = 10 s; trips 9 to 13 s at the plan); a chest below its request is served by one trip bringing what was missing when it was ordered; the requesters start full (preload); barrels: 480 in each of the three steel chests at the start, topped up to 480 each minute and the three return chests emptied each minute (the player keeps them stocked and empties the empties; what was added is counted)',
  draw: 'pack chests: everything in them taken once a second (all), or nothing (none = the pack sink stalled); the six spoilage chests are emptied once a second in mode all; the three overflow chests are never touched',
  eggs: 'a scenario inserts market eggs (one per lineage) with 45 nutrients each into the first egg chamber of the lineage, nothing else',
  enemy: 'surface not peaceful; the wrigglers a spoiled egg creates are the game\'s own',
});
// The laser research the owner has, with every prerequisite (closure), in research order.
export function researchOf(p, manifest) {
  const wanted = [1, 2, 3, 4, 5, 6].map(n => 'laser-weapons-damage-' + n).concat([1, 2, 3, 4, 5, 6, 7].map(n => 'laser-shooting-speed-' + n), ['logistic-robotics'], [1, 2, 3, 4].map(n => 'worker-robots-speed-' + n), [1, 2].map(n => 'worker-robots-storage-' + n));
  const have = new Set(manifest.technologyClosure), extra = [], seen = new Set();
  const visit = n => { if (seen.has(n) || have.has(n)) return; if (!p.technologies[n]) throw new Error('Unknown technology ' + n); seen.add(n); for (const q of p.technologies[n].prerequisites || []) visit(q); extra.push(n); };
  for (const n of wanted) visit(n);
  return { extra };
}
