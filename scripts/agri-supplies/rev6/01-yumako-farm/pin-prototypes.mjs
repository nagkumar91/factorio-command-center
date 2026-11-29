// Writes the pinned prototype snapshot the agricultural-loop yumako farm (brief 1) is designed against: the few fields it uses, taken from the official
// --dump-data output of the installed game (Factorio 2.1.25, Space Age, vanilla).
//   FACTORIO_RAW=<path to data-raw-dump.json> node scripts/agri-supplies/rev6/01-yumako-farm/pin-prototypes.mjs
// The dump comes from `factorio --dump-data` run with an isolated config and mod directory (no save loaded). The provenance block holds the
// hashes of the installed game files it came from; native.mjs re-checks them before every native run. Tests never need the dump or the
// game: they read prototypes.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha = data => createHash('sha256').update(data).digest('hex');
const raw = process.env.FACTORIO_RAW;
if (!raw) throw new Error('Set FACTORIO_RAW to the data-raw-dump.json of the installed game');
const bytes = await fs.readFile(raw), dump = JSON.parse(bytes);
const app = process.env.FACTORIO_APP || path.join(os.homedir(), 'Library/Application Support/Steam/steamapps/common/Factorio/factorio.app');
const gameData = path.join(app, 'Contents/data');
const MODS = ['base', 'elevated-rails', 'quality', 'space-age'];
const versions = {};
for (const name of MODS) versions[name] = JSON.parse(await fs.readFile(path.join(gameData, name, 'info.json'), 'utf8')).version;
if (new Set(Object.values(versions)).size !== 1) throw new Error('The official mods must share one version: ' + JSON.stringify(versions));
const SOURCES = ['base/info.json', 'space-age/info.json', 'base/prototypes/recipe.lua', 'space-age/prototypes/recipe.lua', 'base/prototypes/technology.lua', 'space-age/prototypes/technology.lua', 'space-age/prototypes/entity/entities.lua', 'space-age/prototypes/tile/tiles.lua', 'space-age/prototypes/item.lua', 'space-age/prototypes/entity/plants.lua'];
const sourceHashes = {};
for (const file of SOURCES) sourceHashes[file] = await fs.readFile(path.join(gameData, file)).then(sha, () => null);
for (const [file, h] of Object.entries(sourceHashes)) if (!h && ['base/info.json', 'space-age/info.json', 'base/prototypes/recipe.lua', 'space-age/prototypes/recipe.lua'].includes(file)) throw new Error('Missing game file ' + file);
for (const file of Object.keys(sourceHashes)) if (!sourceHashes[file]) delete sourceHashes[file];
const provenance = { method: 'Native --dump-data in a new isolated config/mod/write directory; no save loaded; trimmed to the fields this blueprint uses by pin-prototypes.mjs', rawSha256: sha(bytes), sourceHashes };

const group = (name, types) => { for (const t of types) if (dump[t]?.[name]) return dump[t][name]; throw new Error('Not in the dump: ' + name); };
const KEEP = ['name', 'type', 'collision_box', 'selection_box', 'energy_usage', 'crane_energy_usage', 'input_inventory_size', 'radius', 'rotation_speed', 'extension_speed', 'pickup_position', 'insert_position', 'speed', 'supply_area_distance', 'maximum_wire_distance', 'circuit_wire_max_distance', 'surface_conditions', 'heating_energy', 'growth_ticks', 'tile_restriction', 'crafting_speed', 'crafting_categories', 'inventory_size', 'logistic_mode', 'filter_count', 'extension_speed'];
const ENTITIES = { 'agricultural-tower': ['agricultural-tower'], 'fast-inserter': ['inserter'], inserter: ['inserter'], 'bulk-inserter': ['inserter'], 'requester-chest': ['logistic-container'], 'passive-provider-chest': ['logistic-container'], 'transport-belt': ['transport-belt'], substation: ['electric-pole'], 'display-panel': ['display-panel'], 'yumako-tree': ['plant'], biochamber: ['assembling-machine'] };
function entity(name, types) {
  const e = group(name, types), out = {};
  for (const k of KEEP) if (e[k] !== undefined) out[k] = e[k];
  if (e.energy_source) out.energy_source = Object.fromEntries(['type', 'usage_priority', 'drain', 'emissions_per_minute'].filter(k => e.energy_source[k] !== undefined).map(k => [k, e.energy_source[k]]));
  if (e.minable?.results) out.minable_results = e.minable.results;
  if (e.autoplace?.tile_restriction) out.tile_restriction = e.autoplace.tile_restriction;
  if (e.effect_receiver) out.effect_receiver = e.effect_receiver;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}
