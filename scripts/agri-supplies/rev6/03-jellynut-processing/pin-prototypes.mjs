// Writes the pinned prototype snapshot the jellynut processing blueprint is designed and tested against: the few fields it uses, taken from
// the official --dump-data output of the installed game (Factorio 2.1.25, Space Age, vanilla, all five official mods).
//   FACTORIO_RAW=<path to data-raw-dump.json> node scripts/agri-supplies/rev6/03-jellynut-processing/pin-prototypes.mjs
// The dump comes from `factorio --dump-data` run with an isolated config and mod directory (no save loaded). The provenance block holds
// the hashes of the installed game files it came from; native.mjs re-checks them before every native run.
// Tests never need the dump or the game: they read prototypes.json.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { HERE, sha, json } from './lib.mjs';

const raw = process.env.FACTORIO_RAW;
if (!raw) throw new Error('Set FACTORIO_RAW to the data-raw-dump.json of the installed game');
const bytes = await fs.readFile(raw), dump = JSON.parse(bytes);
const app = process.env.FACTORIO_APP || path.join(os.homedir(), 'Library/Application Support/Steam/steamapps/common/Factorio/factorio.app');
const gameData = path.join(app, 'Contents/data');
const MODS = ['base', 'elevated-rails', 'quality', 'recycler', 'space-age'];
const versions = {};
for (const name of MODS) versions[name] = JSON.parse(await fs.readFile(path.join(gameData, name, 'info.json'), 'utf8')).version;
if (new Set(Object.values(versions)).size !== 1) throw new Error('The five official mods must share one version: ' + JSON.stringify(versions));
const SOURCES = ['base/info.json', 'space-age/info.json', 'base/prototypes/recipe.lua', 'space-age/prototypes/recipe.lua', 'base/prototypes/technology.lua', 'space-age/prototypes/technology.lua', 'base/prototypes/entity/entities.lua', 'space-age/prototypes/entity/entities.lua', 'space-age/prototypes/item.lua', 'space-age/prototypes/entity/biochamber.lua', 'space-age/prototypes/entity/plants.lua', 'space-age/prototypes/tile/tiles.lua'];
const present = [];
for (const f of SOURCES) { try { await fs.access(path.join(gameData, f)); present.push(f); } catch {} }
const provenance = {
  method: 'Native --dump-data in a new isolated config/mod/write directory; no save loaded; trimmed to the fields this blueprint uses by pin-prototypes.mjs',
  rawSha256: sha(bytes),
  sourceHashes: Object.fromEntries(await Promise.all(present.map(async file => [file, sha(await fs.readFile(path.join(gameData, file)))]))),
};
const ENTITIES = { biochamber: ['assembling-machine'], 'fast-inserter': ['inserter'], 'bulk-inserter': ['inserter'], 'fast-transport-belt': ['transport-belt'], substation: ['electric-pole'], 'display-panel': ['display-panel'],
  'agricultural-tower': ['agricultural-tower'], 'passive-provider-chest': ['logistic-container'], 'requester-chest': ['logistic-container'], jellystem: ['plant'], 'logistic-robot': ['logistic-robot'], roboport: ['roboport'] };
const KEEP = ['name', 'type', 'collision_box', 'selection_box', 'crafting_speed', 'crafting_categories', 'energy_usage', 'crane_energy_usage', 'heating_energy', 'effect_receiver', 'pickup_position', 'insert_position', 'rotation_speed', 'extension_speed', 'filter_count', 'supply_area_distance', 'maximum_wire_distance', 'speed', 'surface_conditions', 'module_slots', 'allowed_effects', 'radius', 'input_inventory_size', 'inventory_size', 'logistic_mode', 'growth_ticks', 'trash_inventory_size', 'circuit_wire_max_distance'];
const group = (name, types) => { for (const t of types) if (dump[t]?.[name]) return dump[t][name]; throw new Error('Not in the dump: ' + name); };
function entity(name, types) {
  const e = group(name, types), out = {};
  for (const k of KEEP) if (e[k] !== undefined) out[k] = e[k];
  if (e.energy_source) out.energy_source = Object.fromEntries(['type', 'usage_priority', 'drain', 'fuel_categories', 'burner_usage', 'effectivity', 'fuel_inventory_size'].filter(k => e.energy_source[k] !== undefined).map(k => [k, e.energy_source[k]]));
  if (e.minable?.results) out.minable_results = e.minable.results;
  if (e.autoplace?.tile_restriction) out.tile_restriction = e.autoplace.tile_restriction;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}
const recipe = name => {
  const r = dump.recipe[name];
  if (!r) throw new Error('No recipe ' + name);
  return { type: 'recipe', name, categories: r.categories || [r.category || 'crafting'], enabled: r.enabled === false ? false : true, ...(r.energy_required !== undefined ? { energy_required: r.energy_required } : {}), ingredients: r.ingredients, results: r.results, ...(r.allow_productivity ? { allow_productivity: true } : {}), ...(r.surface_conditions ? { surface_conditions: r.surface_conditions } : {}) };
};
const out = { schema: 1, gameVersion: versions.base, activeMods: versions, provenance, recipes: {}, entities: {}, items: {}, modules: {}, tiles: {}, technologies: {}, planets: {} };
const RECIPES = ['jellynut-processing', 'nutrients-from-yumako-mash', 'productivity-module-2', 'productivity-module', ...Object.keys(ENTITIES).filter(n => !['jellystem', 'logistic-robot'].includes(n))];
for (const name of RECIPES) out.recipes[name] = recipe(name);
for (const [name, types] of Object.entries(ENTITIES)) out.entities[name] = entity(name, types);
const itemNames = ['jellynut', 'jelly', 'jellynut-seed', 'nutrients', 'spoilage', 'productivity-module-2', ...Object.keys(ENTITIES).filter(n => n !== 'jellystem')];
for (const name of itemNames.sort()) {
  const i = Object.values(dump).map(g => g && typeof g === 'object' ? g[name] : undefined).find(v => v?.stack_size && v.type !== 'recipe' && v.type !== 'technology' && v.type !== 'tile');
  if (!i) throw new Error('No item ' + name);
  out.items[name] = { name, type: i.type, stack_size: i.stack_size, ...(i.place_result ? { place_result: i.place_result } : {}), ...(i.plant_result ? { plant_result: i.plant_result } : {}), ...(i.fuel_value ? { fuel_value: i.fuel_value, fuel_categories: i.fuel_categories } : {}), ...(i.spoil_ticks ? { spoil_ticks: i.spoil_ticks, spoil_result: i.spoil_result } : {}) };
}
out.modules['productivity-module-2'] = { name: 'productivity-module-2', category: dump.module['productivity-module-2'].category, effect: dump.module['productivity-module-2'].effect };
for (const name of ['natural-jellynut-soil', 'artificial-jellynut-soil']) {
  const t = dump.tile[name];
  out.tiles[name] = { name, is_foundation: t.is_foundation === true, collision_mask: t.collision_mask };
}
for (const t of Object.values(dump.technology)) out.technologies[t.name] = { name: t.name, prerequisites: t.prerequisites, effects: t.effects, unit: t.unit, research_trigger: t.research_trigger };
out.planets.gleba = { name: 'gleba', surface_properties: dump.planet.gleba.surface_properties };
await fs.writeFile(path.join(HERE, 'prototypes.json'), json(out));
console.log(JSON.stringify({ written: 'prototypes.json', gameVersion: out.gameVersion, recipes: Object.keys(out.recipes).length, entities: Object.keys(out.entities).length, items: Object.keys(out.items).length, technologies: Object.keys(out.technologies).length, sources: present.length }));
