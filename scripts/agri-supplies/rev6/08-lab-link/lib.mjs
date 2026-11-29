// Shared helpers of the agricultural lab link (brief 8): pinned data, the blueprint's few entities, static checks.
// The codec, boxes, envelope and technology closure come unchanged from the blue-tier mall's helpers, never copied.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
export { sha, readJson, json, encode, encodeKeeping, decode, box, intersects, envelope, technologyClosure } from '../../../requested-malls/blue-tier-mall/lib.mjs';
import { readJson, sha } from '../../../requested-malls/blue-tier-mall/lib.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT = path.resolve(HERE, '../../../..');
export const ID = '08-lab-link';
export const published = () => path.join(process.env.AGRI_LAB_LINK6_PUBLISHED ? path.resolve(process.env.AGRI_LAB_LINK6_PUBLISHED) : path.join(PROJECT, 'blueprint-sources/agri-supplies/rev6'), ID);
export const prototypes = () => readJson(path.join(HERE, 'prototypes.json'));
export const prototypeSha256 = async () => sha(await fs.readFile(path.join(HERE, 'prototypes.json')));
// The 64-bit version number a blueprint of this game version carries (major, minor, patch, build).
export const blueprintVersion = gameVersion => { const [a, b, c] = gameVersion.split('.').map(BigInt); return Number((a << 48n) + (b << 32n) + (c << 16n)); };
export const ITEM = 'agricultural-science-pack';
