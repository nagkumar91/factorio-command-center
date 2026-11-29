// Writes the pinned prototype snapshot the lab link is designed and tested against: the few fields it uses, from the official --dump-data
// output of the installed game (Factorio 2.1.25, Space Age, vanilla, all five official mods).
//   FACTORIO_RAW=<path to data-raw-dump.json> node scripts/agri-supplies/08-lab-link/pin-prototypes.mjs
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
const SOURCES = ['base/info.json', 'space-age/info.json', 'base/prototypes/recipe.lua', 'base/prototypes/technology.lua', 'base/prototypes/entity/entities.lua', 'space-age/prototypes/item.lua'];
const provenance = {
  method: 'Native --dump-data in a new isolated config/mod directory; no save loaded; trimmed to the fields the lab link uses by pin-prototypes.mjs',
  rawSha256: sha(bytes),
  sourceHashes: Object.fromEntries(await Promise.all(SOURCES.map(async file => [file, sha(await fs.readFile(path.join(gameData, file)))]))),
};
const KEEP = ['name', 'type', 'collision_box', 'selection_box', 'inventory_size', 'logistic_mode', 'logistics_radius', 'construction_radius', 'robot_slots_count', 'energy_usage', 'charging_energy', 'recharge_minimum', 'speed', 'max_energy', 'energy_per_move', 'energy_per_tick', 'max_payload_size', 'min_to_charge', 'max_to_charge', 'speed_multiplier_when_out_of_energy', 'supply_area_distance', 'maximum_wire_distance'];
const find = (name, types) => { for (const t of types) if (dump[t]?.[name]) return dump[t][name]; throw new Error('Not in the dump: ' + name); };
const entity = (name, types) => { const e = find(name, types), out = {}; for (const k of KEEP) if (e[k] !== undefined) out[k] = e[k]; if (e.energy_source) out.energy_source = Object.fromEntries(['type', 'input_flow_limit', 'buffer_capacity'].filter(k => e.energy_source[k] !== undefined).map(k => [k, e.energy_source[k]])); return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b))); };
const out = { schema: 1, gameVersion: versions.base, activeMods: versions, provenance, recipes: {}, entities: {}, items: {}, technologies: {} };
for (const [name, types] of Object.entries({ 'requester-chest': ['logistic-container'], 'passive-provider-chest': ['logistic-container'], roboport: ['roboport'], 'logistic-robot': ['logistic-robot'] })) out.entities[name] = entity(name, types);
for (const name of ['requester-chest', 'passive-provider-chest', 'roboport', 'logistic-robot']) { const r = dump.recipe[name]; out.recipes[name] = { type: 'recipe', name, enabled: r.enabled === false ? false : true, ingredients: r.ingredients, results: r.results }; }
const item = name => Object.values(dump).map(g => g[name]).find(v => v?.stack_size && v.type !== 'recipe' && v.type !== 'technology');
for (const name of ['agricultural-science-pack', 'requester-chest', 'passive-provider-chest', 'roboport', 'logistic-robot']) { const i = item(name); if (!i) throw new Error('No item ' + name); out.items[name] = { name, stack_size: i.stack_size, ...(i.place_result ? { place_result: i.place_result } : {}), ...(i.spoil_ticks ? { spoil_ticks: i.spoil_ticks, spoil_result: i.spoil_result } : {}) }; }
for (const t of Object.values(dump.technology)) out.technologies[t.name] = { name: t.name, prerequisites: t.prerequisites, effects: t.effects, unit: t.unit, research_trigger: t.research_trigger };
await fs.writeFile(path.join(HERE, 'prototypes.json'), json(out));
console.log(JSON.stringify({ written: 'prototypes.json', gameVersion: out.gameVersion, entities: Object.keys(out.entities).length, technologies: Object.keys(out.technologies).length }));
