// Layout of the oil unit: petroleum gas by pipe from crude oil barrels and water barrels, n = 1, 2 or 3 oil refineries (advanced oil processing),
// the heavy-oil cracker and n light-oil crackers that turn all heavy and light oil into petroleum gas, and two assembling machines 3 that empty
// the barrels. A pure function of the pinned prototypes and the fluid-slot tables (family pins plus this member's own).
// The machine placement and the pipe runs (pipes and pipes-to-ground) were found by a scratch search (simulated annealing over the machine
// positions, a router over the port tables, every candidate checked by the audit's own fluid model); they are held below as data and checked
// by the static audit and the native run. Tiles: x east, y south, from the north-west corner of the footprint.
//
// The barrel band stands on the west edge, columns 0..4 and 6 rows: per assembling machine 3 (columns 2..4, east side its fluid port) one
// belt tile on column 0 (the entrance), one fast inserter in column 1 feeding the assembler from it, and one or two fast inserters in column 1
// handing the empty barrels to a passive provider chest each on column 0. The two input panels stand on column 0 above and below the band.
import { Layout, N, E, S, W } from '../lib.mjs';
import { assemble } from '../package.mjs';
import { sizing } from './sizing.mjs';
import { LAYOUTS } from './layouts.mjs';

export const ID = 'oil-unit';
export { sizing };
export const CHOSEN = 3;
const up = v => Math.ceil(v * 10 - 1e-9) / 10;
export const BARREL = { crude: 'crude-oil-barrel', water: 'water-barrel' };

// LAYOUTS[n] (layouts.mjs): machines [role, recipe, name, tile x, tile y, direction, mirrored], pipes [x, y], pipes-to-ground [x, y, side of the
// open end], band {top row, crude assembler on top, chests per assembler}, exit pipe and side, substations (the first is the entry), the outside
// pole of the native test, panels.
export { LAYOUTS };

