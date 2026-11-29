// Circuit controls of the egg cell, added to the layout after the physical build.
//   global eggs net (GREEN wires): every chamber reads its contents (ingredients, products, the egg in the craft) onto it; the arms read it.
//   lineage nets (RED wires): the three chambers of one lineage, read by that lineage's pack arm logic and the burner logic.
//   J net (GREEN wires): the three return arms; the keep-alive pulse (a big negative egg count, 14 s every 10 min once no pack was made for a minute) is put on it.
//   cap: the return arm E2 -> E1 of a lineage works while (eggs in the lineage + J) < LINEAGE_CAP; the pulse lets every lineage craft.
//   pack arms: an E2 -> P arm works while its pack chamber holds a bioflux and fewer than 150 packs (so no egg waits in a chamber that cannot craft).
//   burner: the filter arm works while the cell holds BURN_ABOVE or more eggs and lineage A more than 2.
//   alarm: no egg or one left (immediately), or nutrients short while eggs are wanted, or the water tank low, for 2 minutes.
import { N, E, S, W } from './lib.mjs';

export const LINEAGE_CAP = 3;         // eggs a lineage holds before its return arm stops (three lineages: 9 in the cell)
export const LINEAGE_RESERVE = 3;     // eggs a lineage keeps in its loop: its pack arm works only at or above this
export const BURN_ABOVE = 24;         // eggs in the cell above which the burner works
export const PULSE_TICKS = 840;       // keep-alive pulse: 14 s, a little more than one egg craft (12.5 s)
export const PERIOD_TICKS = 36000;    // every 10 minutes
export const IDLE_TICKS = 3600;       // the pulse works only after one minute without a pack craft
export const PACK_STOP = 150;         // packs in a pack chamber at which its egg arm stops
export const NUTRIENT_SHORT = 120;    // nutrients in the six egg chambers (they hold 360 when fed) below which the alarm clock runs
export const WATER_LOW = 5000;        // water in the tank (of 25,000) below which the alarm clock runs
export const ALARM_TICKS = 7200;      // two minutes
export const PULSE_SIGNAL_VALUE = -100;
const sig = (name, type = 'virtual') => ({ type, name });
const item = name => ({ type: 'item', name });
const EGG = item('pentapod-egg');
// wire connector ids in a blueprint: 1 red / combinator input red, 2 green / combinator input green, 3 combinator output red, 4 combinator output green, 5 pole copper
const RED = 1, GREEN = 2, IN_RED = 1, IN_GREEN = 2, OUT_RED = 3, OUT_GREEN = 4;
const only = (red, green) => ({ red, green });

