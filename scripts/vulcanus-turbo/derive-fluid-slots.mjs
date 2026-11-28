// Writes fluid-slots.json: the pipe-port table this blueprint's machines are checked against. It is derived, not probed, from the native
// probe table of the Vulcanus circuit family (scripts/vulcanus-circuits/fluid-slots.json, Factorio 2.1.25):
//   foundry with ONE fluid ingredient and item products   = the probed foundry|casting-iron table (both input ports are one box), fluid renamed
//   assembling machine 3 with ONE fluid ingredient        = the probed assembling-machine-3|processing-unit table, fluid renamed
//   assembling machine 3 with ONE fluid product (barrels) = the output box on the side opposite the input box, no input box
//   machine without a fluid                               = the probed assembling-machine-3|electronic-circuit table (no boxes)
//   node scripts/vulcanus-turbo/derive-fluid-slots.mjs
// native.mjs reads every machine's fluid boxes and connected pipes in the game and fails when they differ from this table.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const base = JSON.parse(await fs.readFile(path.join(HERE, '../vulcanus-circuits/fluid-slots.json'), 'utf8'));
const rename = (table, fluid) => Object.fromEntries(Object.entries(table).map(([k, boxes]) => [k, boxes.map(b => ({ ...b, fluid }))]));
const slots = {};
for (const k of ['foundry|molten-iron-from-lava', 'foundry|casting-iron']) slots[k] = base.slots[k];
for (const r of ['tungsten-plate', 'casting-iron-gear-wheel']) slots['foundry|' + r] = rename(base.slots['foundry|casting-iron'], 'molten-iron');
for (const r of ['turbo-transport-belt', 'turbo-underground-belt', 'turbo-splitter']) slots['foundry|' + r] = rename(base.slots['foundry|casting-iron'], 'lubricant');
slots['assembling-machine-3|processing-unit'] = base.slots['assembling-machine-3|processing-unit'];
for (const r of ['express-transport-belt', 'express-underground-belt', 'express-splitter']) slots['assembling-machine-3|' + r] = rename(base.slots['assembling-machine-3|processing-unit'], 'lubricant');
// the barrel recipes: one fluid product, so only the output box carries a filter; it sits opposite the input box
const pu = base.slots['assembling-machine-3|processing-unit'];
const flip = ([x, y]) => [-x, -y];
for (const [r, fluid] of [['empty-lubricant-barrel', 'lubricant'], ['empty-sulfuric-acid-barrel', 'sulfuric-acid']]) {
  slots['assembling-machine-3|' + r] = Object.fromEntries(Object.entries(pu).map(([k, boxes]) => [k, [{ fluid, flow: 'output', targets: boxes[0].targets.map(flip), joined: boxes[0].joined }]]));
}
for (const r of ['electronic-circuit', 'advanced-circuit']) slots['assembling-machine-3|' + r] = base.slots['assembling-machine-3|' + r];
for (const r of ['copper-cable', 'iron-gear-wheel', 'transport-belt', 'underground-belt', 'splitter', 'fast-transport-belt', 'fast-underground-belt', 'fast-splitter']) slots['assembling-machine-3|' + r] = base.slots['assembling-machine-3|electronic-circuit'];
const out = {
  schema: 1, gameVersion: base.gameVersion, surface: base.surface, derivedFrom: 'scripts/vulcanus-circuits/fluid-slots.json (native probe, 2.1.25)',
  note: 'Derived by derive-fluid-slots.mjs from the probed casting-iron, processing-unit and electronic-circuit tables (see that file). A foundry recipe with one fluid ingredient uses both input ports as one box; an assembling machine 3 recipe with one fluid ingredient uses its single input port; a barrel-emptying recipe has one fluid product, which leaves by the output port opposite the input port. native.mjs compares every machine against this table in the game.',
  slots, flips: base.flips,
};
await fs.writeFile(path.join(HERE, 'fluid-slots.json'), JSON.stringify(out, null, 2) + '\n');
console.log(Object.keys(slots).length + ' tables written');
