// README of the Vulcanus turbo belt blueprint, written from the manifest, the audit and (only when it is for exactly this string and passed)
// the native report. The input list comes first: it is the answer to "what do I have to supply".
import { sizing } from './design.mjs';
import { tiles } from './package.mjs';

const f1 = v => (Math.round(v * 10) / 10).toLocaleString('en-US');
const f2 = v => (Math.round(v * 100) / 100).toLocaleString('en-US');
const pretty = n => n.replaceAll('-', ' ');

// A character map of the layout: machines carry their key in the middle row, the rest by kind.
function picture(d) {
  const E = d.blueprint.blueprint.entities, keyOf = new Map(d.manifest.machines.map(m => [m.entity, m.key]));
  const grid = new Map(), b = d.footprint.bounds;
  const arrow = e => ({ 0: '^', 4: '>', 8: 'v', 12: '<' }[e.direction || 0]);
  for (const e of E) {
    const ts = tiles(e), x0 = Math.min(...ts.map(t => t.x)), y0 = Math.min(...ts.map(t => t.y)), w = Math.max(...ts.map(t => t.x)) - x0 + 1, h = Math.max(...ts.map(t => t.y)) - y0 + 1;
    for (const t of ts) {
      let c = { foundry: 'F', 'assembling-machine-3': 'A', 'fast-inserter': 'i', 'bulk-inserter': 'b', 'fast-transport-belt': arrow(e), pipe: '=', substation: '#', 'display-panel': '!', 'constant-combinator': 'c', 'arithmetic-combinator': 'n', 'passive-provider-chest': 'P' }[e.name] || '?';
      if (keyOf.has(e.entity_number) && t.y - y0 === (h - 1) / 2) { const key = keyOf.get(e.entity_number).padEnd(w, ' ').slice(0, w); c = key[t.x - x0] === ' ' ? c : key[t.x - x0]; }
      grid.set(t.x + ',' + t.y, c);
    }
  }
  const rows = [];
  let head = '     '; for (let x = b.left; x < b.right; x++) head += (x - b.left) % 10 === 0 ? String(((x - b.left) / 10) % 10) : ' ';
  rows.push(head);
  let head2 = '     '; for (let x = b.left; x < b.right; x++) head2 += (x - b.left) % 10;
  rows.push(head2);
  for (let y = b.top; y < b.bottom; y++) { let r = String(y - b.top).padStart(3) + '  '; for (let x = b.left; x < b.right; x++) r += grid.get(x + ',' + y) || '.'; rows.push(r); }
  return rows.join('\n');
}

