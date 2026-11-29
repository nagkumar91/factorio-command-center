-- Native harness of the egg cell blueprint. One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. Supply only the declared entrances (items put on the entrance belts),
-- the barrels the player stocks into the three steel chests, outside power (one energy interface on an outside substation wired to the
-- declared power connection) and, in the scenarios that say so, the market eggs. Take only from the declared exit (the pack gate belt).
-- A scenario is a list of phases; each has a length, a feed per entrance ('generous' | per-minute figure | 'none'), a draw per exit and
-- a list of actions at given ticks. Per phase the harness records what entered and left, the crafts of every chamber, the eggs in the cell
-- (chambers and inserter hands) every second with their age, every wriggler that appeared and when it died, and the chambers still standing.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600
local EGG = 'pentapod-egg'
local WRIGGLER = 'big-wriggler-pentapod-premature'

local function require_ok(ok, message) if not ok then error('EGG_CELL: ' .. message) end end
local function record(t, name, passed, detail)
  t.checks[#t.checks + 1] = {name = name, passed = not not passed, detail = detail}
  if not passed then t.failures[#t.failures + 1] = name end
end
local status_names = {}
for n, v in pairs(defines.entity_status) do status_names[v] = n end
local function status_name(e) return status_names[e.status] or tostring(e.status) end
local function recipe_map(values)
  local result = {}
  for _, v in pairs(values) do result[(v.type or 'item') .. ':' .. v.name] = {amount = v.amount, probability = v.independent_probability or v.probability or 1} end
  return result
end
local function same_map(a, b)
  for k, v in pairs(a) do if not b[k] or b[k].amount ~= v.amount or math.abs(b[k].probability - v.probability) > 1e-9 then return false end end
  for k in pairs(b) do if not a[k] then return false end end
  return true
end
local function place_key(name, x, y) return string.format('%s@%.1f,%.1f', name, x, y) end
local function live(t, id) local e = t.entities[id]; if e and e.valid then return e end end
local function contains(entity, position)
  if not entity then return false end
  local b = entity.selection_box
  return position.x > b.left_top.x and position.x < b.right_bottom.x and position.y > b.left_top.y and position.y < b.right_bottom.y
end
local function tile_of(t, rel) return {x = rel[1] + t.offset.x + 0.5, y = rel[2] + t.offset.y + 0.5} end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
  t.powerOn = on
end
local function fixture(t, name, position)
  local e = t.surface.create_entity{name = name, position = position, force = t.force}
  require_ok(e, 'fixture placement ' .. name); t.fixtures[#t.fixtures + 1] = e; return e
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

local DIRECTED = {biochamber = true, ['fast-inserter'] = true, ['fast-transport-belt'] = true, ['fast-underground-belt'] = true, ['fast-splitter'] = true, boiler = true, ['steam-engine'] = true, ['pipe-to-ground'] = true, ['assembling-machine-3'] = true, ['decider-combinator'] = true, ['arithmetic-combinator'] = true}

-- ---- chambers, eggs ----------------------------------------------------------------------------------------------------------------------
local function chamber_list(t)
  local list = {}
  for _, m in ipairs(M.machines) do local e = live(t, m.entity); if e then list[#list + 1] = {m = m, e = e} end end
  return list
end
-- Every egg in the cell: chambers (input and output slots, one in the craft of a running egg chamber) and the hands of the inserters.
local function egg_census(t)
  local per, total, oldest, stacks, crafting = {A = 0, B = 0, C = 0}, 0, 0, 0, 0
  local function count(lin, stack)
    if stack.valid_for_read and stack.name == EGG then
      per[lin] = per[lin] + stack.count; total = total + stack.count; stacks = stacks + 1
      if stack.spoil_percent > oldest then oldest = stack.spoil_percent end
    end
  end
  for _, c in ipairs(chamber_list(t)) do
    for _, inv in ipairs({c.e.get_inventory(defines.inventory.crafter_input), c.e.get_output_inventory()}) do for i = 1, #inv do count(c.m.lineage, inv[i]) end end
    if c.m.recipe == EGG and c.e.crafting_progress > 0 then crafting = crafting + 1 end
  end
  for _, r in ipairs(M.routes) do
    if r.egg then local a = live(t, r.inserter); if a then count(r.lineage, a.held_stack) end end
  end
  return {per = per, total = total, oldest = oldest, stacks = stacks, crafting = crafting}
end
local function insert_egg(t, lin, key, n, spoil)
  local e = live(t, M.chambers[lin][key]); require_ok(e, 'no chamber ' .. lin .. key)
  local inv = e.get_inventory(defines.inventory.crafter_input)
  local before = inv.get_item_count(EGG)
  local inserted = inv.insert{name = EGG, count = n}
  require_ok(inserted == n, 'egg insertion into ' .. lin .. key .. ': ' .. inserted)
  if spoil then for i = 1, #inv do local s = inv[i]; if s.valid_for_read and s.name == EGG then s.spoil_percent = spoil end end end
end
local function insert_nutrients(t, lin, key, n)
  local e = live(t, M.chambers[lin][key]); require_ok(e, 'no chamber ' .. lin .. key)
  local inv = e.get_inventory(defines.inventory.crafter_input)
  local got = inv.insert{name = 'nutrients', count = n}
  if got < n then e.get_fuel_inventory().insert{name = 'nutrients', count = n - got} end
end
-- Set the spoil percent of every egg stack in the cell (or of one lineage); returns how many eggs it touched.
local function age_eggs(t, percent, lineage, only_inputs, limit)
  local touched, stacks = 0, 0
  local function touch(stack) if stack.valid_for_read and stack.name == EGG and (not limit or stacks < limit) then stack.spoil_percent = percent; touched = touched + stack.count; stacks = stacks + 1 end end
  for _, c in ipairs(chamber_list(t)) do
    if not lineage or c.m.lineage == lineage then
      local invs = {c.e.get_inventory(defines.inventory.crafter_input)}
      if not only_inputs then invs[#invs + 1] = c.e.get_output_inventory() end
      for _, inv in ipairs(invs) do for i = 1, #inv do touch(inv[i]) end end
    end
  end
  for _, r in ipairs(M.routes) do if r.egg and (not lineage or r.lineage == lineage) then local a = live(t, r.inserter); if a then touch(a.held_stack) end end end
  return touched
end

-- ---- import checks -----------------------------------------------------------------------------------------------------------------------
local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if DIRECTED[spec.name] and e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number .. ' ' .. spec.name, false, {want = spec.direction or 0, got = e.direction}) end
    if spec.name == 'fast-underground-belt' and e.belt_to_ground_type ~= spec.type then exact = false; record(t, 'underground belt type changed #' .. spec.entity_number, false, {want = spec.type, got = e.belt_to_ground_type}) end
    if spec.name == 'display-panel' then record(t, 'display panel visible #' .. spec.entity_number, e.display_panel_always_show and (spec.control_behavior or e.display_panel_text == spec.text)) end
    if spec.name == 'fast-inserter' then
      local want, got, same = spec.filters or {}, {}, true
      for i = 1, 5 do local f = e.get_filter(i); got[#got + 1] = f and f.name or nil end
      if #got ~= #want then same = false end
      for i, name in ipairs(want) do if got[i] ~= name then same = false end end
      if #want > 0 and not e.use_filters then same = false end
      record(t, 'inserter filter as published #' .. spec.entity_number, same, {filters = got})
      if spec.override_stack_size then record(t, 'inserter stack size as published #' .. spec.entity_number, e.inserter_stack_size_override == spec.override_stack_size, {got = e.inserter_stack_size_override}) end
    end
  end
  record(t, 'every entity imported at its exact position, direction and filter', exact, {entities = count})
  for _, proxy in pairs(surface.find_entities_filtered{type = 'item-request-proxy'}) do proxy.destroy() end
  local found = #surface.find_entities_filtered{force = force} - #t.fixtures
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found, expected = #T.entities})
  -- modules are requested by the blueprint and delivered by bots in a real build; the harness puts them in exactly as requested
  for _, spec in ipairs(T.entities) do
    if spec.items then
      local e = t.entities[spec.entity_number]
      for _, req in ipairs(spec.items) do for _, slot in ipairs(req.items.in_inventory) do e.get_module_inventory()[slot.stack + 1].set_stack{name = req.id.name, count = slot.count} end end
    end
  end
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved #' .. m.entity .. ' ' .. m.recipe, recipe and recipe.name == m.recipe)
    record(t, 'recipe enabled by the researched closure alone ' .. m.recipe, force.recipes[m.recipe].enabled)
    local proto, expected = prototypes.recipe[m.recipe], T.recipePrototypes[m.recipe]
    record(t, 'runtime recipe ingredients match the pin ' .. m.recipe, same_map(recipe_map(proto.ingredients), recipe_map(expected.ingredients)))
    record(t, 'runtime recipe products match the pin ' .. m.recipe, same_map(recipe_map(proto.products), recipe_map(expected.results)), {runtime = proto.products})
    record(t, 'recipe time matches the pin ' .. m.recipe, math.abs(proto.energy - expected.energy) < 1e-9)
    record(t, 'four productivity modules, speed and productivity as the pin #' .. m.entity, e.get_module_inventory().get_item_count('productivity-module-2') == 4 and math.abs(e.crafting_speed - T.machineSpeed) < 1e-9 and math.abs(e.productivity_bonus - T.productivity) < 1e-9, {speed = e.crafting_speed, bonus = e.productivity_bonus})
    record(t, 'a cold machine #' .. m.entity, e.products_finished == 0)
  end
  record(t, 'the surface lets the machines work (Gleba, pressure 2000)', t.surface.get_property('pressure') == 2000)
  record(t, 'inserter capacity bonus is zero for this force', force.inserter_stack_size_bonus == 0)
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local function holds(id, pos) local b = t.entities[id]; return b and contains(b, pos) end
    local okSrc, okDst = true, true
    if r.sourceEntity then okSrc = holds(r.sourceEntity, a.pickup_position) end
    if r.destEntity then okDst = holds(r.destEntity, a.drop_position) end
    if r.sourceBeltTile then local tl = tile_of(t, r.sourceBeltTile); local b = surface.find_entities_filtered{position = tl, type = {'transport-belt', 'underground-belt'}}[1]; okSrc = b ~= nil and math.abs(a.pickup_position.x - tl.x) < 0.5 and math.abs(a.pickup_position.y - tl.y) < 0.5 end
    if r.sourceChestTile then local tl = tile_of(t, r.sourceChestTile); okSrc = surface.find_entity('steel-chest', tl) ~= nil and math.abs(a.pickup_position.x - tl.x) < 0.5 and math.abs(a.pickup_position.y - tl.y) < 0.5 end
    if r.destChestTile then local tl = tile_of(t, r.destChestTile); okDst = surface.find_entity('steel-chest', tl) ~= nil and math.abs(a.drop_position.x - tl.x) < 0.5 and math.abs(a.drop_position.y - tl.y) < 0.5 end
    if r.destBeltTile then local tl = tile_of(t, r.destBeltTile); okDst = surface.find_entities_filtered{position = tl, type = {'transport-belt', 'underground-belt'}}[1] ~= nil and math.abs(a.drop_position.x - tl.x) < 0.5 and math.abs(a.drop_position.y - tl.y) < 0.5 end
    if r.destBelt then local tl = tile_of(t, r.destBelt); okDst = surface.find_entity('fast-transport-belt', tl) ~= nil and math.abs(a.drop_position.x - tl.x) < 0.5 and math.abs(a.drop_position.y - tl.y) < 0.5 end
    record(t, r.label .. ' #' .. r.inserter, okSrc and okDst, {pickup = a.pickup_position, drop = a.drop_position})
  end
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(t.entities[M.power.entry].get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  -- every pole on one electric network with the entry
  local entry_net = t.entities[M.power.entry].electric_network_id
  local split = {}
  for _, id in ipairs(M.power.poles) do if t.entities[id].electric_network_id ~= entry_net then split[#split + 1] = id end end
  record(t, 'every pole on the entry network', #split == 0, split)
  -- circuit wires: every wire of the blueprint exists; chambers read their contents; every arm keeps its condition
  local COMBINATOR = {['decider-combinator'] = true, ['arithmetic-combinator'] = true}
  local function connector(e, id, spec)
    local c = {[1] = {red = defines.wire_connector_id.circuit_red, comb = defines.wire_connector_id.combinator_input_red}, [2] = {red = defines.wire_connector_id.circuit_green, comb = defines.wire_connector_id.combinator_input_green},
      [3] = {comb = defines.wire_connector_id.combinator_output_red}, [4] = {comb = defines.wire_connector_id.combinator_output_green}, [5] = {red = defines.wire_connector_id.pole_copper}}
    local pick = COMBINATOR[spec.name] and c[id].comb or (c[id].red or c[id].comb)
    return e.get_wire_connector(pick, false)
  end
  local names = {}
  for _, spec in ipairs(T.entities) do names[spec.entity_number] = spec end
  local missing = {}
  for i, w in ipairs(T.wires) do
    local a, b = t.entities[w[1]], t.entities[w[3]]
    local ca, cb = connector(a, w[2], names[w[1]]), connector(b, w[4], names[w[3]])
    if not (ca and cb and ca.is_connected_to(cb)) then missing[#missing + 1] = {w[1], w[2], w[3], w[4]} end
  end
  record(t, 'every wire of the blueprint is in the game (' .. #T.wires .. ' wires)', #missing == 0, {missing = missing})
  for _, m in ipairs(M.machines) do
    local cb = t.entities[m.entity].get_control_behavior()
    record(t, 'chamber reads its contents #' .. m.entity, cb and cb.circuit_read_contents and not cb.include_in_crafting)
  end
  for _, spec in ipairs(T.entities) do
    if spec.control_behavior and spec.control_behavior.circuit_enabled then
      local cb = t.entities[spec.entity_number].get_control_behavior()
      local want = spec.control_behavior.circuit_condition
      local got = cb and cb.circuit_condition
      record(t, 'arm condition as published #' .. spec.entity_number, cb and cb.circuit_enable_disable and got and got.comparator == want.comparator and got.constant == want.constant and got.first_signal and got.first_signal.name == want.first_signal.name, {got = got})
    end
  end
  -- water: every egg chamber's one active input box is joined to a pipe, and the tank to the unbarreler
  for _, m in ipairs(M.machines) do
    if m.recipe == EGG then
      local e = t.entities[m.entity]
      local joined = false
      for _, pc in pairs(e.get_fluid_box_pipe_connections(1) or {}) do if pc.target then joined = true end end
      record(t, 'water pipe joined to egg chamber #' .. m.entity .. ' ' .. m.lineage .. m.key, joined)
    end
  end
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
  local force = game.create_force('egg-cell-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  for _, name in ipairs(T.extraResearch) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, inputs = {}, outputs = {}, phaseData = {}, fixtures = {}, routes = {}, results = {}, phase = 1, phaseStart = 0,
    wrigglers = {}, wrigglerCount = 0, deaths = 0, chambersLost = 0, series = {}}
  record(t, 'surface is the Gleba planet with its own surface properties', surface.get_property('pressure') == 2000, {pressure = surface.get_property('pressure')})
  local inventory = game.create_inventory(1)
  inventory[1].set_stack{name = 'blueprint'}
  require_ok(inventory[1].import_stack(T.blueprint) == 0, 'exact blueprint import')
  local ghosts = inventory[1].build_blueprint{surface = surface, force = force, position = {0, 0}, build_mode = defines.build_mode.forced}
  require_ok(#ghosts == #T.entities, 'blueprint ghost count ' .. #ghosts .. ' expected ' .. #T.entities)
  inventory.destroy()
  local gx, gy, sx, sy = math.huge, math.huge, math.huge, math.huge
  for _, g in pairs(ghosts) do gx = math.min(gx, g.position.x - (g.ghost_prototype.collision_box.left_top.x * 0)); gy = math.min(gy, g.position.y) end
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
  t.externalPole = fixture(t, 'substation', {M.power.externalPole.x + dx + 1, M.power.externalPole.y + dy + 1})
  t.power = fixture(t, 'electric-energy-interface', {M.power.externalPole.x + dx - 3, M.power.externalPole.y + dy + 1})
  set_power(t, true)
  for _, port in ipairs(M.inputs) do t.inputs[#t.inputs + 1] = {port = port, id = port.id, item = port.item, credit = 0, lane = 0} end
  for _, port in ipairs(M.outputs) do t.outputs[#t.outputs + 1] = {port = port, id = port.id, item = port.item, carry = 0} end
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival of #' .. spec.entity_number .. ' ' .. spec.name)
    register(t, spec.entity_number, entity)
  end
  after_build(t)
  -- barrels: the player stocks the three steel chests (the scenario's stock figure; 48 stacks of 10 a chest is the capacity)
  t.chests = {}
  for _, c in ipairs(M.handFed.entities) do local e = t.entities[c.entity]; e.get_inventory(defines.inventory.chest).insert{name = 'water-barrel', count = SC.barrelsPerChest}; t.chests[#t.chests + 1] = e end
end)

-- ---- feed and draw ----------------------------------------------------------------------------------------------------------------------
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
end
local function drain(t, out, mode, tick, ph)
  if mode == 'none' or tick % 4 ~= 0 then return end
  local belt = live(t, out.port.entity)
  if not belt then return end
  local got = 0
  for lane = 1, 2 do
    local line = belt.get_transport_line(lane)
    for _, c in pairs(line.get_contents()) do
      if c.name ~= out.item then ph.foreign[#ph.foreign + 1] = {exit = out.id, item = c.name, count = c.count, second = math.floor((tick - t.phaseStart) / 60)}; line.remove_item{name = c.name, count = c.count}
      else got = got + line.remove_item{name = c.name, count = c.count} end
    end
  end
  ph.drawn[out.id] = (ph.drawn[out.id] or 0) + got
  ph.drawnSecond[out.id] = (ph.drawnSecond[out.id] or 0) + got
end

local function crafts(t)
  local s = {}
  for _, c in ipairs(chamber_list(t)) do s[c.m.entity] = c.e.products_finished end
  return s
end
local function stock(t, list)
  local n = 0
  for _, c in ipairs(t.chests) do n = n + c.get_inventory(defines.inventory.chest).get_item_count('water-barrel') end
  return n
end
local function water_levels(t)
  local w = {}
  for _, m in ipairs(M.machines) do if m.recipe == EGG then local e = live(t, m.entity); w[m.lineage .. m.key] = e and e.get_fluid_count('water') or -1 end end
  local tank = live(t, M.tank); w.tank = tank and tank.get_fluid_count('water') or -1
  return w
end
local function idle_chambers(t)
  local names = {}
  for _, c in ipairs(chamber_list(t)) do
    local fuel, input = {}, {}
    for _, it in pairs(c.e.get_fuel_inventory().get_contents()) do fuel[it.name] = it.count end
    for _, it in pairs(c.e.get_inventory(defines.inventory.crafter_input).get_contents()) do input[it.name] = it.count end
    names[c.m.lineage .. c.m.key] = {status = status_name(c.e), fuel = fuel, input = input, output = (function() local o = {}; for _, it in pairs(c.e.get_output_inventory().get_contents()) do o[it.name] = it.count end; return o end)(), burning = c.e.burner and c.e.burner.remaining_burning_fuel or 0}
  end
  return names
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, fed = {}, drawn = {}, drawnSecond = {}, foreign = {}, minutes = {}, seconds = {}, craftsAtStart = crafts(t), barrelsAtStart = stock(t), eggMax = 0, eggMaxMeasured = 0, ageMax = 0, ageMaxMeasured = 0, firstEggAt = {}, perMax = {A = 0, B = 0, C = 0}, eggSeconds = {}}
  for _, out in ipairs(t.outputs) do ph.seconds[out.id] = {} end
  local wantPower = spec.power ~= false
  if t.powerOn ~= wantPower then set_power(t, wantPower) end
  t.phaseData[index] = ph
  for _, a in ipairs(spec.actions or {}) do if (a.at or 0) == 0 then a.done = false end end
  return ph
end

local function run_action(t, ph, a)
  local detail = {action = a.kind, at = (a.at or 0) / 60}
  if a.kind == 'insert-egg' then insert_egg(t, a.lineage, a.chamber, a.count or 1, a.spoil); detail.lineage = a.lineage
  elseif a.kind == 'insert-nutrients' then insert_nutrients(t, a.lineage, a.chamber, a.count)
  elseif a.kind == 'age-eggs' then detail.touched = age_eggs(t, a.percent, a.lineage, a.inputsOnly, a.limit)
  elseif a.kind == 'kill-lineage' then
    for key, id in pairs(M.chambers[a.lineage]) do local e = live(t, id); if e then e.destroy() end end
    t.killed = t.killed or {}; t.killed[a.lineage] = true; t.killedCount = (t.killedCount or 0) + 3
  elseif a.kind == 'census' then detail.census = egg_census(t)
  end
  detail.eggsAtAction = egg_census(t).total
  ph.actionLog = ph.actionLog or {}; ph.actionLog[#ph.actionLog + 1] = detail
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, draw = spec.draw, fedPerMinute = {}, drawnPerMinute = {}, perMinute = ph.minutes, machines = {}, foreign = ph.foreign, actionLog = ph.actionLog,
    eggMax = ph.eggMax, eggMaxMeasured = ph.eggMaxMeasured, ageMax = ph.ageMax, ageMaxMeasured = ph.ageMaxMeasured, perMax = ph.perMax, eggSeconds = ph.eggSeconds, water = water_levels(t), status = idle_chambers(t), barrelsUsed = ph.barrelsAtStart - stock(t) + (ph.barrelsSupplied or 0), barrelsSupplied = ph.barrelsSupplied or 0, barrelsLeft = stock(t),
    chambersStanding = #chamber_list(t), eggsAtEnd = egg_census(t)}
  for _, in_ in ipairs(t.inputs) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.fed[in_.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.fed[in_.id] or 0) end end
    out.fedPerMinute[in_.id] = {phase = total / minutes, measured = w / window}
  end
  for _, o in ipairs(t.outputs) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.drawn[o.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.drawn[o.id] or 0) end end
    out.drawnPerMinute[o.id] = {phase = total / minutes, measured = w / window, total = total}
  end
  local now = crafts(t)
  for _, c in ipairs(chamber_list(t)) do
    local made = now[c.m.entity] - (ph.craftsAtStart[c.m.entity] or 0)
    local atFrom = ph.craftsAtFrom and ph.craftsAtFrom[c.m.entity] or ph.craftsAtStart[c.m.entity] or 0
    out.machines[#out.machines + 1] = {entity = c.m.entity, role = c.m.role, lineage = c.m.lineage, key = c.m.key, recipe = c.m.recipe, products = made, productsPerMinute = made / minutes, measuredPerMinute = (now[c.m.entity] - atFrom) / window, statusAtEnd = status_name(c.e)}
  end
  if spec.dumpBelts then
    local belts = {}
    for _, b in pairs(t.surface.find_entities_filtered{type = {'transport-belt', 'underground-belt', 'splitter'}}) do
      local n = 0; for i = 1, b.get_max_transport_line_index() do n = n + b.get_transport_line(i).get_item_count() end
      belts[string.format('%d,%d', math.floor(b.position.x - t.offset.x), math.floor(b.position.y - t.offset.y))] = n
    end
    out.belts = belts
  end
  out.trace = ph.trace
  out.peakDetail = ph.peakDetail; out.peakAt = ph.peakAt
  out.wrigglers = {seen = t.wrigglerCount, alive = 0, deaths = t.deaths, list = t.wrigglers, chambersLost = t.chambersLost}
  for _, w in pairs(t.wrigglers) do if not w.died then out.wrigglers.alive = out.wrigglers.alive + 1 end end
  local ex = spec.expect or {}
  for id, floor in pairs(ex.minDrawn or {}) do local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0; record(t, spec.name .. ': ' .. id .. ' at least ' .. floor .. ' per minute', got >= floor - 1e-9, {measured = got, floor = floor}) end
  for id, ceiling in pairs(ex.maxDrawn or {}) do local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0; record(t, spec.name .. ': ' .. id .. ' at most ' .. ceiling .. ' per minute', got <= ceiling + 1e-9, {measured = got, ceiling = ceiling}) end
  for id, r in pairs(ex.rangeFed or {}) do local got = out.fedPerMinute[id] and out.fedPerMinute[id].measured or 0; record(t, spec.name .. ': ' .. id .. ' taken between ' .. r.min .. ' and ' .. r.max .. ' per minute', got >= r.min and got <= r.max, {measured = got}) end
  if ex.eggsMax then record(t, spec.name .. ': eggs in the cell never above ' .. ex.eggsMax .. ' (sampled each second; measured window)', ph.eggMaxMeasured <= ex.eggsMax, {max = ph.eggMaxMeasured, wholePhase = ph.eggMax}) end
  if ex.eggsMin then record(t, spec.name .. ': eggs in the cell at the end at least ' .. ex.eggsMin, out.eggsAtEnd.total >= ex.eggsMin, {eggs = out.eggsAtEnd.total}) end
  if ex.ageMax then record(t, spec.name .. ': no egg older than ' .. ex.ageMax * 15 .. ' minutes (spoil ' .. ex.ageMax .. ')', ph.ageMaxMeasured <= ex.ageMax, {oldest = ph.ageMaxMeasured, minutes = ph.ageMaxMeasured * 15}) end
  if ex.noWrigglers then record(t, spec.name .. ': no wriggler appeared', (ph.wrigglersBorn or 0) == 0, {seen = ph.wrigglersBorn or 0}) end
  if ex.wrigglersDeadWithin then
    local late, alive = {}, 0
    for _, w in pairs(t.wrigglers) do
      if not w.died then alive = alive + 1; late[#late + 1] = {id = w.id, born = w.born} elseif (w.died - w.born) / 60 > ex.wrigglersDeadWithin then late[#late + 1] = {id = w.id, seconds = (w.died - w.born) / 60} end
    end
    record(t, spec.name .. ': every wriggler dead within ' .. ex.wrigglersDeadWithin .. ' s of appearing', #late == 0 and t.wrigglerCount >= (ex.wrigglersMin or 1), {seen = t.wrigglerCount, late = late})
  end
  if ex.allChambersStand then record(t, spec.name .. ': every chamber still standing', out.chambersStanding == #M.machines - (t.killedCount or 0) and t.chambersLost == 0, {standing = out.chambersStanding, lost = t.chambersLost}) end
  if ex.chambersWork then
    local idle = {}
    for _, m in ipairs(out.machines) do if ex.chambersWork[m.lineage] and m.products <= 0 and m.recipe == (ex.chambersWork.recipe or m.recipe) then idle[#idle + 1] = m.lineage .. m.key end end
    record(t, spec.name .. ': chambers of the named lineages crafted', #idle == 0, idle)
  end
  if ex.noCrafts then
    local crafted = {}
    for _, m in ipairs(out.machines) do if m.products > 0 then crafted[#crafted + 1] = {m.lineage .. m.key, m.products} end end
    record(t, spec.name .. ': no chamber crafted', #crafted == 0, crafted)
  end
  if ex.fueled then
    local cold = {}
    for k, v in pairs(out.status) do local n = 0; for _, c in pairs(v.fuel) do n = n + c end; if n < 1 or (k:sub(2, 2) == 'p' and (v.input.bioflux or 0) < 1) then cold[#cold + 1] = k end end
    record(t, spec.name .. ': every chamber has nutrients in its fuel slot and every pack chamber a bioflux', #cold == 0, cold)
  end
  if ex.waterEverywhere then
    local dry = {}
    for k, v in pairs(out.water) do if v <= 0 then dry[#dry + 1] = k end end
    record(t, spec.name .. ': water in the tank and in every egg chamber', #dry == 0, out.water)
  end
  if ex.lineagesCraft then
    for _, lin in ipairs(ex.lineagesCraft) do
      local n = 0
      for _, m in ipairs(out.machines) do if m.lineage == lin and m.recipe == EGG then n = n + m.products end end
      record(t, spec.name .. ': lineage ' .. lin .. ' made egg crafts', n > 0, {crafts = n})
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
    blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure, series = t.series}
  helpers.write_file('egg-cell/native-report.json', helpers.table_to_json(report), false)
  log('EGG_CELL_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_entity_died, function(event)
  local t = storage.run; if not t or t.done then return end
  local e = event.entity
  if not e.valid then return end
  if e.name == WRIGGLER then
    local w = t.wrigglers[e.unit_number]
    if w then w.died = game.tick - t.begin; t.deaths = t.deaths + 1 end
  elseif e.name == 'biochamber' then t.chambersLost = t.chambersLost + 1 end
end)

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('EGG_CELL_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  if rel == (spec.measureFrom or 0) then ph.craftsAtFrom = crafts(t) end
  for _, a in ipairs(spec.actions or {}) do
    if a.waitFor then
      -- run at the first second (from a.at on) when the cell holds at least that many eggs, or at the latest a.maxWait seconds later
      if not a.fired and rel > (a.at or 0) and rel % 60 == 0 and (egg_census(t).total >= a.waitFor or rel >= (a.at or 0) + (a.maxWait or 120) * 60) then a.fired = true; run_action(t, ph, a) end
    elseif (a.at or 0) + 1 == rel then run_action(t, ph, a) end
  end
  for _, in_ in ipairs(t.inputs) do feed(t, in_, spec.feed[in_.id] or 'none', ph) end
  for _, out in ipairs(t.outputs) do drain(t, out, spec.draw[out.id] or 'none', tick, ph) end
  -- wrigglers: the tile they stand on is any, so look at the whole surface
  if rel % 5 == 0 then
    for _, u in pairs(t.surface.find_entities_filtered{name = WRIGGLER}) do
      if not t.wrigglers[u.unit_number] then t.wrigglers[u.unit_number] = {id = u.unit_number, born = tick}; t.wrigglerCount = t.wrigglerCount + 1; ph.wrigglersBorn = (ph.wrigglersBorn or 0) + 1 end
    end
  end
  if spec.trace and rel % spec.trace == 0 then
    ph.trace = ph.trace or {}
    local row = {t = rel / 60}
    for k, v in pairs(idle_chambers(t)) do row[k] = v end
    ph.trace[#ph.trace + 1] = row
  end
  if rel % 60 == 0 then
    for _, out in ipairs(t.outputs) do local s = ph.seconds[out.id]; s[#s + 1] = ph.drawnSecond[out.id] or 0 end
    ph.drawnSecond = {}
    local census = egg_census(t)
    if census.total > ph.eggMax then
      ph.eggMax = census.total
      local d = {}
      for _, c in ipairs(chamber_list(t)) do d[c.m.lineage .. c.m.key] = {i = c.e.get_inventory(defines.inventory.crafter_input).get_item_count(EGG), o = c.e.get_output_inventory().get_item_count(EGG), craft = c.e.crafting_progress > 0 and 1 or 0} end
      for _, r in ipairs(M.routes) do if r.egg then local a = live(t, r.inserter); if a and a.held_stack.valid_for_read then d['hand' .. r.inserter] = a.held_stack.count end end end
      ph.peakDetail = d; ph.peakAt = rel / 60
    end
    if census.oldest > ph.ageMax then ph.ageMax = census.oldest end
    for lin, n in pairs(census.per) do if n > ph.perMax[lin] then ph.perMax[lin] = n end end
    if rel >= (spec.measureFrom or 0) then
      if census.total > ph.eggMaxMeasured then ph.eggMaxMeasured = census.total end
      if census.oldest > ph.ageMaxMeasured then ph.ageMaxMeasured = census.oldest end
    end
    ph.eggSeconds[#ph.eggSeconds + 1] = census.total
    if (rel / 60) % (spec.seriesEvery or 10) == 0 then
      local c = crafts(t)
      local ecr, pcr = 0, 0
      for _, m in ipairs(M.machines) do if m.recipe == EGG then ecr = ecr + (c[m.entity] or 0) else pcr = pcr + (c[m.entity] or 0) end end
      local circuit_eggs, clock, alarm = -1, -1, -1
      local ch = live(t, M.chambers.A.e1) or live(t, M.chambers.B.e1)
      if ch then local net = ch.get_circuit_network(defines.wire_connector_id.circuit_green); if net then circuit_eggs = net.get_signal({type = 'item', name = EGG}) or 0 end end
      local tm = live(t, M.controls.timer.clock)
      if tm then local net = tm.get_circuit_network(defines.wire_connector_id.combinator_output_red); if net then clock = net.get_signal({type = 'virtual', name = 'signal-T'}) or 0 end end
      local al = live(t, M.controls.alarm.alarm)
      if al then local net = al.get_circuit_network(defines.wire_connector_id.combinator_output_red); if net then alarm = net.get_signal({type = 'virtual', name = 'signal-A'}) or 0 end end
      t.series[#t.series + 1] = {circuitEggs = circuit_eggs, clock = clock, alarm = alarm, tick = tick, phase = spec.name, eggs = census.total, A = census.per.A, B = census.per.B, C = census.per.C, oldest = census.oldest, eggCrafts = ecr, packCrafts = pcr, wrigglers = t.wrigglerCount, drawn = ph.drawn[M.outputs[1].id] or 0, barrels = stock(t)}
    end
    if rel % PER_MINUTE == 0 then
      -- the player keeps the three chests stocked: top each up to the starting figure, count what was added
      for _, ch in ipairs(t.chests) do
        local inv = ch.get_inventory(defines.inventory.chest)
        local missing = SC.barrelsPerChest - inv.get_item_count('water-barrel')
        if missing > 0 then ph.barrelsSupplied = (ph.barrelsSupplied or 0) + inv.insert{name = 'water-barrel', count = missing} end
      end
      -- and empties the three return chests (the empty barrels go back to be filled)
      for _, id in ipairs(M.handFed.returnChests) do local ch = live(t, id); if ch then ch.get_inventory(defines.inventory.chest).clear() end end
      local row = {fed = {}, drawn = {}}
      for id, v in pairs(ph.fed) do row.fed[id] = v - (ph.lastFed and ph.lastFed[id] or 0) end
      for id, v in pairs(ph.drawn) do row.drawn[id] = v - (ph.lastDrawn and ph.lastDrawn[id] or 0) end
      ph.minutes[#ph.minutes + 1] = row
      ph.lastFed, ph.lastDrawn = {}, {}
      for id, v in pairs(ph.fed) do ph.lastFed[id] = v end
      for id, v in pairs(ph.drawn) do ph.lastDrawn[id] = v end
    end
  end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
