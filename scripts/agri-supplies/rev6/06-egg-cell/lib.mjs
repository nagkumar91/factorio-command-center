// Shared helpers of the egg cell blueprint (agri-supplies/06-egg-cell): layout builder, pinned data, ASCII picture. What is not specific to
// this blueprint (codec, boxes, envelope, technology closure) comes unchanged from the blue-tier mall's helpers, never copied.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
export { sha, readJson, json, encode, encodeKeeping, decode, vector, distance, allWires, rotate, box, intersects, contact, inside, envelope, technologyClosure, filters } from '../../../requested-malls/blue-tier-mall/lib.mjs';
import { readJson, sha } from '../../../requested-malls/blue-tier-mall/lib.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../../..');
export const ID = '06-egg-cell';
export const published = () => path.join(process.env.EGG_CELL6_PUBLISHED ? path.resolve(process.env.EGG_CELL6_PUBLISHED) : path.join(PROJECT, 'blueprint-sources/agri-supplies/rev6'), ID);
export const prototypes = () => readJson(path.join(HERE, 'prototypes.json'));
export const prototypeSha256 = async () => sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
// The 64-bit version number a blueprint of this game version carries (major, minor, patch, build).
export const blueprintVersion = gameVersion => { const [a, b, c] = gameVersion.split('.').map(BigInt); return Number((a << 48n) + (b << 32n) + (c << 16n)); };

export const N = 0, E = 4, S = 8, W = 12;
export const VEC = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };
export const opposite = d => (d + 8) % 16;
// Yard origin (the north-west corner tile of the wall ring) in the world of the brief; the blueprint holds tiles relative to it.
export const ORIGIN = { x: 170, y: 74 };
export const YARD = { x0: 170, y0: 74, x1: 194, y1: 98 };

// Whole-tile size (width, height) of an entity at a direction; the rest are one tile.
const SQUARE = { biochamber: 3, 'assembling-machine-3': 3, 'storage-tank': 3, 'laser-turret': 2, substation: 2 };
export function dims(name, dir = 0) {
  const v = dir === E || dir === W;
  if (SQUARE[name]) return [SQUARE[name], SQUARE[name]];
  if (name === 'boiler') return v ? [2, 3] : [3, 2];
  if (name === 'steam-engine') return v ? [5, 3] : [3, 5];
  if (name === 'fast-splitter') return v ? [1, 2] : [2, 1];
  if (name === 'decider-combinator' || name === 'arithmetic-combinator') return v ? [2, 1] : [1, 2];
  return [1, 1];
}
export const MACHINES = ['biochamber'];

// Collision-checked entities on a tile grid (absolute world tiles). add() takes the top-left tile of the entity at its direction.
export class Layout {
  constructor() { this.entities = []; this.grid = new Map(); }
  add(name, x, y, extra = {}) {
    const [w, h] = dims(name, extra.direction || 0), e = { entity_number: this.entities.length + 1, name, position: { x: x + w / 2, y: y + h / 2 }, ...extra };
    if (!e.direction) delete e.direction;
    Object.defineProperty(e, 'tile', { value: { x, y, w, h }, enumerable: false });
    for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) {
      const k = (x + u) + ',' + (y + v);
      if (this.grid.has(k)) throw new Error(`${name} at ${x},${y} collides with ${this.grid.get(k).name} #${this.grid.get(k).entity_number} at ${k}`);
      this.grid.set(k, e);
    }
    this.entities.push(e);
    return e;
  }
  at(x, y) { return this.grid.get(x + ',' + y); }
  belt(x, y, d, extra = {}) { return this.add('fast-transport-belt', x, y, { direction: d, ...extra }); }
  // An underground belt pair of the same direction: input at (x,y), output at (x2,y2).
  ug(x, y, d, type) { return this.add('fast-underground-belt', x, y, { direction: d, type }); }
  // An inserter's direction is the side it picks up from; it drops on the opposite side.
  fast(x, y, pickupSide, extra = {}) { return this.add('fast-inserter', x, y, { direction: pickupSide, ...extra }); }
  pipe(x, y) { return this.add('pipe', x, y); }
  panel(x, y, text, name) { return this.add('display-panel', x, y, { text, always_show: true, icon: { type: 'item', name } }); }
}

export function glyph(e) {
  const d = e.direction || 0;
  switch (e.name) {
    case 'biochamber': return 'B';
    case 'assembling-machine-3': return 'A';
    case 'storage-tank': return 'T';
    case 'boiler': return 'b';
    case 'steam-engine': return 'g';
    case 'laser-turret': return 'L';
    case 'substation': return '#';
    case 'medium-electric-pole': return '+';
    case 'stone-wall': return 'W';
    case 'steel-chest': return 'c';
    case 'requester-chest': return 'R';
    case 'passive-provider-chest': return 'P';
    case 'fast-transport-belt': return { 0: '^', 4: '>', 8: 'v', 12: '<' }[d];
    case 'fast-underground-belt': return e.type === 'input' ? { 0: 'u', 4: 'u', 8: 'u', 12: 'u' }[d] : 'o';
    case 'fast-splitter': return 'Y';
    case 'fast-inserter': return { 0: 'n', 4: 'e', 8: 's', 12: 'w' }[d];
    case 'pipe': return '=';
    case 'pipe-to-ground': return 'p';
    case 'display-panel': return 'D';
    case 'constant-combinator': return 'K';
    case 'decider-combinator': return 'd';
    case 'arithmetic-combinator': return 'a';
    case 'programmable-speaker': return '!';
    default: return '?';
  }
}
// ASCII picture of entities with absolute tile coordinates (the layout's own), from (x0,y0) to (x1,y1) inclusive.
export function ascii(layout, x0 = YARD.x0, y0 = YARD.y0, x1 = YARD.x1, y1 = YARD.y1) {
  const rows = [];
  for (let y = y0; y <= y1; y++) { let r = ''; for (let x = x0; x <= x1; x++) { const e = layout.at(x, y); r += e ? glyph(e) : '.'; } rows.push(r); }
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------------------
import { box as boxOf, intersects as intersectsOf, contact as contactOf, inside as insideOf } from '../../../requested-malls/blue-tier-mall/lib.mjs';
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
// The entity whose selection box holds the middle of a tile (selection boxes: belts and pipes have no collision with the ground items).
export function entityAt(entities, p, tile) {
  const point = { x: tile.x + 0.5, y: tile.y + 0.5 };
  return entities.find(e => insideOf(point, boxOf(e, p, 'selection_box')));
}
