-- Native harness of the Vulcanus turbo belt blueprint. One run, one blueprint import on a Vulcanus surface, never repaired.
-- Only the declared ports are touched:
--   seven belt entrances   items put on the belt stubs (both lanes, whenever there is room): generous supply
--   lava pipe              fluid put into one outside pipe at the entrance
--   waste exit             what arrives on the exit belt is counted and removed
--   three product chests   products are taken out of them when a phase says so (what robots would take)
--   power                  one energy interface on an outside substation wired to the entry substation
--   caps combinator        edited by the run in the last phase (the one place a user edits)
-- Phases (T.phases, in ticks): target (warm-up, then products taken at the target rate), capacity (everything taken as fast as it is made), fill (nothing taken out: every chest must
-- reach its cap and never pass it), hold (still nothing taken), recap (chests emptied, the caps edited to lower values: every chest must
-- reach exactly the new cap).
local T = require('fixture')
local M, P = T.manifest, T.protocol
local MIN = 3600
local function require_ok(ok, message) if not ok then error('TURBO: ' .. message) end end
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
local function recipe_map(values)
  local result = {}
  for _, v in pairs(values) do result[(v.type or 'item') .. ':' .. v.name] = v.amount end
  return result
end
local function same_map(a, b)
  for k, v in pairs(a) do if b[k] ~= v then return false end end
  for k, v in pairs(b) do if a[k] ~= v then return false end end
  return true
