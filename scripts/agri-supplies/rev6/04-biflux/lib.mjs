// Shared helpers of the Agri supplies "biflux" blueprint (bioflux chambers): layout builder, pinned data, static checks. What is not specific to
// this blueprint (codec, boxes, envelope, technology closure) comes unchanged from the blue-tier mall's helpers, never copied.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
export { sha, readJson, json, encode, encodeKeeping, decode, vector, distance, allWires, rotate, box, intersects, contact, inside, envelope, technologyClosure, filters } from '../../../requested-malls/blue-tier-mall/lib.mjs';
import { readJson, sha } from '../../../requested-malls/blue-tier-mall/lib.mjs';
import { box as boxOf, intersects as intersectsOf, contact as contactOf, inside as insideOf } from '../../../requested-malls/blue-tier-mall/lib.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../../..');
export const ID = '04-biflux';
export const REV = 6;
export const published = () => path.join(process.env.AGRI_BIFLUX6_PUBLISHED ? path.resolve(process.env.AGRI_BIFLUX6_PUBLISHED) : path.join(PROJECT, 'blueprint-sources/agri-supplies/rev6'), ID);
export const prototypes = () => readJson(path.join(HERE, 'prototypes.json'));
export const prototypeSha256 = async () => sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
// The 64-bit version number a blueprint of this game version carries (major, minor, patch, build).
export const blueprintVersion = gameVersion => { const [a, b, c] = gameVersion.split('.').map(BigInt); return Number((a << 48n) + (b << 32n) + (c << 16n)); };

export const N = 0, E = 4, S = 8, W = 12;
export const VEC = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };
export const opposite = d => (d + 8) % 16;
// Whole-tile size of every entity this blueprint uses (the rest are one tile).
export const SIZE = { biochamber: 3, substation: 2 };
export const sizeOf = name => SIZE[name] || 1;
export const MACHINES = ['biochamber'];
// World tile (x east, y south) of blueprint tile (0, 0): the blueprint is laid out in the real cleared area x165-195, y50-72.
export const ORIGIN = { x: 172, y: 53 };
export const MODULE = 'productivity-module-2';
// Module request of a biochamber: four of MODULE (inventory 4 = the machine's module slots).
export const moduleRequest = () => [{ id: { name: MODULE, quality: 'normal' }, items: { in_inventory: [0, 1, 2, 3].map(stack => ({ inventory: 4, stack, count: 1 })) } }];

// Collision-checked entities on a tile grid. Coordinates are tiles (x east, y south); add() takes the top-left tile.
export class Layout {
  constructor() { this.entities = []; this.grid = new Map(); }
  add(name, x, y, extra = {}) {
    const s = sizeOf(name), e = { entity_number: this.entities.length + 1, name, position: { x: x + s / 2, y: y + s / 2 }, ...extra };
    if (!e.direction) delete e.direction;
    Object.defineProperty(e, 'tile', { value: { x, y, s }, enumerable: false });
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) {
      const k = (x + u) + ',' + (y + v);
      if (this.grid.has(k)) throw new Error(`${name} at ${x},${y} collides with ${this.grid.get(k).name} #${this.grid.get(k).entity_number} at ${k}`);
      this.grid.set(k, e);
    }
    this.entities.push(e);
    return e;
  }
  belt(x, y, d) { return this.add('fast-transport-belt', x, y, { direction: d }); }
  // An inserter's direction is the side it picks up from; it drops on the opposite side.
  fast(x, y, pickupSide, extra = {}) { return this.add('fast-inserter', x, y, { direction: pickupSide, ...extra }); }
  bulk(x, y, pickupSide, extra = {}) { return this.add('bulk-inserter', x, y, { direction: pickupSide, ...extra }); }
  panel(x, y, text, name) { return this.add('display-panel', x, y, { text, always_show: true, icon: { type: 'item', name } }); }
  bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const e of this.entities) { x0 = Math.min(x0, e.tile.x); y0 = Math.min(y0, e.tile.y); x1 = Math.max(x1, e.tile.x + e.tile.s - 1); y1 = Math.max(y1, e.tile.y + e.tile.s - 1); }
    return { x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  }
}

export function glyph(e) {
  const d = e.direction || 0;
  switch (e.name) {
    case 'biochamber': return 'B';
    case 'substation': return '#';
    case 'requester-chest': return 'R';
    case 'passive-provider-chest': return 'P';
    case 'fast-inserter': return e.filters?.[0]?.name === 'spoilage' ? 'x' : e.filters?.[0]?.name === 'bioflux' ? 'o' : 'i';
    case 'bulk-inserter': return e.filters?.[0]?.name === 'bioflux' ? 'O' : 'b';
    case 'display-panel': return 'D';
    default: return '?';
  }
}
export function ascii(entities) {
  const grid = new Map();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of entities) {
    const s = sizeOf(e.name), tx = Math.round(e.position.x - s / 2), ty = Math.round(e.position.y - s / 2);
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) grid.set(`${tx + u},${ty + v}`, glyph(e));
    x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx + s - 1); y1 = Math.max(y1, ty + s - 1);
  }
  const rows = [];
  for (let y = y0; y <= y1; y++) { let r = ''; for (let x = x0; x <= x1; x++) r += grid.get(`${x},${y}`) || '.'; rows.push(r); }
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Static checks shared by the audit and the tests.
export function collisions(entities, p) {
  const out = [];
  for (let i = 0; i < entities.length; i++) for (let j = i + 1; j < entities.length; j++) if (intersectsOf(boxOf(entities[i], p), boxOf(entities[j], p))) out.push([entities[i].entity_number, entities[j].entity_number]);
  return out;
}
// The tile an inserter takes from and drops on.
export function insertTiles(e, p) {
  const pick = contactOf(e, p, 'pickup'), drop = contactOf(e, p, 'drop');
  return { pickup: { x: Math.floor(pick.x), y: Math.floor(pick.y) }, drop: { x: Math.floor(drop.x), y: Math.floor(drop.y) } };
}
export function entityAt(entities, p, tile) {
  const point = { x: tile.x + 0.5, y: tile.y + 0.5 };
  return entities.find(e => insideOf(point, boxOf(e, p, 'collision_box')));
}
// Power: every electric entity (inserters here; the biochamber burns nutrients) must have a substation whose supply area touches its box.
export function powerCoverage(entities, p) {
  const poles = entities.filter(e => e.name === 'substation'), reach = p.entities.substation.supply_area_distance;
  const covered = (e, pl) => intersectsOf(boxOf(e, p), { left: pl.position.x - reach, right: pl.position.x + reach, top: pl.position.y - reach, bottom: pl.position.y + reach });
  const electric = entities.filter(e => p.entities[e.name]?.energy_source?.type === 'electric');
  return { poles, electric, unpowered: electric.filter(e => !poles.some(pl => covered(e, pl))).map(e => e.entity_number) };
}