export function readme(d, audit, proven, p) {
  const m = d.manifest, z = m.sizing, fp = m.footprint, fig = m.figures, T = m.target;
  const inputs = m.inputPorts, exits = m.exitPorts, outs = m.outputPorts;
  const status = proven
    ? `**Qualified natively** in Factorio ${m.requiredGameVersion} Space Age on a Vulcanus surface, for the exact string in \`blueprint.txt\` (SHA-256 \`${m.candidateSha256}\`): ${proven.checks.length} checks, ${f1(proven.actualTicks / 216000)} game hours, all passed (\`native-report.json\`).`
    : `**Static only, not native-tested.** The ${audit.checksTotal} static checks pass (\`static-audit.json\`); no native report exists for this string.`;
  const measured = proven?.rate?.rawPerMinute;
  const drawn = q => (measured ? { 'tungsten-ore': measured['tungsten-ore'], calcite: measured.calcite, 'plastic-bar': measured['plastic-bar'], 'copper-plate': measured['copper-plate'], 'iron-plate': measured['iron-plate'], lava: measured.lava, 'lubricant-barrel': measured.lubricant / 50, 'sulfuric-acid-barrel': measured['sulfuric-acid'] / 50 }[q.item] : undefined);
  const unit = q => (q.unit === 'barrels' ? 'barrels' : '');
  const inRows = inputs.map(q => `| ${q.id} | \`${q.item}\` | ${q.kind === 'pipe' ? 'pipe' : q.item.endsWith('barrel') ? 'belt of barrels' : 'belt'} | ${f1(q.perMinute)} ${unit(q)}/min | ${drawn(q) !== undefined ? f1(drawn(q)) + ' ' + unit(q) + '/min' : '-'} | (${q.tile.column}, ${q.tile.row}) ${q.side} edge | (${q.externalContact.column}, ${q.externalContact.row}) |`).join('\n');
  const exitRows = exits.map(q => `| ${q.id} | \`${q.item}\` | belt, flows away | ${f1(q.perMinute)}/min | ${measured && proven.rate.wastePerMinute[q.item] !== undefined ? f1(proven.rate.wastePerMinute[q.item]) + '/min' : '-'} | (${q.tile.column}, ${q.tile.row}) ${q.side} edge | (${q.externalContact.column}, ${q.externalContact.row}) |`).join('\n');
  const outRows = outs.map(o => `| ${o.id} | \`${o.item}\` | passive provider chest at (${o.tile.column}, ${o.tile.row}) | **${m.caps[o.item]}** (${m.caps[o.item] / p.items[o.item].stack_size} stack) | ${m.target[o.item]}/min | \`${o.label}\` |`).join('\n');
  const big = sizing(p, { 'turbo-transport-belt': 10, 'turbo-underground-belt': 5, 'turbo-splitter': 5 });
  const need = Object.entries(big.utilisation).map(([n, u]) => [n, Math.ceil(u.crafts / u.perMachine - 1e-9)]).filter(([, k]) => k > 1);
  const bigMachines = Object.values(big.utilisation).reduce((n, u) => n + Math.max(1, Math.ceil(u.crafts / u.perMachine - 1e-9)), 0) + 2; // + the two barrel emptiers
  const here = Object.fromEntries(Object.keys(z.utilisation).map(n => [n, m.machines.filter(x => x.recipe === n).length]));
  const loadRows = Object.entries(z.utilisation).map(([n, u]) => `| \`${n}\` | ${u.machine === 'foundry' ? 'foundry' : 'assembling machine 3'} | ${here[n]} | ${f1(z.crafts[n])} | ${f1(u.perMachine * here[n])} | ${Math.round(z.crafts[n] / (u.perMachine * here[n]) * 100)}% |`).join('\n');
  const recap = proven?.phases.find(x => x.phase === 'recap');
  const nativeBlock = proven ? `
## Measured natively

Protocol (\`scripts/vulcanus-turbo/native.mjs\`, one headless game on a Vulcanus surface from a fresh import of this exact string, only the ${m.technologyClosure.length} technologies in \`manifest.technologyClosure\` researched; every entrance offered more than it can take, power from an outside energy interface, an outside lava pipe):

| Phase | What is done | Result |
| --- | --- | --- |
| target | ${f1(proven.protocol.targetWarmupTicks / 3600)} minutes of warm-up, then ${f1(proven.protocol.targetMeasureTicks / 3600)} minutes in which each product is taken out at exactly its target rate (${m.products.map(n => `${T[n]} ${pretty(n)}`).join(', ')} a minute) | delivered per minute: ${m.products.map(n => `**${f2(proven.rate.outputsPerMinute[n])}** ${pretty(n)}`).join(', ')}; every five-minute slice delivered every product |
| capacity | ${f1(proven.protocol.capacityTicks / 3600)} minutes with every chest emptied every second | most that is made when everything is taken: ${m.products.map(n => `${f2(proven.capacity.outputsPerMinute[n])} ${pretty(n)}`).join(', ')} a minute (the splitter chain has the first call on plates, then the underground chain, then the belt chain) |
| fill | ${f1(proven.protocol.fillTicks / 3600)} minutes with nothing taken out | every chest reached **exactly** its cap (${m.products.map(n => `${m.caps[n]} ${pretty(n)}`).join(', ')}); first full after ${m.products.map(n => `${f1(proven.timeToCapMinutes[n])} min`).join(' / ')} |
| hold | ${f1(proven.protocol.holdTicks / 3600)} minutes, nothing taken out | every chest still exactly at its cap; the three turbo foundries made nothing in the last five minutes |
| recap | chests emptied, the one constant combinator edited to ${proven.protocol.recapCaps.join(' / ')}, ${f1(proven.protocol.recapTicks / 3600)} minutes | every chest reached exactly the new cap (${recap.stock['turbo-transport-belt']} / ${recap.stock['turbo-underground-belt']} / ${recap.stock['turbo-splitter']}) |

What the machines drew over the ${f1(proven.rate.minutes)} target minutes (production statistics; the entrances have to deliver at least this):

| Port | Item | Per minute |
| --- | --- | ---: |
${inputs.map(q => `| ${q.id} | \`${q.item}\` | ${drawn(q) !== undefined ? f1(drawn(q)) + ' ' + unit(q) : '-'} |`).join('\n')}
${exits.map(q => `| ${q.id} (out) | \`${q.item}\` | ${f1(proven.rate.wastePerMinute[q.item])} |`).join('\n')}

