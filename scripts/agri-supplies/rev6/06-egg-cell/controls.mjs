// Circuit controls of the egg cell (revision 6), added to the layout after the physical build.
//   global eggs net (GREEN wires): every chamber reads its contents (the egg inside a craft not counted) onto it; the alarm, the burner and the gates read it.
//   lineage nets (RED wires): the three chambers of one lineage, read by that lineage's gate, pack arm logic and burner logic.
//   gate: per lineage a decider puts signal-G on the lineage net (E1 + E2) while the lineage holds fewer than LINEAGE_GATE eggs, or while the keep-alive pulse lasts;
//         the first egg chamber (E1) is enabled by signal-G and the lineage's return arm (E2 -> E1) works below RETURN_CAP eggs, so the eggs the lineage stores are capped (E2 is never gated:
//         it only turns eggs it was given into eggs for the pack chamber, and a gated E2 would lock eggs inside itself).
//   keep-alive: after one minute without a pack craft, every 10 minutes a pulse (signal-K on the green net, 14 s) opens every gate: every lineage crafts at least once in 10 minutes.
//   pack arms: an E2 -> P arm works while its pack chamber holds a bioflux.
//   overflow: while a pack chest holds its whole cap the pack chamber's second arm drops packs into a plain steel chest (so a stalled pack sink never stops the cell).
//   burner: the filter arm works while the cell holds BURN_ABOVE or more eggs and lineage A more than 2.
//   alarm: no egg or one left, or nutrients short while eggs are wanted, or the water tank low (both for 2 minutes), or a pack chest at 80%.
import { N, E, S, W } from './lib.mjs';

export const LINEAGE_GATE = 3;
export const RETURN_CAP = 2;          // eggs in the two egg chambers of a lineage below which its return arm (E2 -> E1) works        // eggs the two egg chambers of a lineage hold before they stop starting crafts
export const BURN_ABOVE = 18;         // eggs in the cell at or above which the burner works (the controlled count stays at 12 or below)
export const PULSE_TICKS = 840;       // keep-alive pulse: 14 s, a little more than one egg craft (12.5 s)
export const PERIOD_TICKS = 36000;    // every 10 minutes
export const IDLE_TICKS = 3600;       // the pulse works only after one minute without a pack craft
export const PK_FULL = 600;           // packs in a pack chest (its whole cap) at which the overflow arm starts
export const PK_ALARM = 480;          // 80% of the cap
export const NUTRIENT_SHORT = 120;    // nutrients in the chambers (the six egg chambers hold about 360 when fed) below which the alarm clock runs
export const WATER_LOW = 5000;        // water in the tank (of 25,000) below which the alarm clock runs
export const ALARM_TICKS = 7200;      // two minutes
const sig = (name, type = 'virtual') => ({ type, name });
const item = name => ({ type: 'item', name });
const EGG = item('pentapod-egg'), PACKITEM = item('agricultural-science-pack');
// wire connector ids in a blueprint: 1 red / combinator input red, 2 green / combinator input green, 3 combinator output red, 4 combinator output green, 5 pole copper
const RED = 1, GREEN = 2, IN_RED = 1, IN_GREEN = 2, OUT_RED = 3, OUT_GREEN = 4;
const only = (red, green) => ({ red, green });

