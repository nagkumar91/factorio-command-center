// Shared helpers of the revision-6 nutrients blueprint (agricultural loop, brief 5: nutrient chamber and spoilage recycler, belt-free): layout builder,
// pinned data, static checks. What is not specific to this blueprint (codec, boxes, envelope, technology closure) comes unchanged from the blue-tier mall's helpers.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
export { sha, readJson, json, encode, encodeKeeping, decode, vector, distance, allWires, rotate, box, intersects, contact, inside, envelope, technologyClosure, filters, condition } from '../../../requested-malls/blue-tier-mall/lib.mjs';
import { readJson, sha, box as boxOf, intersects as intersectsOf, contact as contactOf, inside as insideOf } from '../../../requested-malls/blue-tier-mall/lib.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../../..');
export const ID = '05-nutrients';
export const published = () => path.join(process.env.AGRI6_NUTRIENTS_PUBLISHED ? path.resolve(process.env.AGRI6_NUTRIENTS_PUBLISHED) : path.join(PROJECT, 'blueprint-sources/agri-supplies/rev6'), ID);
export const prototypes = () => readJson(path.join(HERE, 'prototypes.json'));
export const prototypeSha256 = async () => sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
// The 64-bit version number a blueprint of this game version carries (major, minor, patch, build).
export const blueprintVersion = gameVersion => { const [a, b, c] = gameVersion.split('.').map(BigInt); return Number((a << 48n) + (b << 32n) + (c << 16n)); };

export const N = 0, E = 4, S = 8, W = 12;
export const MACHINES = ['biochamber'];
export const INSERTERS = ['fast-inserter', 'bulk-inserter'];
export const CHESTS = ['passive-provider-chest', 'requester-chest'];
// Whole-tile size of every entity this blueprint uses (width, height); the rest are one tile.
export const sizeOf = name => name === 'biochamber' ? [3, 3] : name === 'substation' ? [2, 2] : [1, 1];

// Collision-checked entities on a tile grid, in absolute world tiles (x east, y south); add() takes the top-left tile.
export class Layout {
  constructor() { this.entities = []; this.grid = new Map(); }
  add(name, x, y, extra = {}) {
    const [w, h] = sizeOf(name), e = { entity_number: this.entities.length + 1, name, position: { x: x + w / 2, y: y + h / 2 }, ...extra };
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
  // An inserter's direction is the side it picks up from; it drops on the opposite side.
  inserter(name, x, y, pickupSide, extra = {}) { return this.add(name, x, y, { direction: pickupSide, ...extra }); }
  panel(x, y, text, name) { return this.add('display-panel', x, y, { text, always_show: true, icon: { type: 'item', name } }); }
  bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const e of this.entities) { x0 = Math.min(x0, e.tile.x); y0 = Math.min(y0, e.tile.y); x1 = Math.max(x1, e.tile.x + e.tile.w - 1); y1 = Math.max(y1, e.tile.y + e.tile.h - 1); }
    return { x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  }
}

export function glyph(e) {
  switch (e.name) {
    case 'biochamber': return 'B';
    case 'substation': return '#';
    case 'passive-provider-chest': return 'P';
    case 'requester-chest': return 'R';
    case 'display-panel': return 'D';
    case 'bulk-inserter': return 'b';
    case 'fast-inserter': return 'i';
    default: return '?';
  }
}
// ASCII picture in the blueprint frame (the tile (0,0) is the footprint's top-left). Positions are relative.
export function ascii(entities) {
  const grid = new Map();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of entities) {
    const [w, h] = sizeOf(e.name), tx = Math.round(e.position.x - w / 2), ty = Math.round(e.position.y - h / 2);
    for (let u = 0; u < w; u++) for (let v = 0; v < h; v++) grid.set(`${tx + u},${ty + v}`, glyph(e));
    x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx + w - 1); y1 = Math.max(y1, ty + h - 1);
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
// Power: every electric entity (inserters here; the biochamber burns nutrients, chests use none) must have a substation whose supply area touches its box.
export function powerCoverage(entities, p) {
  const poles = entities.filter(e => e.name === 'substation'), reach = p.entities.substation.supply_area_distance;
  const covered = (e, pl) => intersectsOf(boxOf(e, p), { left: pl.position.x - reach, right: pl.position.x + reach, top: pl.position.y - reach, bottom: pl.position.y + reach });
  const electric = entities.filter(e => p.entities[e.name]?.energy_source?.type === 'electric' && e.name !== 'passive-provider-chest' && e.name !== 'requester-chest');
  return { poles, electric, unpowered: electric.filter(e => !poles.some(pl => covered(e, pl))).map(e => e.entity_number) };
}