Checks that held in the run: every entity imported at its exact position and direction, every recipe read back from the game and equal to the pinned data, every arm's pickup and drop where the audit says, hand sizes, the number of fluid ports of every machine that stand on a pipe (matches the static fluid analysis, which is derived from the native probe table), every ring feeder and every collector on the right circuit network, chest bars, the caps combinator reading its defaults. Every ten seconds: no foreign item in a chest, no foreign fluid in any pipe or machine box. Ring: never more than ${proven.ringPeakTotal} items (bound ${proven.ringBound}), every item within its cap plus one hand per arm that adds it, nothing undeclared on it.

### What the test does not cover

- **Robots.** Taking products out of the chests is done by script. A logistic network that empties a chest faster than the capacity row simply gets less of the last product in the priority order.
- **Piecemeal construction, placed turned or mirrored, an input outage, one input withheld.** Not run. The blueprint has no part that depends on build order, but this is not tested.
- **Other research states.** Only the research needed to build and run it was done; the bulk inserter capacity bonus was the one the bulk inserter technology gives (1).
- **Quality, modules, beacons.** None are used.
` : `
## Native status

**Static only.** No native run is recorded for this string; run \`node scripts/vulcanus-turbo/native.mjs\` to qualify it.
`;
  return `# Vulcanus turbo belts · turbo transport belt, turbo underground belt and turbo splitter · caps in one combinator

${status}

## What you have to supply (inputs)

Everything else is made inside: tungsten plate (from tungsten ore and molten iron), the molten iron (from lava and calcite), gears (cast from molten iron), copper cable, electronic and advanced circuits, processing units, the whole yellow, red and blue belt tier. **Lava is the only liquid on a pipe; lubricant and sulfuric acid come as barrels on belts** and are emptied inside (two barrel-emptying assembling machines 3; the empty barrels leave on a belt).

| Port | Item | Kind | Needed at the target (${m.products.map(n => T[n]).join(' / ')} a minute): the panel figure | Drawn in the native test window | Entrance tile (column, row) | Your pipe or belt ends at |
| --- | --- | --- | ---: | ---: | --- | --- |
${inRows}

Tiles are (column, row) counted from the top-left tile of the footprint; a negative column is outside it. The same tiles in blueprint coordinates (x east, y south, north negative) are in \`ports.json\`. The "drawn" column is what the machines consumed over the 30-minute target window (production statistics); it can be below the panel figure because part of the products taken then came from stock the chests had built up during the warm-up. The panel figure is the arithmetic of the recipes at the target and is what each entrance must be able to deliver.

- **Lava** by pipe at the west edge: the open end of the pipe at (column ${inputs[0].tile.column}, row ${inputs[0].tile.row}); connect to it from the west at (${inputs[0].externalContact.column}, ${inputs[0].externalContact.row}). The lava foundry can take 7,500 a minute; the target needs about ${f1(fig.lava)}.
- **Barrels:** one barrel holds 50 fluid. Lubricant is ${f1(z.raw.lubricant)} a minute at the target (${f1(fig['lubricant-barrel'])} barrels); sulfuric acid is ${f1(z.raw['sulfuric-acid'])} a minute (${f1(fig['sulfuric-acid-barrel'])} barrels, one barrel every five minutes). Put lubricant barrels and sulfuric acid barrels on **their own belts**, never mixed. The lubricant pipe network inside holds about 4,000 when it first fills, so the first minutes take more barrels than the table.
- **Belts** end at the tile beyond the entrance; each entrance has three free tiles beyond it. Use normal-quality items. The entrances stand two tiles apart so each has its panel beside it.
- **Tungsten ore, calcite, plastic, copper plate, iron plate** are plain items; nothing in the chain wants a stone, brick, steel or tungsten plate from you.

| Exit | Item | Kind | Made at the target | Seen in the native test | Exit tile (column, row) | Your belt starts at |
| --- | --- | --- | ---: | ---: | --- | --- |
${exitRows}

The two exits are belts that must be taken away: stone is the by-product of every lava craft (10 stone for 250 molten iron), and the barrels come back empty. If an exit belt stops, the machine behind it stops (stone: the lava foundry, so everything downstream; barrels: that barrel emptier). Nothing is harmed and it carries on when the belt moves again.

## What it makes (outputs)

Three passive provider chests on the north edge, one labelled panel each. Each product **stops at its cap**; the caps live in **one constant combinator** (panel \`${d.d.capsPanel.text}\`).

| Port | Product | Chest | Cap (items) | Target rate | Panel |
| --- | --- | --- | ---: | ---: | --- |
${outRows}

- **Edit the caps** in the constant combinator at (${d.d.capsComb.tile.x - fp.bounds.left}, ${d.d.capsComb.tile.y - fp.bounds.top}) (column, row): one signal per product, the number is the cap. The native test edits it mid-run and every chest settles exactly on the new number. Each chest is also limited to ${m.chestSlots} slots (${m.chestSlots * 100} belts, ${m.chestSlots * 50} undergrounds or splitters) as a ceiling: a cap above that is clipped by the chest, not by the combinator.
- **How a cap works.** The three chests are wired (red) to one arithmetic combinator that multiplies every signal by -1. Its output and the constant combinator share one green wire, so the net carries cap minus stock for each product. The collector arm of each chest is enabled only while its own product reads more than 0 there. A full chest therefore stops its collector; the product waits on the ring (at most 3 of it), its foundry fills and stops, and the whole chain behind it stops: the express maker, the fast maker, the ring caps, the entrance arms. No decider is needed. The stock is read from the chest itself, so taking items out starts production again within seconds.
- Passive provider chests give their items to a logistic network; without one they are plain chests you take from by hand.

## Rates: what this is sized for and why not 10 / 5 / 5

Target: **${m.products.map(n => `${T[n]} ${pretty(n)}`).join(', ')} a minute.** The request's default was 10 / 5 / 5. At that rate the chain would need **${f1(big.raw['tungsten-ore'])} tungsten ore a minute and ${need.map(([n, k]) => `${k} \`${n}\` machines`).join(', ')}**, about ${bigMachines} machines instead of ${fp.machines.foundry + fp.machines['assembling-machine-3']}, because:

