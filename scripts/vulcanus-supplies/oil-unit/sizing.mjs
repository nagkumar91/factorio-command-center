// Recipe arithmetic of the oil unit for n refineries at full speed, from the pinned recipes and machine speeds. Nothing here is typed in:
// the cracker counts, the barrels, the water and the petroleum gas a minute all come from the game dump through prototypes.json.
// Balance: advanced oil processing makes heavy oil, light oil and petroleum gas in a fixed ratio; every heavy oil is cracked to light oil and
// every light oil to petroleum gas, so petroleum gas is the only thing that leaves except the empty barrels.
import { amount, craftTime } from '../plastic-v2/sizing.mjs';
export { amount, craftTime };
// What one barrel feed inserter can carry (a fast inserter, no stack bonus: the research closure has none). The game's chest to chest figure
// is 2.31 swings a second; a belt pickup is a little slower, which is why the native run, not this figure, decides the limit.
export const INSERTER_SWINGS_PER_SECOND = 2.31;
export function sizing(p, n) {
  const r = k => p.recipes[k], speed = k => p.entities[k].crafting_speed;
  const aop = r('advanced-oil-processing'), hc = r('heavy-oil-cracking'), lc = r('light-oil-cracking'), barrel = r('empty-crude-oil-barrel'), waterBarrel = r('empty-water-barrel');
  const aopPerMinute = 60 * speed('oil-refinery') / craftTime(aop);                   // crafts a minute of one refinery at full speed
  const aopCrafts = n * aopPerMinute;
  const heavyCracksPerAop = amount(aop, 'heavy-oil') / amount(hc, 'heavy-oil');
  const lightPerAopTotal = amount(aop, 'light-oil') + heavyCracksPerAop * amount(hc, 'light-oil');
  const lightCracksPerAop = lightPerAopTotal / amount(lc, 'light-oil');
  const gasPerAopTotal = amount(aop, 'petroleum-gas') + lightCracksPerAop * amount(lc, 'petroleum-gas');
  const need = { 'advanced-oil-processing': aopCrafts, 'heavy-oil-cracking': aopCrafts * heavyCracksPerAop, 'light-oil-cracking': aopCrafts * lightCracksPerAop };
  const crudePerMinute = aopCrafts * amount(aop, 'crude-oil'), crudeBarrels = crudePerMinute / amount(barrel, 'crude-oil');
  const waterBy = { 'advanced-oil-processing': aopCrafts * amount(aop, 'water'), 'heavy-oil-cracking': need['heavy-oil-cracking'] * amount(hc, 'water'), 'light-oil-cracking': need['light-oil-cracking'] * amount(lc, 'water') };
  const waterPerMinute = Object.values(waterBy).reduce((a, b) => a + b, 0), waterBarrels = waterPerMinute / amount(waterBarrel, 'water');
  need['empty-crude-oil-barrel'] = crudeBarrels; need['empty-water-barrel'] = waterBarrels;
  const machineOf = { 'advanced-oil-processing': 'oil-refinery', 'heavy-oil-cracking': 'chemical-plant', 'light-oil-cracking': 'chemical-plant', 'empty-crude-oil-barrel': 'assembling-machine-3', 'empty-water-barrel': 'assembling-machine-3' };
  const each = Object.fromEntries(Object.keys(need).map(k => [k, 60 * speed(machineOf[k]) / craftTime(r(k))]));
  const machinesNeeded = Object.fromEntries(Object.entries(need).map(([k, v]) => [k, Math.ceil(v / each[k] - 1e-9)]));
  const gasPerMinute = aopCrafts * gasPerAopTotal;
  // What one refinery's worth of everything is, to show how far a single pair of barrel assemblers (and their feed inserters) can go.
  const perRefinery = { crudeBarrels: aopPerMinute * amount(aop, 'crude-oil') / amount(barrel, 'crude-oil') };
  perRefinery.waterBarrels = (aopPerMinute * amount(aop, 'water') + aopPerMinute * heavyCracksPerAop * amount(hc, 'water') + aopPerMinute * lightCracksPerAop * amount(lc, 'water')) / amount(waterBarrel, 'water');
  const assemblerBarrelsPerMinute = { crude: each['empty-crude-oil-barrel'], water: each['empty-water-barrel'] };
  const inserterBarrelsPerMinute = 60 * INSERTER_SWINGS_PER_SECOND;
  const limit = { byAssemblerCrude: Math.floor(assemblerBarrelsPerMinute.crude / perRefinery.crudeBarrels + 1e-9), byAssemblerWater: Math.floor(assemblerBarrelsPerMinute.water / perRefinery.waterBarrels + 1e-9), byInserterCrude: Math.floor(inserterBarrelsPerMinute / perRefinery.crudeBarrels + 1e-9), byInserterWater: Math.floor(inserterBarrelsPerMinute / perRefinery.waterBarrels + 1e-9) };
  // Empty barrels: one passive provider chest holds inventory_size stacks of barrel stack_size.
  const chestBarrels = p.facts['passive-provider-chest'].inventory_size * p.items.barrel.stack_size;
  const perMinute = { 'crude-oil-barrel': crudeBarrels, 'water-barrel': waterBarrels, waterFluid: waterPerMinute, crudeFluid: crudePerMinute, 'petroleum-gas': gasPerMinute };
  return {
    refineries: n, gasPerAopTotal, requiredCraftsPerMinute: need, craftsPerMinuteEach: each, machinesNeeded,
    utilization: Object.fromEntries(Object.keys(need).map(k => [k, need[k] / (machinesNeeded[k] * each[k])])),
    perMinute, waterBy, crudePerMinute, gasPerMinute, emptyBarrelsPerMinute: crudeBarrels + waterBarrels, perRefinery, assemblerBarrelsPerMinute, inserterBarrelsPerMinute, limit,
    chest: { barrels: chestBarrels, slots: p.facts['passive-provider-chest'].inventory_size, stack: p.items.barrel.stack_size },
    // the fewest chests per assembler that hold at least `minutes` of its empty barrels, and how long they last
    chestsFor: (barrelsPerMinute, minutes = 10) => { const c = Math.max(1, Math.ceil(barrelsPerMinute * minutes / chestBarrels - 1e-9)); return { chests: c, minutes: c * chestBarrels / barrelsPerMinute }; },
  };
}