export function addControls(lay, z) {
  const { L, roles, ids } = lay;
  L.wires = L.wires || [];
  const wire = (a, ca, b, cb) => { const w = [a.entity_number ?? a, ca, b.entity_number ?? b, cb]; L.wires.push(w); return w; };
  const roleOf = e => roles.get(e.entity_number)?.role;
  const chambers = ids.chambers;               // { A: { e1, e2, p }, ... } entity numbers
  const get = id => L.entities.find(e => e.entity_number === id);
  const lineages = ['A', 'B', 'C'];
  const m = { stage: 'circuits', thresholds: { LINEAGE_CAP, LINEAGE_RESERVE, BURN_ABOVE, PULSE_TICKS, PERIOD_TICKS, IDLE_TICKS, PACK_STOP, NUTRIENT_SHORT, WATER_LOW, ALARM_TICKS, PULSE_SIGNAL_VALUE } };

  // ---- chambers read their contents -------------------------------------------------------------------------------------------------------
  for (const lin of lineages) for (const k of ['e1', 'e2', 'p']) get(chambers[lin][k]).control_behavior = { read_contents: true, include_in_crafting: false, ...(k === 'p' ? { read_recipe_finished: true, recipe_finished_signal: sig('signal-F') } : {}) };
  // global net on green, lineage nets on red
  const chain = [['A', 'e1', 'A', 'e2'], ['A', 'e2', 'A', 'p'], ['A', 'e1', 'B', 'e1'], ['B', 'e1', 'B', 'e2'], ['B', 'e2', 'B', 'p'], ['B', 'e1', 'C', 'e1'], ['C', 'e1', 'C', 'e2'], ['C', 'e2', 'C', 'p']];
  for (const [la, ka, lb, kb] of chain) wire(chambers[la][ka], GREEN, chambers[lb][kb], GREEN);
  for (const lin of lineages) { wire(chambers[lin].e1, RED, chambers[lin].e2, RED); wire(chambers[lin].e2, RED, chambers[lin].p, RED); }

  // ---- the return arm E2 -> E1 of every lineage: capped (the loop only turns while the lineage holds fewer eggs than it needs) -------------------------
  const routeLabel = e => (lay.routes.find(r => r.inserter === e.entity_number) || {}).label || '';
  const returnArms = L.entities.filter(e => roleOf(e) === 'egg-loop' && routeLabel(e).endsWith('E2 -> E1'));
  assertAll(returnArms, 'return arms');
  const returnByLineage = {};
  for (const a of returnArms) {
    const lin = routeLabel(a)[0];
    a.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: EGG, comparator: '<', constant: LINEAGE_CAP } };
    wire(a, RED, chambers[lin].e1, RED);                                // reads its own lineage (red net)
    returnByLineage[lin] = a;
  }
  m.cappedArms = returnArms.length;
  // J net (green wires): the three return arms; the keep-alive pulse (a big negative egg count) is put on it
  const jOrder = ['A', 'B', 'C'].map(l => returnByLineage[l]);
  for (let i = 1; i < jOrder.length; i++) wire(jOrder[i - 1], GREEN, jOrder[i], GREEN);

  // ---- timer and keep-alive pulse ------------------------------------------------------------------------------------------------------------
  const combinator = (name, x, y, direction, behavior) => L.add(name, x, y, { direction, control_behavior: behavior });
  const A1 = combinator('arithmetic-combinator', 181, 82, E, { arithmetic_conditions: { first_signal: sig('signal-T'), second_constant: 1, operation: '+', output_signal: sig('signal-T') } });
  const D3 = combinator('decider-combinator', 181, 84, E, { decider_conditions: { conditions: [{ first_signal: sig('signal-T'), comparator: '≥', constant: PERIOD_TICKS, first_signal_networks: only(true, true) }], outputs: [{ signal: sig('signal-T'), copy_count_from_input: false, constant: -PERIOD_TICKS, networks: only(true, true) }] } });
  const D4 = combinator('decider-combinator', 182, 88, E, { decider_conditions: { conditions: [
    { first_signal: sig('signal-T'), comparator: '<', constant: PULSE_TICKS, first_signal_networks: only(true, true) },
    { first_signal: sig('signal-U'), comparator: '≥', constant: IDLE_TICKS, compare_type: 'and', first_signal_networks: only(true, true) }], outputs: [{ signal: EGG, copy_count_from_input: false, constant: PULSE_SIGNAL_VALUE, networks: only(true, true) }] } });
  // pack idle clock: counts the ticks since a pack chamber last finished a craft (the gate lets the count back into the loop only while no craft finished)
  const AP = combinator('arithmetic-combinator', 182, 94, E, { arithmetic_conditions: { first_signal: sig('signal-U'), second_constant: 1, operation: '+', output_signal: sig('signal-U') } });
  const GP = combinator('decider-combinator', 185, 90, E, { decider_conditions: { conditions: [{ first_signal: sig('signal-F'), comparator: '<', constant: 1, first_signal_networks: only(false, true) }], outputs: [{ signal: sig('signal-U'), copy_count_from_input: true, networks: only(true, false) }] } });
  roles.set(AP.entity_number, { role: 'control', what: 'pack idle clock' }); roles.set(GP.entity_number, { role: 'control', what: 'pack idle gate' });
  for (const [e, r] of [[A1, 'timer clock'], [D3, 'timer reset'], [D4, 'keep-alive pulse']]) { roles.set(e.entity_number, { role: 'control', what: r }); }
  wire(A1, OUT_RED, A1, IN_RED); wire(A1, OUT_RED, D3, IN_RED); wire(D3, OUT_RED, A1, IN_RED); wire(A1, OUT_RED, D4, IN_RED);
  wire(D4, OUT_GREEN, jOrder[1], GREEN);                                     // the pulse joins the J net
  wire(D4, IN_RED, AP, OUT_RED); wire(GP, IN_RED, AP, OUT_RED); wire(GP, OUT_RED, AP, IN_RED);   // pack idle clock U shares the timer's red net with T
  wire(GP, IN_GREEN, chambers.C.p, GREEN);                                  // and sees the craft pulses of the pack chambers on the eggs net
  m.timer = { clock: A1.entity_number, reset: D3.entity_number, pulse: D4.entity_number, packIdleClock: AP.entity_number, packIdleGate: GP.entity_number };

  // ---- pack arms: only while the pack chamber can craft ----------------------------------------------------------------------------------------
  const packPos = { A: [185, 82], B: [185, 84], C: [185, 94] };
  m.packLogic = {};
  for (const lin of lineages) {
    const arm = L.entities.find(e => roleOf(e) === 'egg-to-pack' && e.position.y === L.entities.find(x => x.entity_number === chambers[lin].e2).position.y);
    arm.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: sig('signal-P'), comparator: '≥', constant: 1 } };
    const D = combinator('decider-combinator', packPos[lin][0], packPos[lin][1], E, { decider_conditions: { conditions: [
      { first_signal: item('bioflux'), comparator: '≥', constant: 1, first_signal_networks: only(true, false) },
      { first_signal: EGG, comparator: '≥', constant: LINEAGE_RESERVE, compare_type: 'and', first_signal_networks: only(true, false) },
      { first_signal: item('agricultural-science-pack'), comparator: '<', constant: PACK_STOP, compare_type: 'and', first_signal_networks: only(true, false) }], outputs: [{ signal: sig('signal-P'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } });
    roles.set(D.entity_number, { role: 'control', what: 'pack arm ' + lin, lineage: lin });
    wire(D, IN_RED, chambers[lin].p, RED); wire(D, OUT_RED, arm, RED);
    m.packLogic[lin] = { decider: D.entity_number, arm: arm.entity_number };
  }

  // ---- burner ---------------------------------------------------------------------------------------------------------------------------------------
  const burnerArm = get(ids.burnerArm);
  burnerArm.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: sig('signal-B'), comparator: '≥', constant: 1 } };
  const DB = combinator('decider-combinator', 173, 76, N, { decider_conditions: { conditions: [
    { first_signal: EGG, comparator: '≥', constant: BURN_ABOVE, first_signal_networks: only(false, true) },
    { first_signal: EGG, comparator: '>', constant: 2, compare_type: 'and', first_signal_networks: only(true, false) }], outputs: [{ signal: sig('signal-B'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } });
  roles.set(DB.entity_number, { role: 'control', what: 'burner' });
  wire(DB, IN_RED, chambers.A.e1, RED); wire(DB, IN_GREEN, chambers.A.e1, GREEN); wire(DB, OUT_RED, burnerArm, RED);
  m.burner = { decider: DB.entity_number, arm: burnerArm.entity_number };

  // ---- alarm ------------------------------------------------------------------------------------------------------------------------------------------
  const tank = get(ids.tank);
  const DL = combinator('decider-combinator', 186, 75, E, { decider_conditions: { conditions: [
    { first_signal: item('nutrients'), comparator: '<', constant: NUTRIENT_SHORT, first_signal_networks: only(false, true) },
    { first_signal: { type: 'fluid', name: 'water' }, comparator: '<', constant: WATER_LOW, compare_type: 'or', first_signal_networks: only(true, false) }], outputs: [{ signal: sig('signal-L'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } });
  const AT = combinator('arithmetic-combinator', 186, 76, E, { arithmetic_conditions: { first_signal: sig('signal-T'), second_constant: 1, operation: '+', output_signal: sig('signal-T') } });
  const DG = combinator('decider-combinator', 188, 75, E, { decider_conditions: { conditions: [{ first_signal: sig('signal-L'), comparator: '≥', constant: 1, first_signal_networks: only(true, true) }], outputs: [{ signal: sig('signal-T'), copy_count_from_input: true, networks: only(true, true) }] } });
  const DA = combinator('decider-combinator', 188, 76, E, { decider_conditions: { conditions: [
    { first_signal: sig('signal-T'), comparator: '≥', constant: ALARM_TICKS, first_signal_networks: only(true, false) },
    { first_signal: EGG, comparator: '≤', constant: 1, compare_type: 'or', first_signal_networks: only(false, true) }], outputs: [{ signal: sig('signal-A'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } });
  for (const [e, r] of [[DL, 'lack'], [AT, 'alarm clock'], [DG, 'alarm gate'], [DA, 'alarm']]) roles.set(e.entity_number, { role: 'control', what: r });
  wire(DL, IN_GREEN, chambers.A.p, GREEN); wire(DL, IN_RED, tank, RED);
  wire(DL, OUT_RED, DG, IN_RED); wire(AT, OUT_RED, DG, IN_RED); wire(AT, OUT_RED, DA, IN_RED);   // lack and clock on one red net (N1)
  wire(DG, OUT_RED, AT, IN_RED); wire(DA, IN_GREEN, chambers.A.p, GREEN);
  const speaker = L.add('programmable-speaker', 190, 75, { control_behavior: { circuit_condition: { first_signal: sig('signal-A'), comparator: '≥', constant: 1 }, circuit_parameters: { signal_value_is_pitch: false, stop_playing_sounds: false, instrument_id: 0, note_id: 12 } }, parameters: { playback_volume: 1, playback_globally: false, allow_polyphony: false }, alert_parameters: { show_alert: true, show_on_map: false, icon_signal_id: sig('signal-A'), alert_message: 'Egg cell alarm: no egg, nutrients or water' } });
  const panel = L.add('display-panel', 190, 76, { text: 'EGG CELL ALARM', always_show: true, icon: sig('signal-A'), control_behavior: { parameters: [{ condition: { first_signal: sig('signal-A'), comparator: '≥', constant: 1 }, text: 'ALARM: eggs, nutrients or water', icon: sig('signal-A') }] } });
  roles.set(speaker.entity_number, { role: 'alarm' }); roles.set(panel.entity_number, { role: 'alarm' });
  wire(DA, OUT_RED, speaker, RED); wire(DA, OUT_RED, panel, RED);
  m.alarm = { lack: DL.entity_number, clock: AT.entity_number, gate: DG.entity_number, alarm: DA.entity_number, speaker: speaker.entity_number, panel: panel.entity_number };
  m.nets = { eggs: 'green wires through all nine chambers', lineage: 'red wires inside each lineage', pulse: 'green J net through the three return arms' };
  return { manifest: m };
}
function assertAll(list, what) { if (list.some(x => !x)) throw new Error('missing entity in ' + what); }