- every turbo item costs tungsten plate (5, 20 and 15), and a foundry makes ${f1(p.entities.foundry.crafting_speed * 60 / p.recipes['tungsten-plate'].energy_required * 1.5)} plates a minute with its built-in 50% productivity;
- every turbo splitter needs 14 advanced circuits (10 for the express splitter and 2 for each of its 2 processing units) and an assembling machine 3 makes 12.5 a minute, so each 1 splitter a minute takes 1.1 advanced circuit machines;
- copper cable for 83 electronic circuits and 14 advanced circuits a minute is one assembling machine 3 at ${Math.round(z.crafts['copper-cable'] / (z.utilisation['copper-cable'].perMachine) * 100)}%: the splitter rate is capped near 1 a minute by that one machine.

The design is the smallest that makes these rates with one machine per recipe (two advanced circuit machines, two tungsten plate foundries). It can make **more than the target for a while** (the chests and every machine buffer fill first), and at capacity it prefers splitters, then undergrounds, then belts.

| Recipe | Machine | Machines | Crafts a minute at the target | Most they can do | Load |
| --- | --- | ---: | ---: | ---: | ---: |
${loadRows}

Foundry recipes that allow productivity (tungsten plate, molten iron, gear casting) make 50% more than the recipe says; the figures above and the panel figures include it.

## Size and machines

**${fp.width} × ${fp.height} = ${fp.area} tiles** (selection envelope of every entity; the outside supply, pipes and belts are not counted), **${fp.entities} entities**: ${Object.entries(fp.counts).map(([n, k]) => `${k} ${pretty(n)}`).join(', ')}.

