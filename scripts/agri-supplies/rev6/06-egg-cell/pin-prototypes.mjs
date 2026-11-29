// Writes the pinned prototype snapshot the egg cell is designed and tested against: the few fields it uses, taken from the official
// --dump-data output of the installed game (Factorio 2.1.25, Space Age, vanilla, all five official mods).
//   FACTORIO_RAW=<path to data-raw-dump.json> node scripts/agri-supplies/06-egg-cell/pin-prototypes.mjs
// Tests never need the dump or the game: they read prototypes.json. native.mjs re-checks the hashes of the installed game files first.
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
const SOURCES = ['base/info.json', 'space-age/info.json', 'base/prototypes/recipe.lua', 'space-age/prototypes/recipe.lua', 'base/prototypes/technology.lua', 'space-age/prototypes/technology.lua', 'base/prototypes/entity/entities.lua', 'space-age/prototypes/entity/entities.lua', 'space-age/prototypes/item.lua', 'space-age/prototypes/entity/biochamber.lua', 'space-age/prototypes/entity/enemies.lua'];
const present = [];
for (const f of SOURCES) { try { await fs.access(path.join(gameData, f)); present.push(f); } catch {} }
const provenance = {
  method: 'Native --dump-data in a new isolated config/mod/write directory; no save loaded; trimmed to the fields this blueprint uses by pin-prototypes.mjs',
  rawSha256: sha(bytes),
  sourceHashes: Object.fromEntries(await Promise.all(present.map(async file => [file, sha(await fs.readFile(path.join(gameData, file)))]))),
};
const ENTITIES = {
  biochamber: ['assembling-machine'], 'assembling-machine-3': ['assembling-machine'], 'fast-inserter': ['inserter'], 'requester-chest': ['logistic-container'], 'passive-provider-chest': ['logistic-container'], roboport: ['roboport'], 'logistic-robot': ['logistic-robot'],
  substation: ['electric-pole'], 'medium-electric-pole': ['electric-pole'], 'display-panel': ['display-panel'], 'laser-turret': ['electric-turret'], 'stone-wall': ['wall'], 'steel-chest': ['container'], 'storage-tank': ['storage-tank'], boiler: ['boiler'], 'steam-engine': ['generator'],
  pipe: ['pipe'], 'pipe-to-ground': ['pipe-to-ground'], 'constant-combinator': ['constant-combinator'], 'decider-combinator': ['decider-combinator'], 'arithmetic-combinator': ['arithmetic-combinator'], 'programmable-speaker': ['programmable-speaker'],
};
const KEEP = ['name', 'type', 'collision_box', 'selection_box', 'crafting_speed', 'crafting_categories', 'energy_usage', 'energy_consumption', 'effect_receiver', 'pickup_position', 'insert_position', 'rotation_speed', 'extension_speed', 'filter_count', 'supply_area_distance', 'maximum_wire_distance', 'circuit_wire_max_distance', 'speed', 'max_distance', 'inventory_size', 'module_slots', 'allowed_effects', 'fluid_usage_per_tick', 'effectivity', 'maximum_temperature', 'target_temperature', 'mode', 'max_health', 'logistic_mode', 'logistic_radius', 'construction_radius', 'charging_station_count', 'energy_source_unused', 'resistances', 'two_direction_only', 'rotatable', 'structure_animation_speed_coefficient', 'fluid_boxes_off_when_no_fluid_recipe', 'default_stack_control_input_signal'];
const PIPE_KEYS = ['volume', 'production_type', 'filter', 'base_area', 'base_level', 'height', 'pipe_connections'];
const slim = o => Array.isArray(o) ? o.map(slim) : (o && typeof o === 'object') ? Object.fromEntries(Object.entries(o).filter(([k]) => !/picture|animation|sprite|sound|graphics|filename|visualization|frozen|shadow/.test(k)).map(([k, v]) => [k, slim(v)])) : o;
const box = b => b && b.map(q => q.slice());
const group = (name, types) => { for (const t of types) if (dump[t]?.[name]) return dump[t][name]; throw new Error('Not in the dump: ' + name); };
function entity(name, types) {
  const e = group(name, types), out = {};
  for (const k of KEEP) if (e[k] !== undefined) out[k] = e[k];
  const fb = b => Object.fromEntries(PIPE_KEYS.filter(k => b[k] !== undefined).map(k => [k, slim(b[k])]));
  if (e.fluid_boxes) out.fluid_boxes = e.fluid_boxes.map(fb);
  if (e.fluid_box) out.fluid_box = fb(e.fluid_box);
  if (e.output_fluid_box) out.output_fluid_box = fb(e.output_fluid_box);
  if (e.energy_source) out.energy_source = Object.fromEntries(['type', 'usage_priority', 'drain', 'fuel_categories', 'burner_usage', 'effectivity', 'fuel_inventory_size', 'buffer_capacity', 'input_flow_limit'].filter(k => e.energy_source[k] !== undefined).map(k => [k, e.energy_source[k]]));
  if (e.attack_parameters) out.attack_parameters = Object.fromEntries(['type', 'cooldown', 'range', 'damage_modifier', 'ammo_category', 'ammo_type'].filter(k => e.attack_parameters[k] !== undefined).map(k => [k, slim(e.attack_parameters[k])]));
  out.collision_box = box(out.collision_box); out.selection_box = box(out.selection_box);
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}
const recipe = name => {
  const r = dump.recipe[name];
  if (!r) throw new Error('No recipe ' + name);
  return { type: 'recipe', name, categories: r.categories || [r.category || 'crafting'], enabled: r.enabled === false ? false : true, ...(r.energy_required !== undefined ? { energy_required: r.energy_required } : {}), ingredients: r.ingredients, results: r.results, ...(r.allow_productivity ? { allow_productivity: true } : {}), ...(r.surface_conditions ? { surface_conditions: r.surface_conditions } : {}) };
};
const out = { schema: 1, gameVersion: versions.base, activeMods: versions, provenance, recipes: {}, entities: {}, items: {}, fluids: {}, units: {}, modules: {}, technologies: {} };
const recipeNames = ['pentapod-egg', 'agricultural-science-pack', 'empty-water-barrel', 'water-barrel', 'productivity-module-2', ...Object.keys(ENTITIES).filter(n => !['display-panel'].includes(n) || true)];
for (const name of recipeNames) out.recipes[name] = recipe(name);
for (const [name, types] of Object.entries(ENTITIES)) out.entities[name] = entity(name, types);
const itemNames = ['nutrients', 'pentapod-egg', 'bioflux', 'agricultural-science-pack', 'water-barrel', 'barrel', 'productivity-module-2', 'steel-plate', ...Object.keys(ENTITIES)];
for (const name of [...new Set(itemNames)].sort()) {
  const i = Object.values(dump).map(g => g[name]).find(v => v?.stack_size && v.type !== 'recipe' && v.type !== 'technology' && v.type !== 'unit');
  if (!i) throw new Error('No item ' + name);
  out.items[name] = { name, stack_size: i.stack_size, ...(i.place_result ? { place_result: i.place_result } : {}), ...(i.fuel_value ? { fuel_value: i.fuel_value, fuel_categories: i.fuel_categories } : {}), ...(i.spoil_ticks ? { spoil_ticks: i.spoil_ticks, spoil_result: i.spoil_result } : {}), ...(i.effect ? { effect: i.effect } : {}), ...(i.category ? { category: i.category } : {}) };
}
out.modules['productivity-module-2'] = slim({ effect: dump.module['productivity-module-2'].effect, category: dump.module['productivity-module-2'].category, tier: dump.module['productivity-module-2'].tier });
out.fluids.water = { name: 'water', default_temperature: dump.fluid.water.default_temperature };
const w = dump.unit['big-wriggler-pentapod-premature'];
out.units['big-wriggler-pentapod-premature'] = { name: w.name, max_health: w.max_health, movement_speed: w.movement_speed, resistances: w.resistances, healing_per_tick: w.healing_per_tick, collision_box: w.collision_box, absorptions_to_join_attack: w.absorptions_to_join_attack, ai_settings: w.ai_settings, attack_cooldown: w.attack_parameters.cooldown, attack_range: w.attack_parameters.range, attack_amounts: w.attack_parameters.ammo_type.action.action_delivery.target_effects.map(e => e.damage) };
const egg = dump.item['pentapod-egg'];
out.items['pentapod-egg'].spoil_trigger = slim(egg.spoil_to_trigger_result);
for (const t of Object.values(dump.technology)) out.technologies[t.name] = { name: t.name, prerequisites: t.prerequisites, effects: t.effects, unit: t.unit, research_trigger: t.research_trigger };
await fs.writeFile(path.join(HERE, 'prototypes.json'), json(out));
console.log(JSON.stringify({ written: 'prototypes.json', gameVersion: out.gameVersion, recipes: Object.keys(out.recipes).length, entities: Object.keys(out.entities).length, items: Object.keys(out.items).length, technologies: Object.keys(out.technologies).length, sources: present.length }));