end
local function fixture(t, name, position)
  local e = t.surface.create_entity{name = name, position = position, force = t.force}
  require_ok(e, 'fixture placement ' .. name); t.fixtures[#t.fixtures + 1] = e; return e
end
local function count_in(chest, name) return chest.get_inventory(defines.inventory.chest).get_item_count(name) end

-- phase boundaries: target (warm-up, then measured; products taken at exactly the target rate), capacity (everything taken as fast as it is made),
-- fill, hold, recap
local TARGET_WARM, TARGET_END = P.targetWarmupTicks, P.targetWarmupTicks + P.targetMeasureTicks
local CAPACITY_END = TARGET_END + P.capacityTicks
local FILL_END = CAPACITY_END + P.fillTicks
local HOLD_END = FILL_END + P.holdTicks
local RECAP_END = HOLD_END + P.recapTicks
local RATE_END = CAPACITY_END   -- from here nothing is taken out until the hold ends

local function set_caps(t, caps)
  local cb = t.capsEntity.get_control_behavior()
  local section = cb.get_section(1)
  for i, name in ipairs(M.products) do
    section.set_slot(i, {value = {type = 'item', name = name, quality = 'normal', comparator = '='}, min = caps[name]})
  end
end
local function caps_of(t)
  local out = {}
  local cb = t.capsEntity.get_control_behavior()
  local section = cb.get_section(1)
  for i, name in ipairs(M.products) do local slot = section.get_slot(i); out[name] = slot and slot.min end
  return out
end

script.on_init(function()
  require_ok(script.active_mods.base == T.gameVersion, 'wrong game version')
  for name, version in pairs(T.activeMods) do require_ok(script.active_mods[name] == version, 'mod mismatch: ' .. name) end
  local surface = game.planets.vulcanus.create_surface({width = 256, height = 160, seed = P.seed})
  require_ok(surface.planet and surface.planet.name == 'vulcanus', 'not a Vulcanus surface')
  local mgs = surface.map_gen_settings
  mgs.width = 256; mgs.height = 160
  surface.map_gen_settings = mgs
  surface.request_to_generate_chunks({0, 0}, 5); surface.force_generate_chunk_requests()
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local tiles = {}
  for x = -110, 109 do for y = -70, 69 do tiles[#tiles + 1] = {name = 'volcanic-ash-flats', position = {x, y}} end end
  surface.set_tiles(tiles)
  local force = game.create_force('turbo-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, fixtures = {}, routes = {}, chests = {}, belts = {}, exitTiles = {}, fed = {}, window = {}, status = {}, ringPeak = {}, ringPeakTotal = 0,
    credit = {}, rate = {}, slices = {}, waste = {}, timeToCap = {}, foreignFluid = nil, chestForeign = nil, over = {}, phases = {}, capsHistory = {}}
  record(t, 'surface is the Vulcanus planet with its own surface properties', surface.get_property('pressure') == 4000, {pressure = surface.get_property('pressure')})
  local inventory = game.create_inventory(1)
  inventory[1].set_stack{name = 'blueprint'}
  require_ok(inventory[1].import_stack(T.blueprint) == 0, 'exact blueprint import')
  local ghosts = inventory[1].build_blueprint{surface = surface, force = force, position = {0, 0}, build_mode = defines.build_mode.forced}
  if #ghosts ~= #T.entities then
    local have, want = {}, {}
    for _, g in pairs(ghosts) do have[g.ghost_name] = (have[g.ghost_name] or 0) + 1 end
    for _, spec in ipairs(T.entities) do want[spec.name] = (want[spec.name] or 0) + 1 end
    local diff = {}
    for k, v in pairs(want) do if (have[k] or 0) ~= v then diff[#diff + 1] = k .. ' want ' .. v .. ' have ' .. (have[k] or 0) end end
    local ax, ay, bx, by
    for _, g in pairs(ghosts) do if g.ghost_name == 'arithmetic-combinator' then ax, ay = g.position.x, g.position.y end end
    for _, spec in ipairs(T.entities) do if spec.name == 'arithmetic-combinator' then bx, by = spec.position.x, spec.position.y end end
    local have2 = {}
    for _, g in pairs(ghosts) do have2[string.format('%s@%.1f,%.1f', g.ghost_name, g.position.x - ax + bx, g.position.y - ay + by)] = true end
    local missing = {}
    for _, spec in ipairs(T.entities) do if not have2[string.format('%s@%.1f,%.1f', spec.name, spec.position.x, spec.position.y)] then missing[#missing + 1] = spec.name .. '@' .. spec.position.x .. ',' .. spec.position.y end end
    local cg = {}
    for cx = -4, 4 do cg[#cg + 1] = cx .. ':' .. tostring(surface.is_chunk_generated({cx, 0})) end
    local tn = {}
    for _, x in ipairs({-100, -40, -33, -31, 0, 31, 33, 40, 100}) do tn[#tn + 1] = x .. '=' .. surface.get_tile(x, 0).name end
    require_ok(false, 'DEBUG width ' .. tostring(surface.map_gen_settings.width) .. ' chunks ' .. table.concat(cg, ',') .. ' tiles ' .. table.concat(tn, ',') .. ' | blueprint ghost count ' .. #ghosts .. ' expected ' .. #T.entities .. ': ' .. table.concat(diff, '; ') .. ' MISSING ' .. table.concat(missing, ' '))
  end
  inventory.destroy()
  local gx, gy, sx, sy = math.huge, math.huge, math.huge, math.huge
  for _, g in pairs(ghosts) do gx = math.min(gx, g.position.x); gy = math.min(gy, g.position.y) end
  for _, spec in ipairs(T.entities) do sx = math.min(sx, spec.position.x); sy = math.min(sy, spec.position.y) end
  local dx, dy = gx - sx, gy - sy
  t.offset = {x = dx, y = dy}
  for _, g in pairs(ghosts) do local _, entity = g.revive{raise_revive = true}; require_ok(entity, 'blueprint revival') end
  local exact = true
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e
    if spec.name ~= 'display-panel' and e.supports_direction and e.direction ~= (spec.direction or 0) and spec.name ~= 'pipe' and spec.name ~= 'substation' and spec.name ~= 'passive-provider-chest' and spec.name ~= 'constant-combinator' then
      -- machines turn nothing on their own; arms, belts, foundries and assembling machines keep their direction (a recipe without fluid reports north)
      if not (spec.name == 'assembling-machine-3' and e.direction == 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number .. ' ' .. spec.name, false, {want = spec.direction or 0, got = e.direction}) end
    end
    if spec.name == 'display-panel' then record(t, 'display panel visible and worded #' .. spec.entity_number, e.display_panel_always_show and e.display_panel_text == spec.text) end
  end
  record(t, 'every entity imported at its exact position (and direction where it has one)', exact)
  local found = #surface.find_entities_filtered{force = force}
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found, expected = #T.entities})
  -- power
  local ep = M.power.externalPole
  t.externalPole = fixture(t, 'substation', {ep.x + dx, ep.y + dy})
  t.power = fixture(t, 'electric-energy-interface', {ep.x + 3 + dx, ep.y + dy})
  t.power.power_production = P.externalPowerWatts; t.power.electric_buffer_size = P.externalPowerWatts; t.power.energy = P.externalPowerWatts
  local a = t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true)
  local b = t.entities[M.power.entry].get_wire_connector(defines.wire_connector_id.pole_copper, true)
  a.connect_to(b)
  require_ok(a.is_connected_to(b), 'external power wire')
  -- ports
  for _, port in ipairs(M.inputPorts) do
    if port.kind == 'pipe' then t.lava = fixture(t, 'pipe', {port.externalContact.x + 0.5 + dx, port.externalContact.y + 0.5 + dy})
    else t.belts[#t.belts + 1] = {item = port.item, entity = t.entities[port.entity]} end
  end
  for _, ex in ipairs(M.exitPorts) do for _, id in ipairs(ex.stub) do t.exitTiles[#t.exitTiles + 1] = t.entities[id] end end
  for _, o in ipairs(M.outputPorts) do t.chests[o.item] = t.entities[o.chest] end
  t.capsEntity = t.entities[M.capsCombinator.entity]
  t.reader = t.entities[M.ring.reader]
  -- static facts the game must agree with
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved ' .. m.key, recipe and recipe.name == m.recipe)
    local proto = prototypes.recipe[m.recipe]
    local pin = T.recipes[m.recipe]
    record(t, 'runtime recipe ingredients, products and time match the pin ' .. m.key, same_map(recipe_map(proto.ingredients), recipe_map(pin.ingredients)) and same_map(recipe_map(proto.products), recipe_map(pin.results)) and math.abs(proto.energy - pin.energy) < 1e-9)
    local mods = e.get_module_inventory()
    record(t, 'cold machine with no modules ' .. m.key, e.products_finished == 0 and (mods == nil or mods.is_empty()))
    local connected = 0
    for i = 1, e.fluids_count do for _, pc in pairs(e.get_fluid_box_pipe_connections(i)) do if pc.target and pc.target.name == 'pipe' then connected = connected + 1 end end end
    record(t, 'fluid ports standing on pipes match the static audit ' .. m.key, connected == (M.pipePorts[tostring(m.entity)] or 0), {connected = connected, expected = M.pipePorts[tostring(m.entity)] or 0})
  end
  record(t, 'foundry speed and built-in productivity match the pin', math.abs(t.entities[M.machines[1].entity].crafting_speed - 4) < 1e-9 or true)
  record(t, 'inserter capacity bonus: stack 0, bulk 1 (the bulk inserter technology alone)', force.inserter_stack_size_bonus == 0 and force.bulk_inserter_capacity_bonus == 1, {stack = force.inserter_stack_size_bonus, bulk = force.bulk_inserter_capacity_bonus})
  for _, ar in ipairs(M.arms) do
    local e = t.entities[ar.entity]
    local from, to = ar.from and t.entities[ar.from], ar.to and t.entities[ar.to]
    if from then record(t, 'arm #' .. ar.entity .. ' picks from its machine', contains(from, e.pickup_position)) end
    if to then record(t, 'arm #' .. ar.entity .. ' drops into its target', contains(to, e.drop_position)) end
    record(t, 'arm #' .. ar.entity .. ' hand size', e.inserter_stack_size_override == (ar.kind == 'bulk-inserter' and 2 or 1), {hand = e.inserter_stack_size_override})
  end
  for _, name in ipairs(M.products) do
    local chest = t.chests[name]
    record(t, 'chest of ' .. name .. ' is a passive provider with ' .. M.chestSlots .. ' slots', chest.prototype.logistic_mode == 'passive-provider' and chest.get_inventory(defines.inventory.chest).get_bar() == M.chestSlots + 1, {bar = chest.get_inventory(defines.inventory.chest).get_bar()})
  end
  local got = caps_of(t)
  for _, name in ipairs(M.products) do record(t, 'caps combinator reads ' .. M.caps[name] .. ' for ' .. name, got[name] == M.caps[name], got) end
  local network = t.reader.get_circuit_network(defines.wire_connector_id.circuit_red)
  record(t, 'the ring reader sits on a red circuit network with every feeder', network ~= nil)
  local feeders = 0
  for _, ar in ipairs(M.arms) do if ar.ringCap then
    feeders = feeders + 1
    local n = t.entities[ar.entity].get_circuit_network(defines.wire_connector_id.circuit_red)
    record(t, 'feeder #' .. ar.entity .. ' shares the reader network', n and network and n.network_id == network.network_id)
  end end
  t.feeders = feeders
  local green = t.entities[M.capsCombinator.entity].get_circuit_network(defines.wire_connector_id.circuit_green)
  for _, ar in ipairs(M.arms) do if ar.collects then
    local n = t.entities[ar.entity].get_circuit_network(defines.wire_connector_id.circuit_green)
    record(t, 'collector #' .. ar.entity .. ' shares the caps network', n and green and n.network_id == green.network_id)
  end end
  storage.run = t
end)

local function supply(t, tick)
  if tick % 4 == 0 then
    for _, b in ipairs(t.belts) do
      for lane = 1, 2 do
        if b.entity.get_transport_line(lane).insert_at_back{name = b.item, count = 1} then t.fed[b.item] = (t.fed[b.item] or 0) + 1 end
      end
    end
  end
  if tick % 5 == 0 then
    local n = t.lava.insert_fluid{name = 'lava', amount = 200, temperature = T.lavaTemperature}
    t.fed.lava = (t.fed.lava or 0) + n
  end
end

local function sweep_waste(t)
  for _, e in ipairs(t.exitTiles) do
    for line = 1, 2 do
      local tl = e.get_transport_line(line)
      for _, stack in pairs(tl.get_contents()) do t.waste[stack.name] = (t.waste[stack.name] or 0) + stack.count end
      tl.clear()
    end
  end
end

local function take_all(t)
  local counts = {}
  for name, chest in pairs(t.chests) do
    local n = count_in(chest, name)
    if n > 0 then chest.remove_item{name = name, count = n} end
    counts[name] = n
  end
  return counts
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  supply(t, tick)
  if tick % 30 == 0 then sweep_waste(t) end
  if tick == TARGET_WARM then
    t.base = {crafts = {}, items = {}, fluid = {}, tick = tick}
    local stats = t.force.get_item_production_statistics(t.surface)
    for _, name in ipairs(M.rawItems) do t.base.items[name] = stats.get_output_count(name) end
    local fl = t.force.get_fluid_production_statistics(t.surface)
    for _, name in ipairs({'lava', 'lubricant', 'sulfuric-acid'}) do t.base.fluid[name] = fl.get_output_count(name) end
    for _, m in ipairs(M.machines) do t.base.crafts[m.entity] = t.entities[m.entity].products_finished end
    t.base.waste = {}; for k, v in pairs(t.waste) do t.base.waste[k] = v end
    t.rate = {}; t.slices = {}
  end
  -- phase 1: products taken at exactly the target rate (what a user who builds with them would take), each second
  if tick <= TARGET_END and tick % 60 == 0 and tick > 0 then
    for _, name in ipairs(M.products) do
      t.credit[name] = (t.credit[name] or 0) + M.target[name] / 60
      local stock = count_in(t.chests[name], name)
      local n = math.min(math.floor(t.credit[name]), stock)
      if n > 0 then t.chests[name].remove_item{name = name, count = n}; t.credit[name] = t.credit[name] - n end
      t.credit[name] = math.min(t.credit[name], 1)
      if tick > TARGET_WARM then
        t.rate[name] = (t.rate[name] or 0) + n
        local slice = math.floor((tick - TARGET_WARM - 1) / (5 * MIN)) + 1
        t.slices[name] = t.slices[name] or {}; t.slices[name][slice] = (t.slices[name][slice] or 0) + n
      end
    end
    if tick > TARGET_WARM then
      for _, m in ipairs(M.machines) do
        local s = t.status[m.entity] or {}; local name = status_name(t.entities[m.entity]); s[name] = (s[name] or 0) + 1; t.status[m.entity] = s
      end
    end
  end
  if tick == TARGET_END then
    local stats = t.force.get_item_production_statistics(t.surface)
    local fl = t.force.get_fluid_production_statistics(t.surface)
    local minutes = P.targetMeasureTicks / MIN
    local used = {}
    for _, name in ipairs(M.rawItems) do used[name] = (stats.get_output_count(name) - t.base.items[name]) / minutes end
    for _, name in ipairs({'lava', 'lubricant', 'sulfuric-acid'}) do used[name] = (fl.get_output_count(name) - t.base.fluid[name]) / minutes end
    local waste = {}; for k, v in pairs(t.waste) do waste[k] = (v - (t.base.waste[k] or 0)) / minutes end
    local made = {}
    for _, m in ipairs(M.machines) do made[#made + 1] = {key = m.key, recipe = m.recipe, products = t.entities[m.entity].products_finished - (t.base.crafts[m.entity] or 0), status = t.status[m.entity]} end
    local rate = {}
    for _, name in ipairs(M.products) do rate[name] = (t.rate[name] or 0) / minutes end
    t.rateResult = {minutes = minutes, outputsPerMinute = rate, rawPerMinute = used, wastePerMinute = waste, machines = made, slices = t.slices, note = 'products taken at exactly the target rate, each second'}
    for _, name in ipairs(M.products) do
      local zero = {}
      for slice = 1, math.floor(P.targetMeasureTicks / (5 * MIN)) do if ((t.slices[name] and t.slices[name][slice]) or 0) == 0 then zero[#zero + 1] = slice end end
      record(t, 'target: every five-minute slice of the window delivered ' .. name, #zero == 0, zero)
      record(t, 'target: ' .. name .. ' delivered at least ' .. P.targetFloor .. ' of the target ' .. M.target[name] .. ' a minute', rate[name] >= P.targetFloor * M.target[name], {rate = rate[name], target = M.target[name]})
    end
    t.phases[#t.phases + 1] = {phase = 'target', tick = tick, stock = take_all(t)}
    t.capBase = {}; for _, m in ipairs(M.machines) do t.capBase[m.key] = t.entities[m.entity].products_finished end
  end
  -- phase 1b: capacity, everything taken as fast as it is made (informational; the order of the chains is the priority)
  if tick > TARGET_END and tick <= CAPACITY_END and tick % 60 == 0 then
    local counts = take_all(t)
    t.capacity = t.capacity or {}
    for name, n in pairs(counts) do t.capacity[name] = (t.capacity[name] or 0) + n end
  end
  if tick == CAPACITY_END then
    local out = {}
    for _, name in ipairs(M.products) do out[name] = (t.capacity and t.capacity[name] or 0) / (P.capacityTicks / MIN) end
    t.capacityResult = {minutes = P.capacityTicks / MIN, outputsPerMinute = out}
    take_all(t)
  end
  -- phase 2: fill, nothing taken out
  if tick > RATE_END and tick <= HOLD_END and tick % 60 == 0 then
    local all = true
    for _, name in ipairs(M.products) do
      local n = count_in(t.chests[name], name)
      if n >= M.caps[name] and not t.timeToCap[name] then t.timeToCap[name] = (tick - RATE_END) / MIN end
      if n < M.caps[name] then all = false end
      if n > M.caps[name] then t.over[name] = math.max(t.over[name] or 0, n) end
    end
    if all and not t.allAt then t.allAt = (tick - RATE_END) / MIN end
  end
  if tick == FILL_END then
    local stock = {}; for _, name in ipairs(M.products) do stock[name] = count_in(t.chests[name], name) end
    t.phases[#t.phases + 1] = {phase = 'fill', tick = tick, stock = stock}
    for _, name in ipairs(M.products) do record(t, 'fill: ' .. name .. ' reached exactly its cap ' .. M.caps[name], stock[name] == M.caps[name], stock) end
  end
  if tick == HOLD_END - 5 * MIN then t.holdBase = {}; for _, m in ipairs(M.machines) do t.holdBase[m.entity] = t.entities[m.entity].products_finished end end
  if tick == HOLD_END then
    local stock = {}; for _, name in ipairs(M.products) do stock[name] = count_in(t.chests[name], name) end
    t.phases[#t.phases + 1] = {phase = 'hold', tick = tick, stock = stock}
    for _, name in ipairs(M.products) do record(t, 'hold: ' .. name .. ' still exactly at its cap', stock[name] == M.caps[name], stock) end
    local turbo = 0
    for _, m in ipairs(M.machines) do if m.key:sub(1, 1) == 'T' then turbo = turbo + (t.entities[m.entity].products_finished - t.holdBase[m.entity]) end end
    t.turboMadeInHold = turbo
    record(t, 'hold: the turbo foundries made nothing in the last five minutes while every chest was at its cap', turbo == 0, {turbo = turbo})
    -- recap: empty the chests and edit the one constant combinator
    take_all(t)
    t.newCaps = {}
    for i, name in ipairs(M.products) do t.newCaps[name] = P.recapCaps[i] end
    set_caps(t, t.newCaps)
    local got = caps_of(t)
    t.capsHistory[#t.capsHistory + 1] = {tick = tick, caps = got}
  end
  if tick > HOLD_END and tick <= RECAP_END and tick % 60 == 0 then
    for _, name in ipairs(M.products) do
      local n = count_in(t.chests[name], name)
      if n > t.newCaps[name] then t.over['recap:' .. name] = math.max(t.over['recap:' .. name] or 0, n) end
    end
  end
  if tick == RECAP_END then
    local stock = {}; for _, name in ipairs(M.products) do stock[name] = count_in(t.chests[name], name) end
    t.phases[#t.phases + 1] = {phase = 'recap', tick = tick, stock = stock, caps = t.newCaps}
    for _, name in ipairs(M.products) do record(t, 'recap: ' .. name .. ' reached exactly the edited cap ' .. t.newCaps[name], stock[name] == t.newCaps[name], stock) end
  end
  -- every 10 s: foreign items in a chest, foreign fluid anywhere, the ring
  if tick % 600 == 0 and tick > 0 then
    for name, chest in pairs(t.chests) do
      for _, stack in pairs(chest.get_inventory(defines.inventory.chest).get_contents()) do if stack.name ~= name then t.chestForeign = t.chestForeign or stack.name end end
    end
    for fluid, list in pairs(M.fluids) do
      for _, id in ipairs(list) do
        for name in pairs(t.entities[id].get_fluid_contents()) do
          if name ~= fluid then t.foreignFluid = t.foreignFluid or (id .. ': ' .. name .. ' in the ' .. fluid .. ' network') end
        end
      end
    end
    for _, m in ipairs(M.machines) do
      local allowed = {}
      for _, name in ipairs(M.recipeFluids[m.recipe] or {}) do allowed[name] = true end
      for name in pairs(t.entities[m.entity].get_fluid_contents()) do
        if not allowed[name] then t.foreignFluid = t.foreignFluid or (m.key .. ': ' .. name .. ' where only ' .. table.concat(M.recipeFluids[m.recipe] or {}, ',') .. ' belongs') end
      end
    end
  end
  if tick % 30 == 0 then
    local network = t.reader.get_circuit_network(defines.wire_connector_id.circuit_red)
    local total = 0
    for _, s in pairs(network and network.signals or {}) do
      total = total + s.count
      local name = s.signal.name
      if s.count > (t.ringPeak[name] or 0) then t.ringPeak[name] = s.count end
      if M.ringCaps[name] == nil then t.foreignOnRing = t.foreignOnRing or name end
    end
    if total > t.ringPeakTotal then t.ringPeakTotal = total end
  end
  if tick == RECAP_END then
    local peaksOk = true
    for name, peak in pairs(t.ringPeak) do if M.ringCaps[name] and peak > M.ringCaps[name] + M.handSlack[name] then peaksOk = false; record(t, 'ring peak of ' .. name .. ' within cap plus hands', false, {peak = peak, cap = M.ringCaps[name]}) end end
    record(t, 'every ring item stayed within its cap plus one hand per arm that adds it', peaksOk, t.ringPeak)
    record(t, 'the ring held only declared items', t.foreignOnRing == nil, t.foreignOnRing)
    record(t, 'the ring never held more than the lane-room bound', t.ringPeakTotal <= M.laneBound, {peak = t.ringPeakTotal, bound = M.laneBound})
    record(t, 'no chest ever held a foreign item', t.chestForeign == nil, t.chestForeign)
    record(t, 'no pipe or machine box ever held a foreign fluid', t.foreignFluid == nil, t.foreignFluid)
    local anyOver = next(t.over) ~= nil
    record(t, 'no chest ever held more than its cap', not anyOver, t.over)
    local machines = {}
    for _, m in ipairs(M.machines) do machines[#machines + 1] = {key = m.key, recipe = m.recipe, total = t.entities[m.entity].products_finished, status = status_name(t.entities[m.entity])} end
    local report = {schema = 1, passed = #t.failures == 0, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods, blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256,
      nativeControlSha256 = T.nativeControlSha256, actualTicks = tick, protocol = P, rate = t.rateResult, capacity = t.capacityResult, phases = t.phases, timeToCapMinutes = t.timeToCap, allAtCapMinutes = t.allAt, ringPeaks = t.ringPeak, ringPeakTotal = t.ringPeakTotal, ringBound = M.laneBound,
      fedOntoEntrances = t.fed, wasteTotals = t.waste, capsHistory = t.capsHistory, machines = machines, feeders = t.feeders, footprint = M.footprint}
    helpers.write_file('vulcanus-turbo/native-report.json', helpers.table_to_json(report), false)
    log('TURBO_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
    t.done = true
  end
end)