export function design(p, slots, options = {}, n = options.refineries ?? CHOSEN) {
  const D = LAYOUTS[n];
  if (!D) throw new Error('no layout for ' + n + ' refineries');
  const z = sizing(p, n);
  const L = new Layout(), roles = new Map(), routes = [];
  const byRole = {};
  const machine = ([role, recipe, name, x, y, dir, mirror]) => { const e = L.add(name, x, y, { recipe, direction: dir, ...(mirror ? { mirror: true } : {}) }); roles.set(e.entity_number, role); byRole[role] = e; return e; };
  D.machines.forEach(machine);
  // ---- the barrel band
  const { y0, crudeFirst, chests } = D.band;
  const rows = { crude: crudeFirst ? y0 : y0 + 3, water: crudeFirst ? y0 + 3 : y0 };
  const entrance = {}, buffers = [];
  for (const kind of ['crude', 'water']) {
    const row = rows[kind], asm = byRole[kind === 'crude' ? 'crude-barrels' : 'water-barrels'];
    entrance[kind] = L.belt(0, row + 1, E);
    const feed = L.fast(1, row + 1, W); routes.push({ inserter: feed.entity_number, label: `${kind} barrel belt -> ${kind} barrel assembler`, sourceBelts: [entrance[kind].entity_number], destEntity: asm.entity_number });
    for (let c = 0; c < chests[kind]; c++) {
      const chest = L.add('passive-provider-chest', 0, row + 2 * c), arm = L.fast(1, row + 2 * c, E);
      routes.push({ inserter: arm.entity_number, label: `${kind} barrel assembler -> empty barrel chest ${c + 1}`, sourceEntity: asm.entity_number, destEntity: chest.entity_number });
      buffers.push({ kind, chest, arm });
    }
  }
  // ---- fluids
  for (const [x, y] of D.pipes) L.pipe(x, y);
  for (const [x, y, s] of D.ptgs) L.ptg(x, y, s);
  const exitPipe = L.at(...D.exit);
  // ---- panels and power
  const figures = { 'crude-oil-barrel': up(z.perMinute['crude-oil-barrel']), 'water-barrel': up(z.perMinute['water-barrel']), 'petroleum-gas': Math.round(z.gasPerMinute) };
  const entries = [
    { id: 'IN-1', item: 'crude-oil-barrel', kind: 'belt', side: 'west', entity: entrance.crude, perMinute: figures['crude-oil-barrel'], panelAt: crudeFirst ? D.panels.top : D.panels.bottom },
    { id: 'IN-2', item: 'water-barrel', kind: 'belt', side: 'west', entity: entrance.water, perMinute: figures['water-barrel'], panelAt: crudeFirst ? D.panels.bottom : D.panels.top },
  ];
  const inputs = entries.map(en => ({ ...en, panel: L.panel(en.panelAt[0], en.panelAt[1], `IN: ${en.item} ${en.perMinute}/min`, en.item) }));
  const outEntries = [{ id: 'OUT-1', item: 'petroleum-gas', kind: 'pipe', side: D.side, entity: exitPipe, perMinute: figures['petroleum-gas'], panelAt: D.panels.gas, icon: 'fluid' }];
  const outputs = outEntries.map(en => ({ ...en, panel: L.panel(en.panelAt[0], en.panelAt[1], `OUT: ${en.item} ${en.perMinute}/min`, en.item, 'fluid') }));
  const bufferLabel = n => `EMPTY BARRELS ${Math.round(z.emptyBarrelsPerMinute)}/min: ${buffers.length} chests on this edge hold ${Math.floor(Math.min(...['crude', 'water'].map(k => chests[k] * z.chest.barrels / z.perMinute[BARREL[k]])))} min`;
  const chestPanel = L.panel(D.panels.chest[0], D.panels.chest[1], bufferLabel(n), 'barrel');
  const subs = D.subs.map(([x, y]) => L.add('substation', x, y));
  const powerLabel = 'POWER: connect substation';
  const powerPanel = L.panel(D.panels.power[0], D.panels.power[1], powerLabel, 'substation');
  const collectors = buffers.map((b, i) => ({ id: `BUF-${i + 1}`, item: 'barrel', kind: 'chest', entity: b.chest.entity_number, tile: { x: b.chest.tile.x, y: b.chest.tile.y }, panel: chestPanel.entity_number, label: chestPanel.text, source: b.kind, perMinute: Math.round(z.perMinute[BARREL[b.kind]] / chests[b.kind] * 10) / 10 }));
  const d = {
    id: ID, layout: L,
    label: `Oil unit | ${n} oil refineries, advanced oil processing | crude and water barrels in, petroleum gas by pipe out`,
    description: `Factorio ${p.gameVersion} Space Age, Vulcanus. West edge: crude oil barrels (row ${entrance.crude.tile.y}) and water barrels (row ${entrance.water.tile.y}), each on its own belt; petroleum gas leaves by one pipe at the ${D.side} edge; empty barrels collect in passive provider chests on the west edge (something outside must empty them); connect power to the labelled substation. ${n} refinery${n > 1 ? 'ies' : ''}, ${z.machinesNeeded['heavy-oil-cracking']} heavy and ${z.machinesNeeded['light-oil-cracking']} light oil cracker${z.machinesNeeded['light-oil-cracking'] > 1 ? 's' : ''}, 2 barrel assemblers; ${Math.round(z.gasPerMinute)} petroleum gas a minute at full speed.`,
    icons: ['petroleum-gas', 'crude-oil-barrel', 'oil-refinery', 'water-barrel'], roles, routes, inputs, outputs,
    power: { entry: subs[0], panel: powerPanel, label: powerLabel, externalPole: { x: D.ext[0], y: D.ext[1] } },
    products: ['petroleum-gas'], recipes: [...new Set(D.machines.map(m => m[1]))].concat(['passive-provider-chest']),
    footprintIncludes: 'all entities, panels, substations, belts, pipes, underground pipes and the empty-barrel chests; external supply excluded',
    intendedUse: 'petroleum gas on one pipe exit and nothing else, from crude oil barrels and water barrels on belts, by advanced oil processing and full oil cracking',
    targets: { 'petroleum-gas': figures['petroleum-gas'] },
    equipment: { machines: ['oil-refinery', 'chemical-plant', 'assembling-machine-3'], inserter: 'fast-inserter', transport: 'fast-transport-belt', power: 'substation', modules: 0, beacons: 0, quality: 'normal' },
    fluidSafety: true,
    extra: { extraEntities: ['passive-provider-chest'], collectors },
    sizing: { ...z, requiredCraftsPerMinute: z.requiredCraftsPerMinute, chestsFor: undefined },
  };
  return assemble(d, p, slots, options);
}
