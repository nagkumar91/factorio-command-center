-- Native harness of the agricultural pack line blueprint. One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. Supply only the declared entrance (items put on the bioflux entrance belt) and outside
-- power (one energy interface on an outside substation wired to the declared power connection). The three pack chambers and six egg chambers that
-- stand beside it in the egg cell are stand-ins: the chambers are kept stocked with eggs (put straight into the chamber, never onto this blueprint, and
-- taken out again whenever a chamber cannot craft) and with nutrients as fuel; nothing else is supplied. Take only from the declared exit: packs are
-- removed from the chest (the stand-in for the lab robots) at the rate a phase says. A phase may also set the chest to a given number of packs.
-- Per phase: what the entrance took, what reached the chest, what each chamber crafted, status shares, what stands on the belts, in the chambers and
-- in the inserters, whether the alarm lamp is lit, and whether any item other than the line's own ever stood on any entity of the blueprint.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600
local PACK, FLUX, EGG = 'agricultural-science-pack', 'bioflux', 'pentapod-egg'

local function require_ok(ok, message) if not ok then error('PACK_LINE: ' .. message) end end
local function record(t, name, passed, detail)
  t.checks[#t.checks + 1] = {name = name, passed = not not passed, detail = detail}
  if not passed then t.failures[#t.failures + 1] = name end
end
local status_names = {}
for n, v in pairs(defines.entity_status) do status_names[v] = n end
local function status_name(e) return status_names[e.status] or tostring(e.status) end
local function contains(entity, position)
  if not entity then return false end
  local b = entity.selection_box
  return position.x > b.left_top.x and position.x < b.right_bottom.x and position.y > b.left_top.y and position.y < b.right_bottom.y
end
local function place_key(name, x, y) return string.format('%s@%.1f,%.1f', name, x, y) end
local function live(t, id) local e = t.entities[id]; if e and e.valid then return e end end
local function contents_map(inv)
  local out = {}
  for _, c in pairs(inv.get_contents()) do out[c.name] = (out[c.name] or 0) + c.count end
  return out
end
local function add_into(into, map) for k, v in pairs(map) do into[k] = (into[k] or 0) + v end end
local function belt_items(belt)
  local out = {}
  for lane = 1, belt.get_max_transport_line_index() do add_into(out, contents_map(belt.get_transport_line(lane))) end
  return out
end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
  t.powerOn = on
end
local function fixture(t, name, position, extra)
  local args = {name = name, position = position, force = t.force}
  if extra then for k, v in pairs(extra) do args[k] = v end end
  local e = t.surface.create_entity(args)
  require_ok(e, 'fixture placement ' .. name .. ' at ' .. position[1] .. ',' .. position[2]); t.fixtures[#t.fixtures + 1] = e; return e
end
local function register(t, number, e)
  t.entities[number] = e
  if number == M.power.entry then
    local externalCopper = t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true)
    local entryCopper = e.get_wire_connector(defines.wire_connector_id.pole_copper, true)
    if not externalCopper.is_connected_to(entryCopper) then externalCopper.connect_to(entryCopper) end
    require_ok(externalCopper.is_connected_to(entryCopper), 'external power wire')
  end
end
local function chest_inventory(t) local c = live(t, t.outputs[1].port.entity); return c and c.get_inventory(defines.inventory.chest) end
local function chest_count(t) local inv = chest_inventory(t); return inv and inv.get_item_count(PACK) or 0 end
local function set_chest(t, n)
  local inv = chest_inventory(t)
  local have = inv.get_item_count(PACK)
  if n > have then
    local need = n - have
    while need > 0 do local put = inv.insert{name = PACK, count = math.min(need, 200)}; if put == 0 then break end; need = need - put; t.preloaded = t.preloaded + put end
  elseif n < have then t.removedByHand = t.removedByHand + inv.remove{name = PACK, count = have - n} end
  t.lastLevel = inv.get_item_count(PACK)
end

local function alarm_reading(t)
  local lamp = live(t, M.alarm.lamp)
  local net = lamp.get_circuit_network(defines.wire_connector_id.circuit_red)
  local count = net and net.get_signal{type = 'item', name = PACK} or nil
  return {status = status_name(lamp), signal = count, lit = lamp.status == defines.entity_status.working}
end

-- Everything stands: the import checks.
local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name ~= 'display-panel' and spec.name ~= 'substation' and spec.name ~= 'small-lamp' and spec.name ~= 'passive-provider-chest' then
      if e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
    end
    if spec.name == 'fast-underground-belt' then
      record(t, 'underground belt type and partner as published #' .. spec.entity_number, e.belt_to_ground_type == spec.type, {type = e.belt_to_ground_type, want = spec.type})
    end
    if spec.name == 'display-panel' then record(t, 'display panel visible #' .. spec.entity_number, e.display_panel_always_show and e.display_panel_text == spec.text) end
    if spec.name == 'fast-inserter' then
      local want, got, same = spec.filters or {}, {}, true
      for i = 1, 5 do local f = e.get_filter(i); got[#got + 1] = f and f.name or nil end
      if #got ~= #want then same = false end
      for i, name in ipairs(want) do if got[i] ~= name then same = false end end
      if #want > 0 and not e.use_filters then same = false end
      record(t, 'inserter filter as published #' .. spec.entity_number, same, {filters = got})
    end
  end
  record(t, 'every entity imported at its exact position, direction and filter', exact, {entities = count})
  local found = #surface.find_entities_filtered{force = force} - #t.fixtures
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found, blueprint = #T.entities})
  for _, s in ipairs(M.standIns) do
    local e = t.chambers[s.id]
    record(t, 'stand-in pack chamber ' .. s.id .. ' as the egg cell makes it: recipe, four productivity module 2, speed 1.2, productivity 1.74x', e.get_recipe() and e.get_recipe().name == PACK and math.abs(e.crafting_speed - T.chamber.speed) < 1e-9 and math.abs(e.productivity_bonus - T.chamber.productivity) < 1e-9, {speed = e.crafting_speed, bonus = e.productivity_bonus})
  end
  record(t, 'recipe enabled by the researched closure alone ' .. PACK, force.recipes[PACK].enabled)
  local proto, expected = prototypes.recipe[PACK], T.recipePrototype
  record(t, 'runtime pack recipe matches the pin: 1 bioflux + 1 egg in, 1 pack out, 4 s', #proto.ingredients == 2 and proto.energy == expected.energy and #proto.products == 1 and proto.products[1].name == PACK and proto.products[1].amount == 1)
  record(t, 'inserter capacity bonus is zero for this force', force.inserter_stack_size_bonus == 0)
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local function side(spec, position)
      if spec.standIn then return contains(t.chambers[spec.standIn], position) end
      if spec.chest then return contains(t.entities[spec.chest], position) end
      for _, id in ipairs(spec.belts) do if contains(t.entities[id], position) then return true end end
      return false
    end
    record(t, r.label .. ' #' .. r.inserter, side(r.pickup, a.pickup_position) and side(r.drop, a.drop_position))
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  local chest, lamp = t.entities[M.alarm.chest], t.entities[M.alarm.lamp]
  local cb = lamp.get_control_behavior()
  local cond = cb and cb.circuit_condition
  record(t, 'alarm lamp as published: wired to the chest, lit by the pack count above 7,679', cond and cond.first_signal and cond.first_signal.name == PACK and cond.comparator == '>' and cond.constant == M.alarm.above and lamp.get_wire_connector(defines.wire_connector_id.circuit_red, true).is_connected_to(chest.get_wire_connector(defines.wire_connector_id.circuit_red, true)), {condition = cond})
  record(t, 'the chest holds 48 slots of 200 packs', chest.get_inventory(defines.inventory.chest).get_bar() ~= nil and #chest.get_inventory(defines.inventory.chest) == 48 and prototypes.item[PACK].stack_size == 200)
  record(t, 'the chest is a passive provider chest', chest.prototype.logistic_mode == 'passive-provider')
  -- The chambers burn nutrients; bioflux and eggs cannot go in a fuel slot.
  local fuel = t.chambers[M.standIns[1].id].get_fuel_inventory()
  record(t, 'the chamber fuel slot takes nutrients but neither bioflux nor eggs', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = FLUX, count = 1} and not fuel.can_insert{name = EGG, count = 1})
end

script.on_init(function()
  require_ok(script.active_mods.base == T.gameVersion, 'wrong game version')
  for name, version in pairs(T.activeMods) do require_ok(script.active_mods[name] == version, 'mod mismatch: ' .. name) end
  local surface = game.planets.gleba.create_surface({width = 192, height = 128, seed = P.seed})
  require_ok(surface.planet and surface.planet.name == 'gleba', 'not a Gleba surface')
  surface.request_to_generate_chunks({0, 0}, 4); surface.force_generate_chunk_requests()
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local tiles = {}
  for x = -80, 79 do for y = -56, 55 do tiles[#tiles + 1] = {name = 'midland-turquoise-bark', position = {x, y}} end end
  surface.set_tiles(tiles)
  local force = game.create_force('pack-line-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, inputs = {}, outputs = {}, phaseData = {}, fixtures = {}, routes = {}, chambers = {}, chamberList = {}, results = {}, phase = 1, phaseStart = 0,
    fedTotal = 0, preloaded = 0, removedByHand = 0, removedTotal = 0, lastLevel = 0, eggsPutIn = 0, foreignTotal = 0, foreignFirst = {}, tickLog = {}}
  record(t, 'surface is the Gleba planet with its own surface properties', surface.get_property('pressure') == 2000, {pressure = surface.get_property('pressure')})
  local inventory = game.create_inventory(1)
  inventory[1].set_stack{name = 'blueprint'}
  require_ok(inventory[1].import_stack(T.blueprint) == 0, 'exact blueprint import')
  local ghosts = inventory[1].build_blueprint{surface = surface, force = force, position = {0, 0}, build_mode = defines.build_mode.forced}
  require_ok(#ghosts == #T.entities, 'blueprint ghost count ' .. #ghosts .. ' expected ' .. #T.entities)
  inventory.destroy()
  local gx, gy, sx, sy = math.huge, math.huge, math.huge, math.huge
  for _, g in pairs(ghosts) do gx = math.min(gx, g.position.x); gy = math.min(gy, g.position.y) end
  for _, spec in ipairs(T.entities) do sx = math.min(sx, spec.position.x); sy = math.min(sy, spec.position.y) end
  local dx, dy = gx - sx, gy - sy
  t.offset = {x = dx, y = dy}
  local byPlace, ghostOf, unplaced = {}, {}, {}
  for _, g in pairs(ghosts) do byPlace[place_key(g.ghost_name, g.position.x - dx, g.position.y - dy)] = g end
  for _, spec in ipairs(T.entities) do
    local g = byPlace[place_key(spec.name, spec.position.x, spec.position.y)]
    if g then ghostOf[spec.entity_number] = g else unplaced[#unplaced + 1] = spec.entity_number end
  end
  record(t, 'every ghost lies where the blueprint puts it', #unplaced == 0, unplaced)
  require_ok(#unplaced == 0, 'ghosts not where expected ' .. helpers.table_to_json(unplaced))
  t.externalPole = fixture(t, 'substation', {M.power.externalPole.x + dx, M.power.externalPole.y + dy})
  t.power = fixture(t, 'electric-energy-interface', {M.power.externalPole.x + dx - 3, M.power.externalPole.y + dy})
  set_power(t, true)
  -- the egg cell's chambers beside the blueprint: the three pack chambers it meets, and the six egg chambers (obstacles, idle)
  for _, s in ipairs(M.standIns) do
    local e = fixture(t, 'biochamber', {s.center.x + dx, s.center.y + dy})
    e.set_recipe(PACK)
    local mods = e.get_module_inventory()
    mods.insert{name = T.chamber.module, count = T.chamber.modules}
    t.chambers[s.id] = e; t.chamberList[#t.chamberList + 1] = {id = s.id, entity = e, feed = s.feed, out = s.out}
  end
  for _, o in ipairs(T.obstacles) do fixture(t, 'biochamber', {o.x + dx, o.y + dy}) end
  for _, port in ipairs(M.inputs) do t.inputs[#t.inputs + 1] = {port = port, id = port.id, item = port.item, credit = 0, lane = 0} end
  for _, port in ipairs(M.outputs) do t.outputs[#t.outputs + 1] = {port = port, id = port.id, item = port.item, carry = 0} end
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival')
    register(t, spec.entity_number, entity)
  end
  after_build(t)
end)

local function feed(t, in_, mode, ph)
  if mode == 'none' then return end
  local belt = live(t, in_.port.entity)
  if not belt then return end
  local added = 0
  if mode == 'generous' then
    for lane = 1, 2 do for _ = 1, 2 do if belt.get_transport_line(lane).insert_at_back{name = in_.item, count = 1} then added = added + 1 end end end
  else
    in_.credit = math.min(8, in_.credit + mode / PER_MINUTE)
    while in_.credit >= 1 do
      local lane = in_.lane % 2 + 1
      local ok = belt.get_transport_line(lane).insert_at_back{name = in_.item, count = 1}
      if not ok then lane = lane % 2 + 1; ok = belt.get_transport_line(lane).insert_at_back{name = in_.item, count = 1} end
      if not ok then break end
      in_.lane = lane; in_.credit = in_.credit - 1; added = added + 1
    end
  end
  ph.fed[in_.id] = (ph.fed[in_.id] or 0) + added
  t.fedTotal = t.fedTotal + added
end

-- The chest is the exit: packs are removed at the phase's rate (the lab robots); what reaches the chest is level change plus what was removed.
local function drain(t, out, mode, tick, ph)
  local chest = live(t, out.port.entity)
  if not chest then return end
  local inv = chest.get_inventory(defines.inventory.chest)
  local removed = 0
  if mode ~= 'none' and tick % 4 == 0 then
    local want
    if mode ~= 'all' then out.carry = math.min(8, out.carry + mode * 4 / PER_MINUTE); want = math.floor(out.carry) end
    local have = inv.get_item_count(PACK)
    local n = want and math.min(have, want) or have
    if n > 0 then removed = inv.remove{name = PACK, count = n} end
    if want then out.carry = out.carry - removed end
  end
  local level = inv.get_item_count(PACK)
  local arrived = level - t.lastLevel + removed
  t.lastLevel = level
  t.removedTotal = t.removedTotal + removed
  ph.removed[out.id] = (ph.removed[out.id] or 0) + removed
  ph.arrived[out.id] = (ph.arrived[out.id] or 0) + arrived
  ph.arrivedSecond[out.id] = (ph.arrivedSecond[out.id] or 0) + arrived
  ph.chestMax = math.max(ph.chestMax or 0, level)
end

-- Stand-in chambers: nutrients as fuel always. Eggs reach a chamber the way its lineage supplies them: at the lineage's net egg rate (a phase may say
-- 'plenty' for no limit), and only while the chamber can craft (an egg left in a stalled chamber would hatch in 15 minutes).
local function tend_chambers(t, tick, eggs)
  if tick % 10 ~= 0 then return end
  for _, c in ipairs(t.chamberList) do
    local e = c.entity
    local fuel = e.get_fuel_inventory()
    if fuel.get_item_count('nutrients') < 10 then fuel.insert{name = 'nutrients', count = 10 - fuel.get_item_count('nutrients')} end
    if eggs ~= 'plenty' then c.credit = math.min(2, (c.credit or 0) + eggs * 10 / PER_MINUTE) end
    local inv = e.get_inventory(defines.inventory.crafter_input)
    local have, flux = inv.get_item_count(EGG), inv.get_item_count(FLUX)
    local blocked = e.status == defines.entity_status.full_output
    if blocked or (flux == 0 and not e.is_crafting()) then
      if have > 0 then inv.remove{name = EGG, count = have}; if eggs ~= 'plenty' then c.credit = math.min(2, (c.credit or 0) + have) end end
    elseif eggs == 'plenty' then
      if have < 2 then t.eggsPutIn = t.eggsPutIn + inv.insert{name = EGG, count = 2 - have} end
    elseif have < 2 and (c.credit or 0) >= 1 then
      local put = inv.insert{name = EGG, count = 1}
      c.credit = c.credit - put; t.eggsPutIn = t.eggsPutIn + put
    end
  end
end

local function snapshot_crafts(t)
  local s = {}
  for _, c in ipairs(t.chamberList) do s[c.id] = c.entity.products_finished end
  return s
end
local function stats(t) return t.force.get_item_production_statistics(t.surface) end

-- What stands on the belts, in the chambers' slots and in the inserters' hands right now.
local function holdings(t)
  local h = {chambers = {}, biofluxLineItems = {}, collectorItems = {}, hands = {}}
  for _, c in ipairs(t.chamberList) do
    h.chambers[c.id] = {input = contents_map(c.entity.get_inventory(defines.inventory.crafter_input)), output = contents_map(c.entity.get_output_inventory()), fuel = contents_map(c.entity.get_fuel_inventory()), status = status_name(c.entity)}
  end
  for _, id in ipairs(M.beltOrder.bioflux) do local b = live(t, id); if b then add_into(h.biofluxLineItems, belt_items(b)) end end
  for _, id in ipairs(M.beltOrder.collector) do local b = live(t, id); if b then add_into(h.collectorItems, belt_items(b)) end end
  for _, r in ipairs(M.routes) do
    local a = live(t, r.inserter)
    if a and a.held_stack and a.held_stack.valid_for_read then h.hands[#h.hands + 1] = {inserter = r.inserter, item = a.held_stack.name, count = a.held_stack.count} end
  end
  h.chestItems = contents_map(chest_inventory(t))
  local inv, maxSpoil, spoilStacks = chest_inventory(t), 0, {}
  for i = 1, #inv do local st = inv[i]; if st.valid_for_read then if st.spoil_percent and st.spoil_percent > maxSpoil then maxSpoil = st.spoil_percent end; if st.name == 'spoilage' then spoilStacks[#spoilStacks + 1] = i end end end
  h.chestMaxSpoilPercent = maxSpoil; h.chestSpoilageSlots = spoilStacks
  return h
end

-- Cumulative bookkeeping: every bioflux put on the entrance is consumed, on a belt, in a chamber, in a hand or mid-craft; every pack made is in the chest,
-- was taken out, or stands on the collector, in a hand or in a chamber's output.
local function conservation(t)
  local h = holdings(t)
  local flux, outputs = 0, 0
  for _, c in ipairs(t.chamberList) do
    flux = flux + (h.chambers[c.id].input[FLUX] or 0); outputs = outputs + (h.chambers[c.id].output[PACK] or 0)
  end
  local handFlux, handPacks = 0, 0
  for _, hd in ipairs(h.hands) do if hd.item == FLUX then handFlux = handFlux + hd.count elseif hd.item == PACK then handPacks = handPacks + hd.count end end
  local consumed = stats(t).get_output_count(FLUX)
  local fluxUnaccounted = t.fedTotal - (consumed + flux + handFlux + (h.biofluxLineItems[FLUX] or 0))
  local produced = stats(t).get_input_count(PACK)
  local level = chest_count(t)
  local packsUnaccounted = produced - ((level - t.preloaded) + t.removedTotal + t.removedByHand + (h.collectorItems[PACK] or 0) + handPacks + outputs)
  return {biofluxFed = t.fedTotal, biofluxConsumed = consumed, biofluxOnLine = h.biofluxLineItems[FLUX] or 0, biofluxInChambers = flux, biofluxInHands = handFlux, biofluxUnaccounted = fluxUnaccounted,
    packsProduced = produced, packsInChest = level, packsPreloaded = t.preloaded, packsTakenOut = t.removedTotal + t.removedByHand, packsOnCollector = h.collectorItems[PACK] or 0, packsInHands = handPacks, packsInChamberOutputs = outputs, packsUnaccounted = packsUnaccounted}
end

-- Foreign items: bioflux belts carry bioflux only; the collector and the chest packs (and packs' spoilage); no egg anywhere on the blueprint.
local function scan_foreign(t, ph, rel)
  local function note(where, item, count)
    t.foreignTotal = t.foreignTotal + count
    ph.foreign[#ph.foreign + 1] = {where = where, item = item, count = count, second = math.floor(rel / 60)}
    if #t.foreignFirst < 5 then t.foreignFirst[#t.foreignFirst + 1] = ph.foreign[#ph.foreign] end
  end
  for _, id in ipairs(M.beltOrder.bioflux) do local b = live(t, id); if b then for item, n in pairs(belt_items(b)) do if item ~= FLUX then note('bioflux line #' .. id, item, n) end end end end
  for _, id in ipairs(M.beltOrder.collector) do local b = live(t, id); if b then for item, n in pairs(belt_items(b)) do if item ~= PACK and item ~= 'spoilage' then note('collector #' .. id, item, n) end end end end
  for item, n in pairs(contents_map(chest_inventory(t))) do if item ~= PACK and item ~= 'spoilage' then note('chest', item, n) end end
  for _, r in ipairs(M.routes) do
    local a = live(t, r.inserter)
    if a and a.held_stack and a.held_stack.valid_for_read then
      local name = a.held_stack.name
      local ok = (r.kind == 'feed' and name == FLUX) or (r.kind ~= 'feed' and (name == PACK or name == 'spoilage'))
      if not ok then note('inserter #' .. r.inserter, name, a.held_stack.count) end
    end
  end
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, fed = {}, arrived = {}, removed = {}, arrivedSecond = {}, foreign = {}, status = {}, minutes = {}, seconds = {}, craftsAtStart = snapshot_crafts(t), consumedAtStart = stats(t).get_output_count(FLUX), eggsAtStart = t.eggsPutIn, lastCraftSecond = 0, craftsSeen = 0}
  for _, out in ipairs(t.outputs) do ph.seconds[out.id] = {} end
  local wantPower = spec.power ~= false
  if t.powerOn ~= wantPower then set_power(t, wantPower) end
  if spec.chestSet then set_chest(t, spec.chestSet) end
  ph.chestStart = chest_count(t)
  t.phaseData[index] = ph
  return ph
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, draw = spec.draw, fedPerMinute = {}, arrivedPerMinute = {}, removedPerMinute = {}, consumedPerMinute = {}, perMinute = ph.minutes, chambers = {}, foreign = ph.foreign, holdingsAtEnd = holdings(t), eggsPutIn = t.eggsPutIn - ph.eggsAtStart}
  for _, in_ in ipairs(t.inputs) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.fed[in_.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.fed[in_.id] or 0) end end
    out.fedPerMinute[in_.id] = {phase = total / minutes, measured = w / window}
    out.consumedPerMinute[in_.id] = (stats(t).get_output_count(FLUX) - ph.consumedAtStart) / minutes
  end
  for _, o in ipairs(t.outputs) do
    local total, w, rm = 0, 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.arrived[o.id] or 0); rm = rm + (row.removed[o.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.arrived[o.id] or 0) end end
    out.arrivedPerMinute[o.id] = {phase = total / minutes, measured = w / window, total = total}
    out.removedPerMinute[o.id] = {phase = rm / minutes, total = rm}
  end
  local levelAtFrom = ph.levelAtFrom or ph.chestStart
  out.chest = {start = ph.chestStart, startOfWindow = levelAtFrom, ['end'] = chest_count(t), changeOverWindow = chest_count(t) - levelAtFrom, max = ph.chestMax}
  for _, c in ipairs(t.chamberList) do
    local finished = c.entity.products_finished
    local made = finished - ph.craftsAtStart[c.id]
    local tail = finished - (ph.craftsTail and ph.craftsTail[c.id] or ph.craftsAtStart[c.id])
    local atFrom = ph.craftsAtFrom and ph.craftsAtFrom[c.id] or ph.craftsAtStart[c.id]
    local inWindow = finished - atFrom
    -- products_finished counts every pack made, the productivity bonus included
    out.chambers[#out.chambers + 1] = {id = c.id, products = made, packsPerMinute = inWindow / window, craftsPerMinute = inWindow / window / (1 + c.entity.productivity_bonus), productsInLastMinutes = tail, statusSamples = ph.status[c.id] or {}, statusAtEnd = status_name(c.entity)}
  end
  out.secondsToStall = ph.lastCraftSecond
  out.alarmAtEnd = alarm_reading(t)
  out.wrigglers = t.surface.count_entities_filtered{type = 'unit'}
  out.conservation = conservation(t)
  local ex = spec.expect or {}
  for id, floor in pairs(ex.minArrived or {}) do
    local got = out.arrivedPerMinute[id] and out.arrivedPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' packs reach the chest at least ' .. floor .. ' per minute', got >= floor - 1e-9, {measured = got, floor = floor})
  end
  for id, ceiling in pairs(ex.maxArrived or {}) do
    local got = out.arrivedPerMinute[id] and out.arrivedPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' packs reach the chest at most ' .. ceiling .. ' per minute', got <= ceiling + 1e-9, {measured = got, ceiling = ceiling})
  end
  for id, r in pairs(ex.fedRange or {}) do
    local got = out.fedPerMinute[id] and out.fedPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' bioflux taken between ' .. r.min .. ' and ' .. r.max .. ' per minute', got >= r.min and got <= r.max, {measured = got})
  end
  if ex.minCraftsEach then
    local low = {}
    for _, c in ipairs(out.chambers) do if c.craftsPerMinute < ex.minCraftsEach - 1e-9 then low[#low + 1] = {chamber = c.id, craftsPerMinute = c.craftsPerMinute} end end
    record(t, spec.name .. ': every pack chamber crafts at least ' .. ex.minCraftsEach .. ' a minute (90% of its share)', #low == 0, low)
  end
  if ex.chestFlat then record(t, spec.name .. ': the chest level changes by at most ' .. ex.chestFlat .. ' packs over the window', math.abs(out.chest.changeOverWindow) <= ex.chestFlat, {change = out.chest.changeOverWindow}) end
  if ex.chestAtLeast then record(t, spec.name .. ': the chest holds at least ' .. ex.chestAtLeast .. ' packs at the end', out.chest['end'] >= ex.chestAtLeast, {chest = out.chest['end']}) end
  if ex.chestAtMost then record(t, spec.name .. ': the chest never holds more than ' .. ex.chestAtMost .. ' packs', out.chest.max <= ex.chestAtMost and out.chest['end'] <= ex.chestAtMost, {max = out.chest.max}) end
  if ex.alarm then record(t, spec.name .. ': alarm lamp ' .. ex.alarm, out.alarmAtEnd.lit == (ex.alarm == 'on'), out.alarmAtEnd) end
  record(t, spec.name .. ': no item but the line\'s own ever stood on any entity of the blueprint (no egg, no spoilage but packs\')', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign})
  record(t, spec.name .. ': no wriggler hatched', out.wrigglers == 0, {wrigglers = out.wrigglers})
  if ex.conserved then
    local c = out.conservation
    record(t, spec.name .. ': nothing lost: every bioflux fed and every pack made is accounted for', c.biofluxUnaccounted == 0 and c.packsUnaccounted == 0, c)
  end
  if ex.stopped then
    local still = {}
    for _, c in ipairs(out.chambers) do if c.productsInLastMinutes > 0 then still[#still + 1] = {chamber = c.id, crafts = c.productsInLastMinutes} end end
    record(t, spec.name .. ': no pack chamber crafted in the last ' .. ex.stopped .. ' minutes', #still == 0, still)
  end
  if ex.allChambersCraft then
    local idle = {}
    for _, c in ipairs(out.chambers) do if c.products <= 0 then idle[#idle + 1] = c.id end end
    record(t, spec.name .. ': every chamber crafted', #idle == 0, idle)
  end
  if ex.recoverTo then
    out.recovery = {}
    local span = ex.recoverTo.windowSeconds or 60
    for id, target in pairs(ex.recoverTo.targets) do
      local seconds = ph.seconds[id] or {}
      local reached
      for s = span, #seconds do
        local sum = 0
        for k = s - span + 1, s do sum = sum + seconds[k] end
        if sum >= target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
      end
      out.recovery[id] = {target = target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span}
      record(t, spec.name .. ': ' .. id .. ' packs back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. target .. ' within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
    end
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description}, protocol = P, phases = t.results, routeEvidence = t.routes,
    surface = {name = t.surface.name, pressure = t.surface.get_property('pressure'), gravity = t.surface.get_property('gravity')},
    blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure,
    conservation = conservation(t), foreignTotal = t.foreignTotal, foreignFirst = t.foreignFirst, eggsPutIn = t.eggsPutIn}
  helpers.write_file('pack-line/native-report.json', helpers.table_to_json(report), false)
  log('PACK_LINE_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('PACK_LINE_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  tend_chambers(t, tick, spec.eggs or T.eggsPerMinute)
  for _, in_ in ipairs(t.inputs) do feed(t, in_, spec.feed[in_.id] or 'none', ph) end
  for _, out in ipairs(t.outputs) do drain(t, out, spec.draw[out.id] or 'none', tick, ph) end
  if rel == (spec.measureFrom or 0) then ph.levelAtFrom = chest_count(t); ph.craftsAtFrom = snapshot_crafts(t) end
  if rel % 60 == 0 then
    local sum = 0
    for _, c in ipairs(t.chamberList) do sum = sum + c.entity.products_finished end
    if sum > ph.craftsSeen then ph.lastCraftSecond = rel / 60; ph.craftsSeen = sum end
    for _, out in ipairs(t.outputs) do local s = ph.seconds[out.id]; s[#s + 1] = ph.arrivedSecond[out.id] or 0 end
    for _, c in ipairs(t.chamberList) do local name = status_name(c.entity); local s = ph.status[c.id] or {}; s[name] = (s[name] or 0) + 1; ph.status[c.id] = s end
    ph.arrivedSecond = {}
    scan_foreign(t, ph, rel)
    if rel % PER_MINUTE == 0 then
      local row = {fed = {}, arrived = {}, removed = {}}
      for id, v in pairs(ph.fed) do row.fed[id] = v - (ph.lastFed and ph.lastFed[id] or 0) end
      for id, v in pairs(ph.arrived) do row.arrived[id] = v - (ph.lastArrived and ph.lastArrived[id] or 0) end
      for id, v in pairs(ph.removed) do row.removed[id] = v - (ph.lastRemoved and ph.lastRemoved[id] or 0) end
      ph.minutes[#ph.minutes + 1] = row
      ph.lastFed, ph.lastArrived, ph.lastRemoved = {}, {}, {}
      for id, v in pairs(ph.fed) do ph.lastFed[id] = v end
      for id, v in pairs(ph.arrived) do ph.lastArrived[id] = v end
      for id, v in pairs(ph.removed) do ph.lastRemoved[id] = v end
    end
  end
  local tailMinutes = spec.expect and spec.expect.stopped
  if tailMinutes and rel == spec.ticks - tailMinutes * PER_MINUTE then ph.craftsTail = snapshot_crafts(t) end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