- **${fp.machines.foundry} foundries:** 1 lava foundry (molten iron), 1 gear foundry, 2 tungsten plate foundries, 3 turbo foundries (belt, underground, splitter).
- **${fp.machines['assembling-machine-3']} assembling machines 3:** fast and express makers for each of the three chains (6), belt, underground, splitter, cable, electronic circuit, 2 advanced circuit, processing unit, 2 barrel emptiers. The turbo recipes are foundry-only (category \`metallurgy\`); everything else could be an assembling machine 2 at a lower speed, assembling machines 3 are used for the rates.
- One arm per ingredient flow: every machine has one ring input arm (filtered to its ingredients) and one ring output arm; the three one-to-one hand-offs (fast to express to turbo, three times) and the cable into the circuit machine are direct arms. ${m.arms.length} arms: ${fp.counts['fast-inserter']} fast, ${fp.counts['bulk-inserter']} bulk (hand size pinned to 1 and 2).
- No modules, beacons, quality or robots inside. Fixed recipes everywhere.

\`\`\`text
${picture(d)}
\`\`\`

Rows and columns count from the top-left tile of the footprint. Machine keys: **F** fast maker, **E** express maker, **T** turbo foundry (sp splitter, ug underground, bl belt); **L** lava foundry, **G** gear foundry, **W1 W2** tungsten plate foundries; **UbL** lubricant and **UbA** sulfuric acid barrel emptier, **PU** processing unit, **S U B** splitter, underground belt and transport belt makers, **AC1 AC2** advanced circuit, **EC** electronic circuit, **CAB** copper cable. \`i\` fast arm, \`b\` bulk arm, \`=\` pipe, \`#\` substation, \`!\` panel, \`P\` chest, \`c\` constant combinator, \`n\` arithmetic combinator, \`^ > v <\` belt (the ring is the two rows in the middle).

## How it works

- **One ring.** ${m.ring.belts.length} fast belt tiles form one closed clockwise loop two rows tall (row 0 east, row 1 west). Every machine reaches it with an arm: the north band (the three chains) from row 0, the south band (lava, gears, tungsten plate, circuits) from row 1. Nothing is split, side-loaded or sent underground.
- **Caps on the ring.** One belt reads the whole ring. Every arm that adds an item to the ring works only while the ring holds fewer than that item's cap (\`manifest.ringCaps\`: ${Object.entries(m.ringCaps).map(([k, v]) => `${k} ${v}`).join(', ')}). Raw items come in through seven entrance arms the same way, so a stopped chain stops its own supply.
- **Chains.** Fast maker, express maker and turbo foundry stand side by side and hand over directly (one arm in each gap); the express maker and the turbo foundry stand under the lubricant pipe row. The chain order west to east (splitter, underground, belt) is a priority: items arrive on the ring from the west, so the first chain takes first.
- **Lava.** Lava comes in at the west edge into the lava foundry (500 lava and 1 calcite give 250 molten iron and 10 stone; 50% more with the foundry's productivity). Molten iron runs along the south pipe row to the gear foundry and the two tungsten plate foundries (4 tungsten ore and 10 molten iron give 1 plate). Stone leaves straight from the lava foundry to its own belt.
- **Barrels.** Barrels ride the ring to their emptier (an assembling machine 3 running \`empty-lubricant-barrel\` or \`empty-sulfuric-acid-barrel\`: 1 barrel gives 50 fluid and the empty barrel back), the fluid goes into the lubricant network (north pipe row, every express maker and every turbo foundry) or straight into the processing unit machine (acid), and the empty barrel rides the ring to the barrel exit.
- **Fluid rules.** Four separate pipe networks (lava, molten iron, lubricant, sulfuric acid), one fluid each. A recipe with one fluid ingredient uses both foundry input ports as one box, so the turbo foundries and the tungsten and gear foundries put pipe on both, and a port the recipe does not use faces nothing. No machine has two same-kind ports on two fluids.
- **Power.** Connect an outside pole to the entry substation at the north-west corner (panel \`${m.power.label}\`); ${m.power.substations.length} substations in one copper chain power everything and relay the ring's circuit net.
${nativeBlock}
## Static audit

${audit.checksTotal} checks, ${audit.passed ? 'all pass' : 'FAILING'} (\`static-audit.json\`), recomputed from the decoded string: recipes against the pinned dump, every arm's pickup and drop, every ingredient delivered, every ring item produced and consumed, the ring a closed loop, every cap condition against the manifest, circuit nets, the caps wiring, the four fluid networks and the unused ports, power, labels, machine load at the target, footprint.

## Technology

Turbo transport belt (\`turbo-transport-belt\`, which needs tungsten steel and lubricant research), fluid handling (barrel emptying), bulk inserter, foundry, assembling machine 3, substation, logistic chests. The complete list in research order (${m.technologyClosure.length}) is \`technologyClosure\` in the manifest; the native test researches exactly that.

## Provenance

The ring, its caps and the one-reader idea come from the express belt mall and the foundry mall in this repository; the lava, molten iron and tungsten plate part follows the Vulcanus circuit family's lava foundry rules. The chain layout, the barrel emptiers, the stone belt, the caps combinator (a negating combinator beside one constant combinator) and the priority order are new. The fluid-port table is derived from the circuit family's native probe (\`derive-fluid-slots.mjs\`) and checked in the game by every native run. No comparison with other designs is claimed.

## Reproduce

From the \`factorio-command-center\` folder:

\`\`\`sh
node scripts/vulcanus-turbo/generate.mjs     # rewrites this folder; byte-identical on a re-run
node scripts/vulcanus-turbo/native.mjs       # the native protocol (about a minute of real time); writes native-report.json when it passes
node --test tests/vulcanus-turbo.test.mjs
\`\`\`

The generator and the tests need only the pinned \`prototypes.json\` and \`fluid-slots.json\` (from the installed 2.1.25 game by \`pin-prototypes.mjs\` and \`derive-fluid-slots.mjs\`). The native run needs the Steam install of Factorio 2.1.25 with Space Age and runs it headless in a private profile under \`.cache/vulcanus-turbo/\`; it never opens the player's saves. After a full run, run the generator again so this page states the new result.
`;
}
