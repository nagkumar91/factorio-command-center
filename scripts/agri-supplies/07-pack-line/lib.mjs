// Shared helpers of the agricultural pack line blueprint (bioflux feed in, science packs out): layout builder, pinned data, static checks.
// What is not specific to this blueprint (codec, boxes, envelope, technology closure) comes unchanged from the blue-tier mall's helpers.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
export { sha, readJson, json, encode, encodeKeeping, decode, vector, distance, allWires, rotate, box, intersects, contact, inside, envelope, technologyClosure, filters } from '../../requested-malls/blue-tier-mall/lib.mjs';
import { readJson, sha } from '../../requested-malls/blue-tier-mall/lib.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../..');
export const ID = '07-pack-line';
export const published = () => path.join(process.env.AGRI_PACK_LINE_PUBLISHED ? path.resolve(process.env.AGRI_PACK_LINE_PUBLISHED) : path.join(PROJECT, 'blueprint-sources/agri-supplies'), ID);
export const prototypes = () => readJson(path.join(HERE, 'prototypes.json'));
export const prototypeSha256 = async () => sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
// The 64-bit version number a blueprint of this game version carries (major, minor, patch, build).
export const blueprintVersion = gameVersion => { const [a, b, c] = gameVersion.split('.').map(BigInt); return Number((a << 48n) + (b << 32n) + (c << 16n)); };

export const N = 0, E = 4, S = 8, W = 12;
export const VEC = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };
export const opposite = d => (d + 8) % 16;
// Whole-tile size of every entity this blueprint uses (the rest are one tile). The biochamber appears only as a stand-in in the native test.
export const SIZE = { biochamber: 3, substation: 2 };
export const sizeOf = name => SIZE[name] || 1;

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
  // type 'input' is the entrance (flow direction d), 'output' the exit (also d, the way the items leave).
  underground(x, y, d, type) { return this.add('fast-underground-belt', x, y, { direction: d, type }); }
  // An inserter's direction is the side it picks up from; it drops on the opposite side.
  fast(x, y, pickupSide, extra = {}) { return this.add('fast-inserter', x, y, { direction: pickupSide, ...extra }); }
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
    case 'fast-transport-belt': return { 0: 'n', 4: 'e', 8: 's', 12: 'w' }[d];
    case 'fast-underground-belt': return e.type === 'input' ? { 0: '^', 4: '>', 8: 'v', 12: '<' }[d] : { 0: 'N', 4: 'E', 8: 'S', 12: 'W' }[d];
    case 'fast-inserter': return e.filters?.[0]?.name === 'bioflux' ? 'f' : 'p';
    case 'display-panel': return 'D';
    case 'passive-provider-chest': return 'C';
    case 'small-lamp': return 'L';
    default: return '?';
  }
}
export function ascii(entities, stand = []) {
  const grid = new Map();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of entities) {
    const s = sizeOf(e.name), tx = Math.round(e.position.x - s / 2), ty = Math.round(e.position.y - s / 2);
    for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) grid.set(`${tx + u},${ty + v}`, glyph(e));
    x0 = Math.min(x0, tx); y0 = Math.min(y0, ty); x1 = Math.max(x1, tx + s - 1); y1 = Math.max(y1, ty + s - 1);
  }
  for (const [tx, ty, s, ch] of stand) for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) if (!grid.has(`${tx + u},${ty + v}`)) { grid.set(`${tx + u},${ty + v}`, ch); x1 = Math.max(x1, tx + u); y1 = Math.max(y1, ty + v); }
  const rows = [];
  for (let y = y0; y <= y1; y++) { let r = ''; for (let x = x0; x <= x1; x++) r += grid.get(`${x},${y}`) || '.'; rows.push(r); }
  return rows;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Static checks shared by the audit and the tests.
import { box as boxOf, intersects as intersectsOf, contact as contactOf, inside as insideOf } from '../../requested-malls/blue-tier-mall/lib.mjs';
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
// Power: every electric entity must have a substation whose supply area touches its box.
export function powerCoverage(entities, p) {
  const poles = entities.filter(e => e.name === 'substation'), reach = p.entities.substation.supply_area_distance;
  const covered = (e, pl) => intersectsOf(boxOf(e, p), { left: pl.position.x - reach, right: pl.position.x + reach, top: pl.position.y - reach, bottom: pl.position.y + reach });
  const electric = entities.filter(e => p.entities[e.name]?.energy_source?.type === 'electric' || p.entities[e.name]?.energy_usage_per_tick);
  return { poles, electric, unpowered: electric.filter(e => !poles.some(pl => covered(e, pl))).map(e => e.entity_number) };
}