export function addControls(lay, z) {
  const { L, roles, ids } = lay;
  L.wires = L.wires || [];
  const wire = (a, ca, b, cb) => { const w = [a.entity_number ?? a, ca, b.entity_number ?? b, cb]; L.wires.push(w); return w; };
  const get = id => L.entities.find(e => e.entity_number === id);
  const chambers = ids.chambers;
  const lineages = ['A', 'B', 'C'];
  const f1 = v => Number(v.toFixed(1));
  const m = { stage: 'circuits', thresholds: { LINEAGE_GATE, RETURN_CAP, BURN_ABOVE, PULSE_TICKS, PERIOD_TICKS, IDLE_TICKS, PK_FULL, PK_ALARM, NUTRIENT_SHORT, WATER_LOW, ALARM_TICKS } };
  const routeOf = e => lay.routes.find(r => r.inserter === e.entity_number) || {};
  const armByLabel = label => { const e = L.entities.find(x => routeOf(x).label === label); if (!e) throw new Error('no arm ' + label); return e; };
  const combinator = (name, x, y, direction, behavior, what, extra = {}) => { const e = L.add(name, x, y, { direction, control_behavior: behavior }); roles.set(e.entity_number, { role: 'control', what, ...extra }); return e; };

  // ---- chambers read their contents; the first egg chamber of each lineage is enabled by its lineage's gate ----------------------------------------------
  for (const lin of lineages) for (const k of ['e1', 'e2', 'p']) {
    get(chambers[lin][k]).control_behavior = k === 'e1'
      ? { read_contents: true, include_in_crafting: false, circuit_enabled: true, circuit_condition: { first_signal: sig('signal-G'), comparator: '≥', constant: 1 } }
      : k === 'p' ? { read_contents: true, include_in_crafting: false, read_recipe_finished: true, recipe_finished_signal: sig('signal-F') }
      : { read_contents: true, include_in_crafting: false };
  }
  // global net on green, lineage nets on red
  const chain = [['A', 'e1', 'A', 'e2'], ['A', 'e2', 'A', 'p'], ['A', 'e1', 'B', 'e1'], ['B', 'e1', 'B', 'e2'], ['B', 'e2', 'B', 'p'], ['B', 'e2', 'C', 'p'], ['C', 'p', 'C', 'e2'], ['C', 'e2', 'C', 'e1']];
  for (const [la, ka, lb, kb] of chain) wire(chambers[la][ka], GREEN, chambers[lb][kb], GREEN);
  for (const lin of lineages) wire(chambers[lin].e1, RED, chambers[lin].e2, RED);   // the pack chamber has its own red net (starved or not)

  // ---- per lineage gate: signal-G while the lineage holds fewer than LINEAGE_GATE eggs, or during the keep-alive pulse (signal-K on the green net) ----
  const gatePos = { A: [176, 75], B: [187, 81], C: [175, 91] };
  m.gate = {};
  for (const lin of lineages) {
    const D = combinator('decider-combinator', gatePos[lin][0], gatePos[lin][1], lin === 'A' ? E : N, { decider_conditions: { conditions: [
      { first_signal: EGG, comparator: '<', constant: LINEAGE_GATE, first_signal_networks: only(true, false) },
      { first_signal: sig('signal-K'), comparator: '≥', constant: 1, compare_type: 'or', first_signal_networks: only(false, true) }], outputs: [{ signal: sig('signal-G'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } }, 'gate ' + lin, { lineage: lin });
    wire(D, IN_RED, chambers[lin].e1, RED); wire(D, OUT_RED, chambers[lin].e1, RED); wire(D, IN_GREEN, chambers[lin].e1, GREEN);
    // the return arm E2 -> E1 shares the gate
    const arm = armByLabel(`${lin}: E2 -> E1`);
    arm.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: EGG, comparator: '<', constant: RETURN_CAP } };
    wire(arm, RED, chambers[lin].e1, RED);
    m.gate[lin] = { decider: D.entity_number, returnArm: arm.entity_number, chambers: [chambers[lin].e1, chambers[lin].e2] };
  }
  m.cappedArms = 3;

  // ---- timer and keep-alive pulse ------------------------------------------------------------------------------------------------------------
  const A1 = combinator('arithmetic-combinator', 188, 90, N, { arithmetic_conditions: { first_signal: sig('signal-T'), second_constant: 1, operation: '+', output_signal: sig('signal-T') } }, 'timer clock');
  const D3 = combinator('decider-combinator', 189, 90, N, { decider_conditions: { conditions: [{ first_signal: sig('signal-T'), comparator: '≥', constant: PERIOD_TICKS, first_signal_networks: only(true, true) }], outputs: [{ signal: sig('signal-T'), copy_count_from_input: false, constant: -PERIOD_TICKS, networks: only(true, true) }] } }, 'timer reset');
  const D4 = combinator('decider-combinator', 190, 90, N, { decider_conditions: { conditions: [
    { first_signal: sig('signal-T'), comparator: '<', constant: PULSE_TICKS, first_signal_networks: only(true, true) },
    { first_signal: sig('signal-U'), comparator: '≥', constant: IDLE_TICKS, compare_type: 'and', first_signal_networks: only(true, true) }], outputs: [{ signal: sig('signal-K'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } }, 'keep-alive pulse');
  // pack idle clock: counts the ticks since a pack chamber last finished a craft (the gate lets the count back into the loop only while no craft finished)
  const AP = combinator('arithmetic-combinator', 189, 88, N, { arithmetic_conditions: { first_signal: sig('signal-U'), second_constant: 1, operation: '+', output_signal: sig('signal-U') } }, 'pack idle clock');
  const GP = combinator('decider-combinator', 190, 88, N, { decider_conditions: { conditions: [{ first_signal: sig('signal-F'), comparator: '<', constant: 1, first_signal_networks: only(false, true) }], outputs: [{ signal: sig('signal-U'), copy_count_from_input: true, networks: only(true, false) }] } }, 'pack idle gate');
  wire(A1, OUT_RED, A1, IN_RED); wire(A1, OUT_RED, D3, IN_RED); wire(D3, OUT_RED, A1, IN_RED); wire(A1, OUT_RED, D4, IN_RED);
  wire(D4, OUT_GREEN, chambers.C.p, GREEN);                                  // the pulse joins the global net
  wire(D4, IN_RED, AP, OUT_RED); wire(GP, IN_RED, AP, OUT_RED); wire(GP, OUT_RED, AP, IN_RED);   // pack idle clock U shares the timer's red net with T
  wire(GP, IN_GREEN, chambers.C.p, GREEN);                                   // and sees the craft pulses of the pack chambers on the eggs net
  m.timer = { clock: A1.entity_number, reset: D3.entity_number, pulse: D4.entity_number, packIdleClock: AP.entity_number, packIdleGate: GP.entity_number };

  // ---- pack arms: only while the pack chamber holds a bioflux --------------------------------------------------------------------------------------------------
  m.packLogic = {};
  for (const lin of lineages) {
    const arm = armByLabel(`${lin}: E2 -> P`);
    arm.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: item('bioflux'), comparator: '≥', constant: 1 } };
    wire(arm, RED, chambers[lin].p, RED);
    m.packLogic[lin] = { arm: arm.entity_number };
  }

  // ---- pack chests: overflow arm and 80% flag ---------------------------------------------------------------------------------------------------
  const pkPos = { A: [182, 79], B: [191, 87], C: [187, 92] };
  m.packChests = {};
  for (const lin of lineages) {
    const chest = get(ids.crates['PK_' + lin]), arm = L.entities.find(x => routeOf(x).overflow && routeOf(x).lineage === lin);
    arm.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: PACKITEM, comparator: '≥', constant: PK_FULL } };
    wire(chest, RED, arm, RED);
    const D = combinator('decider-combinator', pkPos[lin][0], pkPos[lin][1], N, { decider_conditions: { conditions: [{ first_signal: PACKITEM, comparator: '≥', constant: PK_ALARM, first_signal_networks: only(true, true) }], outputs: [{ signal: sig('signal-Q'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } }, 'pack chest 80% ' + lin, { lineage: lin });
    wire(D, IN_RED, chest, RED); wire(D, OUT_GREEN, chambers[lin].p, GREEN);
    m.packChests[lin] = { chest: chest.entity_number, overflowArm: arm.entity_number, flag: D.entity_number };
  }

  // ---- burner ---------------------------------------------------------------------------------------------------------------------------------------
  const burnerArm = get(ids.burnerArm);
  burnerArm.control_behavior = { circuit_enabled: true, circuit_condition: { first_signal: sig('signal-B'), comparator: '≥', constant: 1 } };
  const DB = combinator('decider-combinator', 178, 75, E, { decider_conditions: { conditions: [
    { first_signal: EGG, comparator: '≥', constant: BURN_ABOVE, first_signal_networks: only(false, true) },
    { first_signal: EGG, comparator: '>', constant: 2, compare_type: 'and', first_signal_networks: only(true, false) }], outputs: [{ signal: sig('signal-B'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } }, 'burner');
  wire(DB, IN_RED, chambers.A.e1, RED); wire(DB, IN_GREEN, chambers.A.e1, GREEN); wire(DB, OUT_RED, burnerArm, RED);
  m.burner = { decider: DB.entity_number, arm: burnerArm.entity_number };

  // ---- alarm ------------------------------------------------------------------------------------------------------------------------------------------
  const tank = get(ids.tank);
  const DL = combinator('decider-combinator', 191, 89, N, { decider_conditions: { conditions: [
    { first_signal: item('nutrients'), comparator: '<', constant: NUTRIENT_SHORT, first_signal_networks: only(false, true) },
    { first_signal: { type: 'fluid', name: 'water' }, comparator: '<', constant: WATER_LOW, compare_type: 'or', first_signal_networks: only(true, false) }], outputs: [{ signal: sig('signal-L'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } }, 'lack');
  const AT = combinator('arithmetic-combinator', 192, 89, N, { arithmetic_conditions: { first_signal: sig('signal-T'), second_constant: 1, operation: '+', output_signal: sig('signal-T') } }, 'alarm clock');
  const DG = combinator('decider-combinator', 193, 89, N, { decider_conditions: { conditions: [{ first_signal: sig('signal-L'), comparator: '≥', constant: 1, first_signal_networks: only(true, true) }], outputs: [{ signal: sig('signal-T'), copy_count_from_input: true, networks: only(true, true) }] } }, 'alarm gate');
  const DA = combinator('decider-combinator', 192, 91, N, { decider_conditions: { conditions: [
    { first_signal: sig('signal-T'), comparator: '≥', constant: ALARM_TICKS, first_signal_networks: only(true, false) },
    { first_signal: EGG, comparator: '≤', constant: 1, compare_type: 'or', first_signal_networks: only(false, true) },
    { first_signal: sig('signal-Q'), comparator: '≥', constant: 1, compare_type: 'or', first_signal_networks: only(false, true) }], outputs: [{ signal: sig('signal-A'), copy_count_from_input: false, constant: 1, networks: only(true, true) }] } }, 'alarm');
  wire(DL, IN_GREEN, chambers.B.p, GREEN); wire(DL, IN_RED, tank, RED);
  wire(DL, OUT_RED, DG, IN_RED); wire(AT, OUT_RED, DG, IN_RED); wire(AT, OUT_RED, DA, IN_RED);   // lack and clock on one red net
  wire(DG, OUT_RED, AT, IN_RED); wire(DA, IN_GREEN, chambers.B.p, GREEN);
  const speaker = L.add('programmable-speaker', 193, 91, { control_behavior: { circuit_condition: { first_signal: sig('signal-A'), comparator: '≥', constant: 1 }, circuit_parameters: { signal_value_is_pitch: false, stop_playing_sounds: false, instrument_id: 0, note_id: 12 } }, parameters: { playback_volume: 1, playback_globally: false, allow_polyphony: false }, alert_parameters: { show_alert: true, show_on_map: false, icon_signal_id: sig('signal-A'), alert_message: 'Egg cell alarm: no egg, nutrients, water or a full pack chest' } });
  const panel = L.add('display-panel', 193, 92, { text: 'EGG CELL ALARM', always_show: true, icon: sig('signal-A'), control_behavior: { parameters: [{ condition: { first_signal: sig('signal-A'), comparator: '≥', constant: 1 }, text: 'ALARM: eggs, nutrients, water or pack chest', icon: sig('signal-A') }] } });
  roles.set(speaker.entity_number, { role: 'alarm' }); roles.set(panel.entity_number, { role: 'alarm' });
  wire(DA, OUT_RED, speaker, RED); wire(DA, OUT_RED, panel, RED);
  m.alarm = { lack: DL.entity_number, clock: AT.entity_number, gate: DG.entity_number, alarm: DA.entity_number, speaker: speaker.entity_number, panel: panel.entity_number };
  m.nets = { eggs: 'green wires through all nine chambers (the keep-alive pulse and the 80% flags ride on it)', lineage: 'red wires inside each lineage (the gate rides on it)' };

  // ---- display panels: power entry, water barrels, the three pack chests ---------------------------------------------------------------------------------------------
  const panelAt = (x, y, text, name) => L.panel(x, y, text, name).entity_number;
  const pk = lin => get(ids.crates['PK_' + lin]);
  ids.panels = {
    power: panelAt(175, 75, 'POWER: connect substation', 'substation'),
    water: panelAt(187, 75, `IN: water-barrel ${f1(z.perMinute.waterBarrels)}/min (3 steel chests)`, 'water-barrel'),
    packA: panelAt(182, 77, `OUT: agricultural-science-pack ${f1(z.perChamber.pack.packs)}/min (PK_A)`, 'agricultural-science-pack'),
    packB: panelAt(187, 87, `OUT: agricultural-science-pack ${f1(z.perChamber.pack.packs)}/min (PK_B)`, 'agricultural-science-pack'),
    packC: panelAt(187, 91, `OUT: agricultural-science-pack ${f1(z.perChamber.pack.packs)}/min (PK_C)`, 'agricultural-science-pack'),
  };
  void pk;
  return { manifest: m };
}