const RECIPES = ['yumako-processing', 'nutrients-from-yumako-mash', 'carbon-fiber', 'artificial-yumako-soil', 'landfill', 'agricultural-tower', 'foundation', 'fast-inserter', 'inserter', 'bulk-inserter', 'requester-chest', 'passive-provider-chest', 'transport-belt', 'substation', 'display-panel'];
const out = { schema: 1, gameVersion: versions.base, activeMods: versions, provenance, recipes: {}, entities: {}, items: {}, tiles: {}, technologies: {}, planets: {} };
for (const name of RECIPES) {
  const r = dump.recipe[name];
  if (!r) throw new Error('No recipe ' + name);
  out.recipes[name] = { type: 'recipe', name, categories: r.categories || [r.category || 'crafting'], enabled: r.enabled === false ? false : true, energy_required: r.energy_required ?? 0.5, ingredients: r.ingredients.map(v => ({ type: v.type, name: v.name, amount: v.amount })), results: r.results.map(v => ({ type: v.type, name: v.name, amount: v.amount, ...(v.independent_probability !== undefined ? { independent_probability: v.independent_probability } : {}) })), allow_productivity: r.allow_productivity === true, ...(r.surface_conditions ? { surface_conditions: r.surface_conditions } : {}) };
}
for (const [name, types] of Object.entries(ENTITIES)) out.entities[name] = entity(name, types);
for (const name of ['yumako', 'yumako-seed', 'yumako-mash', 'nutrients', 'carbon-fiber', 'artificial-yumako-soil', 'landfill', 'foundation', 'agricultural-tower', 'fast-inserter', 'inserter', 'bulk-inserter', 'requester-chest', 'passive-provider-chest', 'spoilage', 'transport-belt', 'substation', 'display-panel']) {
  const i = Object.values(dump).map(g => g && typeof g === 'object' ? g[name] : undefined).find(v => v && v.stack_size && v.type !== 'recipe' && v.type !== 'technology' && v.type !== 'tile');
  if (!i) throw new Error('No item ' + name);
  out.items[name] = { name, type: i.type, stack_size: i.stack_size, ...(i.place_result ? { place_result: i.place_result } : {}), ...(i.plant_result ? { plant_result: i.plant_result } : {}), ...(i.spoil_ticks ? { spoil_ticks: i.spoil_ticks, spoil_result: i.spoil_result } : {}), ...(i.place_as_tile ? { place_as_tile: i.place_as_tile } : {}) };
}
for (const name of ['artificial-yumako-soil', 'wetland-yumako', 'foundation', 'landfill', 'natural-yumako-soil', 'overgrowth-yumako-soil']) {
  const t = dump.tile[name];
  out.tiles[name] = { name, is_foundation: t.is_foundation === true, collision_mask: t.collision_mask, ...(t.fluid ? { fluid: t.fluid } : {}) };
}
for (const t of Object.values(dump.technology)) out.technologies[t.name] = { name: t.name, prerequisites: t.prerequisites, effects: t.effects, unit: t.unit, research_trigger: t.research_trigger };
out.planets.gleba = { name: 'gleba', surface_properties: dump.planet.gleba.surface_properties };
await fs.writeFile(path.join(HERE, 'prototypes.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ written: 'prototypes.json', gameVersion: out.gameVersion, rawSha256: provenance.rawSha256, recipes: Object.keys(out.recipes).length, entities: Object.keys(out.entities).length, items: Object.keys(out.items).length, technologies: Object.keys(out.technologies).length }));
