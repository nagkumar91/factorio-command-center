-- Native harness of the revision-6 nutrients blueprint (agricultural loop, brief 5: nutrient chamber NC and spoilage recycler SR, belt-free). One scenario per game run.
-- The exact blueprint string is imported on a Gleba surface and never repaired. Around it stand only the declared stand-ins: brief 4's bioflux chamber BF1 (a biochamber
-- with 4 productivity-module-2 on the bioflux recipe, its mash and jelly topped up twice a second) with its two bulk inserters into NC and its fuel requester RQ-N4; the other
-- consumers as requester chests (RQ-N1, RQ-N2, RQ-N3, RQ-N5 and the nine chests of the Egg Cell yard) whose nutrients are taken out at their figure a minute; a provider
-- chest of spoilage (what brief 4's four spoilage-out chests would hold); the existing roboport (173,68) with its robots (research: storage 2, speed 4) and outside power.
-- Robots do every hand-off. Nothing is hand-fed after the first tick except the start stock (10 nutrients in each of NC, SR and BF1).
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600
local NUT, SPO = 'nutrients', 'spoilage'
local RATE_TICKS = 4

local function require_ok(ok, message) if not ok then error('AGRI6_NUTRIENTS: ' .. message) end end
local function record(t, name, passed, detail)
  t.checks[#t.checks + 1] = {name = name, passed = not not passed, detail = detail}
  if not passed then t.failures[#t.failures + 1] = name end
end
local status_names = {}
for n, v in pairs(defines.entity_status) do status_names[v] = n end
local function status_name(e) return status_names[e.status] or tostring(e.status) end
local function live(t, id) local e = t.entities[id]; if e and e.valid then return e end end
local function place_key(name, x, y) return string.format('%s@%.1f,%.1f', name, x, y) end
local function contains(entity, position)
  if not entity then return false end
  local b = entity.selection_box
  return position.x > b.left_top.x and position.x < b.right_bottom.x and position.y > b.left_top.y and position.y < b.right_bottom.y
end
local function recipe_map(values)
  local result = {}
  for _, v in pairs(values) do result[(v.type or 'item') .. ':' .. v.name] = {amount = v.amount, probability = v.independent_probability or v.probability or 1, spoiled = v.percent_spoiled or 0} end
  return result
end
local function same_map(a, b)
  for k, v in pairs(a) do if not b[k] or b[k].amount ~= v.amount or math.abs(b[k].probability - v.probability) > 1e-9 or math.abs(b[k].spoiled - v.spoiled) > 1e-9 then return false end end
  for k in pairs(b) do if not a[k] then return false end end
  return true
end
local function requests_of(chest)
  local out = {}
  local ok, err = pcall(function()
    local point = chest.get_logistic_point(defines.logistic_member_index.logistic_container)
    if not point then return end
    for _, section in pairs(point.sections) do
      for _, f in pairs(section.filters) do
        if f.value then out[#out + 1] = {name = f.value.name, quality = f.value.quality, comparator = f.value.comparator, count = f.min} end
      end
    end
  end)
  if not ok then out.error = tostring(err) end
  return out
end
local function set_request(chest, item, count)
  local point = chest.get_logistic_point(defines.logistic_member_index.logistic_container)
  local section = point.sections[1] or point.add_section()
  section.set_slot(1, {value = {type = 'item', name = item, quality = 'normal', comparator = '='}, min = count})
end
local function count_of(e, item) return e.get_inventory(defines.inventory.chest).get_item_count(item) end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
end
local function insert_modules(e, count)
  local n = e.get_module_inventory().insert{name = T.module, count = count}
  require_ok(n == count, 'module insertion ' .. e.name .. ' ' .. n)
end

-- world tile (x, y) -> centre of the tile on the test surface; world point (x, y) -> same point on the test surface
local function sp(t, x, y) return {x = x + 0.5 - t.origin.x + t.offset.x, y = y + 0.5 - t.origin.y + t.offset.y} end
local function sq(t, x, y) return {x = x - t.origin.x + t.offset.x, y = y - t.origin.y + t.offset.y} end
local function fixture(t, name, position, extra)
  local spec = {name = name, position = position, force = t.force}
  for k, v in pairs(extra or {}) do spec[k] = v end
  local e = t.surface.create_entity(spec)
  require_ok(e, 'fixture placement ' .. name); t.fixtures[#t.fixtures + 1] = e; return e
end

local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name == 'fast-inserter' or spec.name == 'bulk-inserter' then
      if e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
      local cb = e.get_control_behavior()
      if spec.control_behavior then
        local c = cb and cb.circuit_condition
        record(t, 'inserter circuit condition as published #' .. spec.entity_number, cb and cb.circuit_enable_disable and c and c.first_signal and c.first_signal.name == NUT and c.comparator == '<' and c.constant == spec.control_behavior.circuit_condition.constant, {condition = c})
      end
    end
    if spec.name == 'display-panel' then record(t, 'display panel visible #' .. spec.entity_number, e.display_panel_always_show and e.display_panel_text == spec.text) end
    if spec.name == 'requester-chest' then
      local want = spec.request_filters.sections[1].filters[1]
      local r = requests_of(e)
      record(t, 'requester #' .. spec.entity_number .. ' asks exactly ' .. want.count .. ' ' .. want.name, #r == 1 and r[1].name == want.name and r[1].count == want.count and (r[1].quality == nil or r[1].quality == 'normal'), r)
    end
  end
  record(t, 'every entity imported at its exact position and direction', exact, {entities = count})
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved #' .. m.entity .. ' ' .. m.recipe, recipe and recipe.name == m.recipe)
    record(t, 'recipe enabled by the researched closure alone ' .. m.recipe, force.recipes[m.recipe].enabled)
    record(t, 'the chamber holds exactly the four modules of the blueprint #' .. m.entity, e.get_module_inventory().get_item_count(T.module) == T.modules and e.products_finished == 0, {modules = e.get_module_inventory().get_item_count(T.module)})
    record(t, 'crafting speed matches the pin (1.2 with four modules) #' .. m.entity, math.abs(e.crafting_speed - T.machineSpeed) < 1e-9, {speed = e.crafting_speed})
    record(t, 'productivity is the base 50% plus four productivity-module-2 (1.74) #' .. m.entity, math.abs(e.productivity_bonus - T.productivity) < 1e-9, {bonus = e.productivity_bonus})
  end
  for name, expected in pairs(T.recipePrototypes) do
    local proto = prototypes.recipe[name]
    record(t, 'runtime recipe ingredients, products (with the spoiled share) and time match the pin ' .. name, same_map(recipe_map(proto.ingredients), recipe_map(expected.ingredients)) and same_map(recipe_map(proto.products), recipe_map(expected.results)) and math.abs(proto.energy - expected.energy) < 1e-9)
  end
  record(t, 'the surface lets the machines work (Gleba, pressure 2000)', t.surface.get_property('pressure') == 2000, {pressure = t.surface.get_property('pressure')})
  record(t, 'bulk inserter capacity bonus is the one the operating research gives', force.bulk_inserter_capacity_bonus == (T.bulkOverride or T.bulkBonus), {bulk = force.bulk_inserter_capacity_bonus})
  record(t, 'research gives the planned robots: speed bonus and payload', math.abs(force.worker_robots_speed_modifier - T.speedBonus) < 1e-9 and force.worker_robots_storage_bonus == T.storageBonus, {speed = force.worker_robots_speed_modifier, storage = force.worker_robots_storage_bonus})
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local source, dest = t.entities[r.source], t.entities[r.dest]
    record(t, r.label .. ' #' .. r.inserter, source and dest and contains(source, a.pickup_position) and contains(dest, a.drop_position))
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  for _, w in ipairs(M.wires) do
    local a, b = t.entities[w[1]], t.entities[w[3]]
    local ca, cb = a.get_wire_connector(defines.wire_connector_id.circuit_red, false), b.get_wire_connector(defines.wire_connector_id.circuit_red, false)
    record(t, 'red circuit wire joins #' .. w[1] .. ' and #' .. w[3], ca and cb and ca.is_connected_to(cb))
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  local fuel = t.entities[M.machines[1].entity].get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not bioflux or spoilage', fuel.can_insert{name = NUT, count = 1} and not fuel.can_insert{name = 'bioflux', count = 1} and not fuel.can_insert{name = SPO, count = 1})
  for _, c in ipairs(M.chests) do
    local e = t.entities[c.entity]
    record(t, 'chest #' .. c.entity .. ' is in the logistic network', e.logistic_network ~= nil)
  end
end

local function build_stand_ins(t)
  t.fix = {}
  local f = T.fixtures
  -- BF1 with its two bulk inserters into NC and its fuel requester
  local bf1 = fixture(t, 'biochamber', sp(t, f.bf1.world[1] + 1, f.bf1.world[2] + 1))
  bf1.set_recipe('bioflux'); insert_modules(bf1, T.modules)
  t.chambers[#t.chambers + 1] = {id = 'BF1', entity = bf1, topUp = f.topUp, hand = T.hand.BF1}
  t.fix.BF1 = bf1
  for i, w in ipairs(f.bf1.inserters) do t.fix['BF1-to-NC-' .. i] = fixture(t, 'bulk-inserter', sp(t, w[1], w[2]), {direction = defines.direction.west}) end
  local rq4 = fixture(t, 'requester-chest', sp(t, f.rqN4.chest[1], f.rqN4.chest[2])); set_request(rq4, NUT, f.rqN4.request)
  local ins4 = fixture(t, 'fast-inserter', sp(t, f.rqN4.inserter[1], f.rqN4.inserter[2]), {direction = defines.direction.north})
  t.fix.RQN4 = rq4
  for i = 1, 2 do local a = t.fix['BF1-to-NC-' .. i]; record(t, 'stand-in inserter BF1 to NC #' .. i .. ' takes from BF1 and drops on NC', contains(bf1, a.pickup_position) and contains(t.entities[M.machines[1].entity], a.drop_position), {pickup = a.pickup_position, drop = a.drop_position}) end
  record(t, 'stand-in inserter RQ-N4 takes from its chest and drops on BF1', contains(rq4, ins4.pickup_position) and contains(bf1, ins4.drop_position))
  -- consumers: requester chests drained at their figure
  for _, c in ipairs(f.consumers) do
    local e = fixture(t, 'requester-chest', sp(t, c.world[1], c.world[2])); set_request(e, NUT, c.request)
    -- the consumer's own inserter takes from the chest in the order a real inserter does and drops into a sink chest; the harness switches it on and off to hold the figure a minute
    local ins = fixture(t, 'fast-inserter', sp(t, c.world[1] + 1, c.world[2]), {direction = defines.direction.west})
    local sink = fixture(t, 'steel-chest', sp(t, c.world[1] + 2, c.world[2]))
    t.consumers[#t.consumers + 1] = {id = c.id, entity = e, perMinute = c.perMinute, request = c.request, credit = 0, inserter = ins, sink = sink}
  end
  t.consumers[#t.consumers + 1] = {id = 'RQ-N4', entity = rq4, perMinute = 0, request = f.rqN4.request, credit = 0, real = true, holder = bf1}
  for _, r in ipairs(M.realRequesters) do t.consumers[#t.consumers + 1] = {id = r.id, entity = t.entities[r.entity], perMinute = 0, request = r.request, credit = 0, real = true, holder = t.entities[r.holder]} end
  t.spoilSource = fixture(t, 'passive-provider-chest', sp(t, f.spoilageSource.world[1], f.spoilageSource.world[2]))
  -- the existing roboport with its own power
  local rp = fixture(t, 'roboport', sq(t, f.roboport.world[1], f.roboport.world[2]))
  local sub = fixture(t, 'substation', sq(t, f.roboport.world[1] + 5, f.roboport.world[2]))
  local eei = fixture(t, 'electric-energy-interface', sq(t, f.roboport.world[1] + 8, f.roboport.world[2]))
  eei.electric_buffer_size = 400000000; eei.power_production = P.roboportPowerWatts / 60; eei.power_usage = 0; eei.energy = 400000000
  t.roboport = rp
  require_ok(rp.logistic_network, 'roboport network')
  -- charging stand-ins (extra roboports without robots): only where the scenario asks for them
  t.chargers = {}
  for i = 1, (SC.chargers or 0) do
    local w = f.chargers[i]
    local c = fixture(t, 'roboport', sq(t, w[1], w[2]))
    local cs = fixture(t, 'substation', sq(t, w[1] + 3, w[2]))
    local ce = fixture(t, 'electric-energy-interface', sq(t, w[1] + 6, w[2]))
    ce.electric_buffer_size = 400000000; ce.power_production = P.roboportPowerWatts / 60; ce.power_usage = 0; ce.energy = 400000000
    t.chargers[#t.chargers + 1] = c
  end
  local inv = rp.get_inventory(defines.inventory.roboport_robot)
  require_ok(inv.insert{name = 'logistic-robot', count = SC.bots} == SC.bots, 'robots into the roboport')
  record(t, 'one logistic network with the roboport, the charging stand-ins and every chest', #rp.logistic_network.cells == 1 + #t.chargers, {cells = #rp.logistic_network.cells})
  for _, c in ipairs(t.consumers) do record(t, 'consumer ' .. c.id .. ' is in the logistic network', c.entity.logistic_network ~= nil) end
  record(t, 'the spoilage source is in the logistic network', t.spoilSource.logistic_network ~= nil)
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
  local force = game.create_force('agri6-nutrients-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  if T.bulkOverride then force.bulk_inserter_capacity_bonus = T.bulkOverride end   -- exploration only (the full protocol never sets it)
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, consumers = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, chambers = {}, results = {}, phase = 1, phaseStart = 0, origin = M.placement.worldOrigin,
    spoilCredit = 0, spoilInjected = 0, spoilRemoved = 0}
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
  for _, m in ipairs(M.machines) do t.machines[#t.machines + 1] = {entity = m.entity, role = m.role, recipe = m.recipe} end
  t.externalPole = fixture(t, 'substation', {M.power.externalPole.x + dx, M.power.externalPole.y + dy})
  t.power = fixture(t, 'electric-energy-interface', {M.power.externalPole.x + dx + 3, M.power.externalPole.y + dy})
  set_power(t, true)
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local ghost = ghostOf[spec.entity_number]
    require_ok(ghost.valid, 'ghost invalid before revival #' .. spec.entity_number .. ' ' .. spec.name .. ' at ' .. spec.position.x .. ',' .. spec.position.y .. ' ext ' .. t.externalPole.position.x .. ',' .. t.externalPole.position.y .. ' off ' .. dx .. ',' .. dy)
    local _, entity = ghost.revive{raise_revive = true}
    require_ok(entity, 'blueprint revival #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = entity
    if spec.entity_number == M.power.entry then
      local externalCopper = t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true)
      local entryCopper = entity.get_wire_connector(defines.wire_connector_id.pole_copper, true)
      if not externalCopper.is_connected_to(entryCopper) then externalCopper.connect_to(entryCopper) end
    end
  end
  for _, proxy in pairs(surface.find_entities_filtered{name = 'item-request-proxy'}) do proxy.destroy() end
  for _, spec in ipairs(T.entities) do if spec.items then insert_modules(t.entities[spec.entity_number], T.modules) end end
  build_stand_ins(t)
  after_build(t)
  -- the only hand-fed nutrients of the whole run: one start stock in the fuel slot of NC, SR and BF1
  local function hand(e, n) if n > 0 then require_ok(e.get_fuel_inventory().insert{name = NUT, count = n} == n, 'hand fuel') end end
  for _, m in ipairs(M.machines) do local who = m.recipe == 'nutrients-from-bioflux' and 'NC' or 'SR'; hand(t.entities[m.entity], T.hand[who]) end
  for _, c in ipairs(t.chambers) do hand(c.entity, c.hand) end
  t.handFed = T.hand.NC + T.hand.SR + T.hand.BF1
  for _, m in ipairs(M.machines) do if m.recipe == 'nutrients-from-bioflux' then t.nc = t.entities[m.entity] else t.sr = t.entities[m.entity] end end
  t.pn = {}
  for _, c in ipairs(M.chests) do if c.name == 'passive-provider-chest' then t.pn[c.id] = t.entities[c.entity] end end
  t.begin = game.tick
end)

-- Takes up to `want` items of one kind out of an inventory, the stack with the most spoilage first (what a consumer that never leaves a stale stack does).
local function take_oldest(inv, item, want)
  local got = 0
  while got < want do
    local best, bestPct
    for i = 1, #inv do
      local s = inv[i]
      if s.valid_for_read and s.name == item then
        local pct = s.spoil_percent or 0
        if not best or pct > bestPct then best, bestPct = s, pct end
      end
    end
    if not best then break end
    local n = math.min(best.count, want - got)
    if n == best.count then best.clear() else best.count = best.count - n end
    got = got + n
  end
  return got
end

-- A consumer takes its figure a minute out of its chest and the harness counts what it could not take (a credit above 8 items is dropped).
-- spec.order 'oldest': the harness takes the stalest stack first (nothing goes stale in the chest); 'inserter': the consumer's own inserter takes from the chest
-- in the order a real inserter does and drops into a sink chest, switched on and off to hold the figure a minute.
local function drain(t, d, mode, tick, ph, order)
  if tick % RATE_TICKS ~= 0 or d.real then return end
  local e = d.entity
  if not e.valid then return end
  local ins, sink = d.inserter, d.sink
  ins.energy = ins.electric_buffer_size or 1000000
  local inv = e.get_inventory(defines.inventory.chest)
  local sinkInv = sink.get_inventory(defines.inventory.chest)
  local rate = (mode == 'on') and d.perMinute or 0
  if mode == 'all' then rate = 1e9 end
  local got = sinkInv.get_item_count(NUT)
  local rotten = sinkInv.get_item_count(SPO)
  if rotten > 0 then ph.spoiledAtConsumers[d.id] = (ph.spoiledAtConsumers[d.id] or 0) + rotten end
  sinkInv.clear()
  if order == 'oldest' then
    ins.disabled_by_script = true
    local spoiled = inv.get_item_count(SPO)
    if spoiled > 0 then inv.remove{name = SPO, count = spoiled}; ph.spoiledAtConsumers[d.id] = (ph.spoiledAtConsumers[d.id] or 0) + spoiled end
    if rate > 0 then
      if mode == 'all' then got = got + take_oldest(inv, NUT, inv.get_item_count(NUT))
      else
        d.credit = d.credit + rate * RATE_TICKS / PER_MINUTE
        if d.credit > 8 then ph.missed[d.id] = (ph.missed[d.id] or 0) + (d.credit - 8); d.credit = 8 end
        local n = take_oldest(inv, NUT, math.floor(d.credit)); d.credit = d.credit - n; got = got + n
      end
    else d.credit = 0 end
  elseif rate > 0 and rate < 1e8 then
    d.credit = d.credit + rate * RATE_TICKS / PER_MINUTE - got
    if d.credit > 8 then ph.missed[d.id] = (ph.missed[d.id] or 0) + (d.credit - 8); d.credit = 8 end
    ins.disabled_by_script = not (d.credit > 0)
  elseif mode == 'all' then ins.disabled_by_script = false
  else d.credit = 0; ins.disabled_by_script = true end
  ph.drawn[d.id] = (ph.drawn[d.id] or 0) + got
  ph.drawnSecond[d.id] = (ph.drawnSecond[d.id] or 0) + got
end

local function top_up(c)
  local inv = c.entity.get_inventory(defines.inventory.crafter_input)
  for name, want in pairs(c.topUp) do
    local have = inv.get_item_count(name)
    if have < want then inv.insert{name = name, count = want - have} end
  end
end

local function nutrient_stock(t)
  local n = 0
  for _, e in pairs(t.pn) do n = n + count_of(e, NUT) end
  for _, d in ipairs(t.consumers) do n = n + count_of(d.entity, NUT); if d.sink then n = n + count_of(d.sink, NUT) end; if d.inserter and d.inserter.held_stack.valid_for_read and d.inserter.held_stack.name == NUT then n = n + d.inserter.held_stack.count end end
  for _, r in pairs(t.surface.find_entities_filtered{name = 'logistic-robot'}) do local inv = r.get_inventory(defines.inventory.robot_cargo); if inv then n = n + inv.get_item_count(NUT) end end
  for _, e in ipairs({t.nc, t.sr, t.fix.BF1}) do n = n + e.get_fuel_inventory().get_item_count(NUT) + e.get_output_inventory().get_item_count(NUT) + e.get_inventory(defines.inventory.crafter_input).get_item_count(NUT) + (e.burner and e.burner.remaining_burning_fuel / 2000000 or 0) end
  for _, name in ipairs({'fast-inserter', 'bulk-inserter'}) do for _, e in pairs(t.surface.find_entities_filtered{name = name}) do local h = e.held_stack; if h.valid_for_read and h.name == NUT then n = n + h.count end end end
  return n
end
local function snapshot(t)
  return {nc = t.nc.products_finished, sr = t.sr.products_finished, bf1 = t.fix.BF1.products_finished}
end
local function stats(t, name, kind)
  local s = t.force.get_item_production_statistics(t.surface)
  return kind == 'in' and s.get_input_count(name) or s.get_output_count(name)
end
local function fuel_empty(e) return e.get_fuel_inventory().is_empty() and (not e.burner or e.burner.remaining_burning_fuel <= 0) end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, drawn = {}, drawnSecond = {}, missed = {}, spoiledAtConsumers = {}, status = {nc = {}, sr = {}, bf1 = {}}, fuelEmpty = {nc = 0, sr = 0, bf1 = 0},
    minutes = {}, seconds = {}, minStock = {}, maxPN = {PN1 = 0, PN2 = 0, PN3 = 0}, pn3Pct = 0, botSamples = {}, botMinEnergy = math.huge, botLow = 0, botSeen = 0, sunk = 0,
    start = snapshot(t), burnedAtStart = stats(t, NUT, 'out'), madeAtStart = stats(t, NUT, 'in'), stockAtStart = nutrient_stock(t), drawnAtStart = 0, spoilInjectedAtStart = t.spoilInjected, spoilRemovedAtStart = t.spoilRemoved, rotAtStart = 0, srInputPeak = 0, spoilSourceMax = 0, pnSamples = {PN1 = {}, PN2 = {}}}
  t.phaseData[index] = ph
  return ph
end

local function stat_of(samples)
  local n = #samples
  if n == 0 then return {samples = 0} end
  local copy, sum = {}, 0
  for i, v in ipairs(samples) do copy[i] = v; sum = sum + v end
  table.sort(copy)
  return {samples = n, mean = sum / n, p50 = copy[math.max(1, math.ceil(n * 0.5))], p95 = copy[math.max(1, math.ceil(n * 0.95))], max = copy[n]}
end

local function share_of(samples)
  local total = 0
  for _, v in pairs(samples) do total = total + v end
  return total
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local now = snapshot(t)
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, draw = spec.draw, spoil = spec.spoil, drawnPerMinute = {}, missedPerMinute = {}, minStockShare = {}, spoiledAtConsumers = ph.spoiledAtConsumers,
    maxPN = ph.maxPN, pn3SpoilPercentMax = ph.pn3Pct, handFed = t.handFed, fuelHandedSoFar = t.fuelHanded or 0}
  local totalDrawn, windowDrawn = 0, 0
  for _, d in ipairs(t.consumers) do
    if not d.real then
      local total, w = 0, 0
      for i, row in ipairs(ph.minutes) do total = total + (row.drawn[d.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.drawn[d.id] or 0) end end
      out.drawnPerMinute[d.id] = {phase = total / minutes, measured = w / window, total = total, rate = d.perMinute}
      out.missedPerMinute[d.id] = (ph.missed[d.id] or 0) / minutes
      totalDrawn = totalDrawn + total / minutes; windowDrawn = windowDrawn + w / window
    end
    if ph.minStock[d.id] then out.minStockShare[d.id] = {min = ph.minStock[d.id], request = d.request, share = ph.minStock[d.id] / d.request} end
  end
  out.drawnTotalPerMinute = {phase = totalDrawn, measured = windowDrawn}
  local ncCrafts, srCrafts, bfCrafts = now.nc - ph.start.nc, now.sr - ph.start.sr, now.bf1 - ph.start.bf1
  out.crafts = {nc = ncCrafts, sr = srCrafts, bf1 = bfCrafts}
  out.ncNutrientsPerMinute = {phase = ncCrafts * T.ncPerFinished / minutes, window = ph.windowStart and (now.nc - ph.windowStart.nc) * T.ncPerFinished / window or nil}
  out.ncBiofluxPerMinute = {phase = ncCrafts * T.ncBiofluxPerFinished / minutes, window = ph.windowStart and (now.nc - ph.windowStart.nc) * T.ncBiofluxPerFinished / window or nil}
  out.srNutrientsPerMinute = {phase = srCrafts * T.srPerFinished / minutes, window = ph.windowStart and (now.sr - ph.windowStart.sr) * T.srPerFinished / window or nil}
  out.srSpoilageTakenPerMinute = {phase = srCrafts * T.srSpoilagePerFinished / minutes, window = ph.windowStart and (now.sr - ph.windowStart.sr) * T.srSpoilagePerFinished / window or nil}
  out.nutrientsBurnedPerMinute = {phase = (stats(t, NUT, 'out') - ph.burnedAtStart) / minutes}
  out.nutrientsMadeStatsPerMinute = {phase = (stats(t, NUT, 'in') - ph.madeAtStart) / minutes}
  local drawnAll = 0
  for _, d in ipairs(t.consumers) do drawnAll = drawnAll + (ph.drawn[d.id] or 0) end
  out.conservation = {made = stats(t, NUT, 'in') - ph.madeAtStart, burnedAndSpoiled = stats(t, NUT, 'out') - ph.burnedAtStart, drawn = drawnAll, stockChange = nutrient_stock(t) - ph.stockAtStart}
  out.conservation.unaccounted = out.conservation.made - out.conservation.burnedAndSpoiled - out.conservation.drawn - out.conservation.stockChange
  out.spoilageInjectedPerMinute = (t.spoilInjected - ph.spoilInjectedAtStart) / minutes
  out.spoilageSource = {atEnd = count_of(t.spoilSource, SPO), max = ph.spoilSourceMax}
  out.sunkPerMinute = (ph.sunk - (ph.sunkAtWindow or 0)) / window
  out.status = ph.status; out.fuelEmptySeconds = ph.fuelEmpty
  local working = function(s) local total, w = 0, 0; for k, v in pairs(s) do total = total + v; if k == 'working' then w = w + v end end; return total > 0 and w / total or 0 end
  out.workingShare = {nc = working(ph.status.nc), sr = working(ph.status.sr), bf1 = working(ph.status.bf1)}
  out.srInputPeak = ph.srInputPeak
  out.robots = {inFlight = stat_of(ph.botSamples), minEnergyJ = ph.botMinEnergy == math.huge and -1 or ph.botMinEnergy, lowEnergySamples = ph.botLow, seen = ph.botSeen}
  out.pnAtEnd = {PN1 = count_of(t.pn.PN1, NUT), PN2 = count_of(t.pn.PN2, NUT), PN3 = count_of(t.pn.PN3, NUT)}
  out.pnStats = {PN1 = stat_of(ph.pnSamples.PN1), PN2 = stat_of(ph.pnSamples.PN2)}
  out.trace = ph.trace
  out.stockAtEnd = {}
  for _, d in ipairs(t.consumers) do out.stockAtEnd[d.id] = count_of(d.entity, NUT) end
  local cargo = 0
  for _, r in pairs(t.surface.find_entities_filtered{name = 'logistic-robot'}) do local inv = r.get_inventory(defines.inventory.robot_cargo); if inv then cargo = cargo + inv.get_item_count(NUT) end end
  out.robotCargoNutrients = cargo
  local sp = {PN1 = count_of(t.pn.PN1, SPO), PN2 = count_of(t.pn.PN2, SPO), PN3 = count_of(t.pn.PN3, SPO), consumers = 0, sinks = 0, srInput = t.sr.get_inventory(defines.inventory.crafter_input).get_item_count(SPO)}
  for _, d in ipairs(t.consumers) do sp.consumers = sp.consumers + count_of(d.entity, SPO); if d.sink then sp.sinks = sp.sinks + count_of(d.sink, SPO) end end
  out.spoilageAtEnd = sp
  out.ncStatusAtEnd = status_name(t.nc); out.srStatusAtEnd = status_name(t.sr)
  out.ncOutputStacks = (function() local inv = t.nc.get_output_inventory(); return inv.get_item_count(NUT) end)()
  local ex = spec.expect or {}
  for id, floor in pairs(ex.minDrawn or {}) do
    local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' at least ' .. floor .. ' per minute', got >= floor - 1e-9, {measured = got, floor = floor})
  end
  if ex.allDrawnShare then
    local bad = {}
    for id, v in pairs(out.drawnPerMinute) do if v.measured < ex.allDrawnShare * v.rate - 1e-9 then bad[id] = {measured = v.measured, rate = v.rate} end end
    record(t, spec.name .. ': every consumer takes at least ' .. ex.allDrawnShare * 100 .. '% of its figure', next(bad) == nil, bad)
  end
  if ex.minDrawnTotal then record(t, spec.name .. ': consumers are brought at least ' .. ex.minDrawnTotal .. ' a minute', out.drawnTotalPerMinute.measured >= ex.minDrawnTotal - 1e-9, out.drawnTotalPerMinute) end
  if ex.maxDrawnTotal then record(t, spec.name .. ': consumers take at most ' .. ex.maxDrawnTotal .. ' a minute', out.drawnTotalPerMinute.measured <= ex.maxDrawnTotal + 1e-9, out.drawnTotalPerMinute) end
  if ex.minStockShare then
    local bad = {}
    for id, v in pairs(out.minStockShare) do if v.share < ex.minStockShare - 1e-9 then bad[id] = v end end
    record(t, spec.name .. ': every requester stays above ' .. ex.minStockShare * 100 .. '% of its request', next(bad) == nil, bad)
  end
  if ex.ncMade then
    local got = out.ncNutrientsPerMinute.window or out.ncNutrientsPerMinute.phase
    record(t, spec.name .. ': NC makes between ' .. ex.ncMade.min .. ' and ' .. ex.ncMade.max .. ' nutrients a minute', got >= ex.ncMade.min and got <= ex.ncMade.max, {measured = got})
  end
  if ex.ncMadeAtLeast then
    local got = out.ncNutrientsPerMinute.window or out.ncNutrientsPerMinute.phase
    record(t, spec.name .. ': NC makes at least ' .. ex.ncMadeAtLeast .. ' nutrients a minute', got >= ex.ncMadeAtLeast, {measured = got})
  end
  if ex.sunkAtLeast then record(t, spec.name .. ': the two NC output inserters carry at least ' .. ex.sunkAtLeast .. ' nutrients a minute into PN1 and PN2 (18 a second)', out.sunkPerMinute >= ex.sunkAtLeast, {measured = out.sunkPerMinute}) end
  if ex.noFuelStarvation then
    local bad = {}
    for k, v in pairs(ph.fuelEmpty) do if v > 0 then bad[k] = v end end
    record(t, spec.name .. ': no chamber was ever without fuel', next(bad) == nil, bad)
  end
  if ex.pnCap then
    local ok = out.maxPN.PN1 <= T.caps.PN1 + ex.pnCap and out.maxPN.PN2 <= T.caps.PN2 + ex.pnCap and out.maxPN.PN3 <= T.caps.PN3 + ex.pnCap
    record(t, spec.name .. ': PN1, PN2 and PN3 never hold more than their cap plus one inserter hand (' .. ex.pnCap .. ')', ok, out.maxPN)
  end
  if ex.noSpoiledAtConsumers then
    local n = 0
    for _, v in pairs(ph.spoiledAtConsumers) do n = n + v end
    record(t, spec.name .. ': no nutrient spoiled in a requester chest', n == 0, ph.spoiledAtConsumers)
  end
  if ex.srMade then
    local got = out.srNutrientsPerMinute.window or out.srNutrientsPerMinute.phase
    record(t, spec.name .. ': SR makes between ' .. ex.srMade.min .. ' and ' .. ex.srMade.max .. ' nutrients a minute', got >= ex.srMade.min and got <= ex.srMade.max, {measured = got})
  end
  if ex.srTaken then
    local got = out.srSpoilageTakenPerMinute.window or out.srSpoilageTakenPerMinute.phase
    record(t, spec.name .. ': SR takes between ' .. ex.srTaken.min .. ' and ' .. ex.srTaken.max .. ' spoilage a minute', got >= ex.srTaken.min and got <= ex.srTaken.max, {measured = got})
  end
  if ex.sourceDrained ~= nil then record(t, spec.name .. ': the spoilage chest ends with at most ' .. ex.sourceDrained .. ' spoilage', out.spoilageSource.atEnd <= ex.sourceDrained, out.spoilageSource) end
  if ex.pn3Spoiled then record(t, spec.name .. ': nutrients in PN3 are spoiled to about half (' .. ex.pn3Spoiled.min .. ' to ' .. ex.pn3Spoiled.max .. ')', ph.pn3Pct >= ex.pn3Spoiled.min and ph.pn3Pct <= ex.pn3Spoiled.max, {max = ph.pn3Pct}) end
  if ex.ncStalls then record(t, spec.name .. ': NC stands still with a full output at the end (status ' .. out.ncStatusAtEnd .. ')', out.ncStatusAtEnd ~= 'working' and out.ncOutputStacks >= 1, {status = out.ncStatusAtEnd, output = out.ncOutputStacks}) end
  if ex.selfFeeding then
    local first
    for i, row in ipairs(ph.minutes) do
      local all = true
      for _, d in ipairs(t.consumers) do if not d.real and spec.draw == 'on' and (row.drawn[d.id] or 0) < 0.95 * d.perMinute - 1e-9 then all = false end end
      if all then first = i; break end
    end
    out.selfFeedingMinute = first
    record(t, spec.name .. ': every consumer takes 95% of its figure from minute ' .. ex.selfFeeding.byMinute .. ' at the latest, with only the start stock hand-fed', first ~= nil and first <= ex.selfFeeding.byMinute, {minute = first})
  end
  if ex.recoverTo then
    local span = 60
    local reached
    local seconds = ph.seconds
    for s = span, #seconds do
      local sum = 0
      for k = s - span + 1, s do sum = sum + seconds[k] end
      if sum >= ex.recoverTo.target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = ex.recoverTo.target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span}
    record(t, spec.name .. ': all consumers back to ' .. ex.recoverTo.share * 100 .. '% of ' .. ex.recoverTo.target .. ' a minute within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description, bots = SC.bots}, protocol = P, phases = t.results, routeEvidence = t.routes, handFedNutrients = t.handFed,
    surface = {name = t.surface.name, pressure = t.surface.get_property('pressure')}, blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure,
    force = {speedModifier = t.force.worker_robots_speed_modifier, storageBonus = t.force.worker_robots_storage_bonus, bulkBonus = t.force.bulk_inserter_capacity_bonus}}
  helpers.write_file('agri6-nutrients/native-report.json', helpers.table_to_json(report), false)
  log('AGRI6_NUTRIENTS_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done or not t.begin then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI6_NUTRIENTS_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  if rel == math.max(1, spec.measureFrom or 0) then ph.windowStart = snapshot(t); ph.sunkAtWindow = ph.sunk end
  for _, d in ipairs(t.consumers) do drain(t, d, spec.draw, tick, ph, spec.order or 'oldest') end
  -- spoilage into the provider chest at the phase's rate (what brief 4's spoilage-out chests collect)
  if spec.spoil and spec.spoil > 0 then
    t.spoilCredit = t.spoilCredit + spec.spoil / PER_MINUTE
    local n = math.floor(t.spoilCredit)
    if n >= 1 then local added = t.spoilSource.insert{name = SPO, count = n}; t.spoilCredit = t.spoilCredit - added; t.spoilInjected = t.spoilInjected + added end
  end
  -- the two NC output inserters alone: the chests PN1 and PN2 are emptied by the harness (no robot involved)
  if spec.sinkPN and tick % 2 == 0 then
    for _, id in ipairs({'PN1', 'PN2'}) do local e = t.pn[id]; local n = count_of(e, NUT); if n > 0 then ph.sunk = ph.sunk + e.remove_item{name = NUT, count = n} end end
  end
  if rel % 30 == 0 then
    for _, c in ipairs(t.chambers) do top_up(c) end
    if spec.feedFuel then local fi = t.nc.get_fuel_inventory(); if fi.get_item_count(NUT) < 20 then t.fuelHanded = (t.fuelHanded or 0) + fi.insert{name = NUT, count = 20 - fi.get_item_count(NUT)} end end
    if spec.feedNC then local inv = t.nc.get_inventory(defines.inventory.crafter_input); if inv.get_item_count('bioflux') < 60 then inv.insert{name = 'bioflux', count = 60 - inv.get_item_count('bioflux')} end end
  end
  if rel % 60 == 0 then
    local row = ph.drawnSecond
    local sum = 0
    for _, v in pairs(row) do sum = sum + v end
    ph.seconds[#ph.seconds + 1] = sum
    ph.drawnSecond = {}
    local function sample(key, e)
      local name = status_name(e); ph.status[key][name] = (ph.status[key][name] or 0) + 1
      if fuel_empty(e) then ph.fuelEmpty[key] = ph.fuelEmpty[key] + 1 end
    end
    sample('nc', t.nc); sample('sr', t.sr); sample('bf1', t.fix.BF1)
    for id, e in pairs(t.pn) do
      local n = count_of(e, NUT)
      if n > ph.maxPN[id] then ph.maxPN[id] = n end
      if ph.pnSamples[id] then ph.pnSamples[id][#ph.pnSamples[id] + 1] = n end
    end
    local inv = t.sr.get_inventory(defines.inventory.crafter_input)
    local nin = inv.get_item_count(SPO); if nin > ph.srInputPeak then ph.srInputPeak = nin end
    local src = count_of(t.spoilSource, SPO); if src > ph.spoilSourceMax then ph.spoilSourceMax = src end
    local pnInv = t.pn.PN3.get_inventory(defines.inventory.chest)
    for i = 1, #pnInv do local s = pnInv[i]; if s.valid_for_read and s.name == NUT and s.spoil_percent and s.spoil_percent > ph.pn3Pct then ph.pn3Pct = s.spoil_percent end end
    local measuring = rel >= (spec.measureFrom or 0)
    if measuring then
      for _, d in ipairs(t.consumers) do
        local n = count_of(d.entity, NUT)
        -- a real requester's stock is its chest plus what its inserter has put into the machine's fuel slot
        if d.holder and d.holder.valid then n = n + d.holder.get_fuel_inventory().get_item_count(NUT) end
        if ph.minStock[d.id] == nil or n < ph.minStock[d.id] then ph.minStock[d.id] = n end
      end
    end
    -- robots every 5 seconds
    if rel % 300 == 0 then
      local list = t.surface.find_entities_filtered{name = 'logistic-robot'}
      local flying = 0
      for _, r in pairs(list) do
        local cargo = r.get_inventory(defines.inventory.robot_cargo)
        if cargo and not cargo.is_empty() then flying = flying + 1 end
        local en = r.energy
        if en < ph.botMinEnergy then ph.botMinEnergy = en end
        if en < 0.3 * 1500000 then ph.botLow = ph.botLow + 1 end
      end
      ph.botSamples[#ph.botSamples + 1] = flying
      ph.botSeen = math.max(ph.botSeen, #list)
    end
    if rel % PER_MINUTE == 0 then
      local cons, cargo = 0, 0
      for _, d in ipairs(t.consumers) do cons = cons + count_of(d.entity, NUT) end
      for _, r in pairs(t.surface.find_entities_filtered{name = 'logistic-robot'}) do local inv = r.get_inventory(defines.inventory.robot_cargo); if inv then cargo = cargo + inv.get_item_count(NUT) end end
      ph.trace = ph.trace or {}
      ph.trace[#ph.trace + 1] = {pn1 = count_of(t.pn.PN1, NUT), pn2 = count_of(t.pn.PN2, NUT), pn1s = count_of(t.pn.PN1, SPO), pn2s = count_of(t.pn.PN2, SPO), ncOut = t.nc.get_output_inventory().get_item_count(NUT), consumers = cons, cargo = cargo, made = stats(t, NUT, 'in'), out = stats(t, NUT, 'out')}
      local rowm = {drawn = {}}
      for id, v in pairs(ph.drawn) do rowm.drawn[id] = v - (ph.lastDrawn and ph.lastDrawn[id] or 0) end
      ph.minutes[#ph.minutes + 1] = rowm
      ph.lastDrawn = {}
      for id, v in pairs(ph.drawn) do ph.lastDrawn[id] = v end
    end
  end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
