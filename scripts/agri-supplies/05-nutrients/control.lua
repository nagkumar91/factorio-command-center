-- Native harness of the nutrients blueprint (agricultural loop, brief 5). One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. Around it stand only the declared stand-ins: the two bioflux chambers of
-- brief 4 (BF1, BF2) with their inserters and the bioflux drain belt, and outside power (one energy interface on an outside substation wired to the
-- declared power connection). The consumers are drains on the declared belt-end tiles (N1, N2, N3 and the north gate): each takes its figure a
-- minute, one item at a time, and the harness counts what it could not take. Nothing is hand-fed after the first tick except the start stock.
-- The scenario is a list of phases; per phase the harness records what each drain took, the nutrients made, the status of the chambers,
-- the age of the nutrients on the belts, what spoiled and where it went.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600
M.trunkSet = {}
for _, id in ipairs(M.trunkBelts) do M.trunkSet[id] = true end
local RATE_TICKS = 4

local function require_ok(ok, message) if not ok then error('AGRI_NUTRIENTS: ' .. message) end end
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
local function contents_map(inv)
  local out = {}
  for _, c in pairs(inv.get_contents()) do out[c.name] = (out[c.name] or 0) + c.count end
  return out
end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
  t.powerOn = on
end
local function fixture(t, name, position, extra)
  local spec = {name = name, position = position, force = t.force}
  for k, v in pairs(extra or {}) do spec[k] = v end
  local e = t.surface.create_entity(spec)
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
local function insert_modules(e, count)
  local n = e.get_module_inventory().insert{name = T.module, count = count}
  require_ok(n == count, 'module insertion ' .. e.name .. ' ' .. n)
end

-- Everything stands: the import checks.
local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name ~= 'display-panel' and spec.name ~= 'substation' and spec.name ~= 'biochamber' and spec.name ~= 'passive-provider-chest' then
      if e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
    end
    if spec.name == 'display-panel' then record(t, 'display panel visible #' .. spec.entity_number, e.display_panel_always_show and e.display_panel_text == spec.text) end
    if spec.name == 'turbo-underground-belt' then record(t, 'tunnel half type #' .. spec.entity_number, e.belt_to_ground_type == (spec.type or 'input'), {type = e.belt_to_ground_type}) end
    if spec.name == 'turbo-splitter' then
      local f = e.splitter_filter
      local want = spec.filter and spec.filter.name or nil
      record(t, 'splitter filter and priority as published #' .. spec.entity_number, ((f and f.name) or nil) == want and (spec.output_priority == nil or e.splitter_output_priority == spec.output_priority), {filter = f and f.name, priority = e.splitter_output_priority})
    end
    if spec.name == 'fast-inserter' or spec.name == 'bulk-inserter' then
      local want, got, same = spec.filters or {}, {}, true
      for i = 1, 5 do local f = e.get_filter(i); got[#got + 1] = f and f.name or nil end
      if #got ~= #want then same = false end
      for i, name in ipairs(want) do if got[i] ~= name then same = false end end
      if #want > 0 and not e.use_filters then same = false end
      record(t, 'inserter filter as published #' .. spec.entity_number, same, {filters = got})
    end
  end
  record(t, 'every entity imported at its exact position, direction and filter', exact, {entities = count})
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved #' .. m.entity .. ' ' .. m.recipe, recipe and recipe.name == m.recipe)
    for _, name in ipairs({m.recipe, 'bioflux'}) do record(t, 'recipe enabled by the researched closure alone ' .. name, force.recipes[name].enabled) end
    for name, expected in pairs(T.recipePrototypes) do
      local proto = prototypes.recipe[name]
      record(t, 'runtime recipe ingredients and products match the pin ' .. name, same_map(recipe_map(proto.ingredients), recipe_map(expected.ingredients)) and same_map(recipe_map(proto.products), recipe_map(expected.results)) and math.abs(proto.energy - expected.energy) < 1e-9, {runtime = proto.products, pinned = expected.results})
    end
    record(t, 'the chamber holds exactly the four modules of the blueprint #' .. m.entity, e.get_module_inventory().get_item_count(T.module) == T.modules and e.products_finished == 0, {modules = e.get_module_inventory().get_item_count(T.module)})
    record(t, 'crafting speed matches the pin (1.2 with four modules) #' .. m.entity, math.abs(e.crafting_speed - T.machineSpeed) < 1e-9, {speed = e.crafting_speed})
    record(t, 'productivity is the base 50% plus four productivity-module-2 (1.74) #' .. m.entity, math.abs(e.productivity_bonus - T.productivity) < 1e-9, {bonus = e.productivity_bonus})
    record(t, 'the surface lets the machine work (Gleba, pressure 2000)', t.surface.get_property('pressure') == 2000, {pressure = t.surface.get_property('pressure')})
  end
  record(t, 'inserter capacity bonus is zero for this force', force.inserter_stack_size_bonus == 0 and force.bulk_inserter_capacity_bonus == T.bulkBonus, {stack = force.inserter_stack_size_bonus, bulk = force.bulk_inserter_capacity_bonus})
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local source, dest
    if r.sourceEntity then source = t.entities[r.sourceEntity] else for _, id in ipairs(r.sourceBelts) do local b = t.entities[id]; if contains(b, a.pickup_position) then source = b end end end
    if r.destEntity then dest = t.entities[r.destEntity] elseif r.external then dest = t.fix[r.external.label] else for _, id in ipairs(r.destBelts) do local b = t.entities[id]; if contains(b, a.drop_position) then dest = b end end end
    record(t, r.label .. ' #' .. r.inserter, source and dest and contains(source, a.pickup_position) and contains(dest, a.drop_position))
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  for _, f in ipairs(T.fixtureInserters) do
    local a = t.fix[f.id]
    record(t, 'stand-in inserter ' .. f.id .. ' takes from ' .. f.from .. ' and drops on ' .. f.to, contains(t.fix[f.from], a.pickup_position) and contains(t.fix[f.to], a.drop_position), {pickup = a.pickup_position, drop = a.drop_position})
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  for _, w in ipairs(M.power.wires) do
    record(t, 'substations #' .. w[1] .. ' and #' .. w[2] .. ' joined by a wire', t.entities[w[1]].get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(t.entities[w[2]].get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  end
  local fuel = t.entities[M.machines[1].entity].get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not bioflux or spoilage', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = 'bioflux', count = 1} and not fuel.can_insert{name = 'spoilage', count = 1})
end

local function build_stand_ins(t)
  local dx, dy = t.offset.x, t.offset.y
  t.fix = {}
  for _, c in ipairs(T.fixtures.chambers) do
    local e = fixture(t, 'biochamber', {c.tile.x + 1.5 + dx, c.tile.y + 1.5 + dy})
    e.set_recipe(c.recipe)
    insert_modules(e, T.modules)
    t.fix[c.id] = e
    t.chambers[#t.chambers + 1] = {id = c.id, entity = e, topUp = c.topUp, hand = c.hand}
  end
  for _, f in ipairs(T.fixtureInserters) do
    t.fix[f.id] = fixture(t, f.name, {f.tile.x + 0.5 + dx, f.tile.y + 0.5 + dy}, {direction = f.direction})
  end
  local d = T.fixtures.drainBelt
  t.fix[d.id] = fixture(t, 'turbo-transport-belt', {d.tile.x + 0.5 + dx, d.tile.y + 0.5 + dy}, {direction = d.direction})
  t.fix['BF1 (brief 4)'] = t.fix.BF1; t.fix['BF2 (brief 4)'] = t.fix.BF2
  t.fix.NC = t.entities[M.machines[1].entity]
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
  local force = game.create_force('agri-nutrients-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, drains = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, chambers = {}, results = {}, phase = 1, phaseStart = 0}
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
  t.power = fixture(t, 'electric-energy-interface', {M.power.externalPole.x + dx - 3, M.power.externalPole.y + dy})
  set_power(t, true)
  for _, d in ipairs(T.drains) do
    t.drains[#t.drains + 1] = {id = d.id, item = d.item, entityId = d.entity, fixtureBelt = d.fixtureBelt, perMinute = d.perMinute, credit = 0, cleans = d.cleans}
  end
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival')
    register(t, spec.entity_number, entity)
  end
  -- the proxies of the module requests (nothing builds them here): remove them and place the modules as the request would
  for _, proxy in pairs(surface.find_entities_filtered{name = 'item-request-proxy'}) do proxy.destroy() end
  for _, spec in ipairs(T.entities) do if spec.items then insert_modules(t.entities[spec.entity_number], T.modules) end end
  build_stand_ins(t)
  after_build(t)
  local found = #surface.find_entities_filtered{force = force} - #t.fixtures
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found})
  -- the only hand-fed nutrients of the whole run: one start stock in each chamber's fuel slot
  local function hand(e, n) if n > 0 then require_ok(e.get_fuel_inventory().insert{name = 'nutrients', count = n} == n, 'hand fuel') end end
  hand(t.entities[M.machines[1].entity], T.hand.NC)
  for _, c in ipairs(t.chambers) do hand(c.entity, c.hand) end
  t.handFed = T.hand.NC + (T.hand.BF1 or 0) + (T.hand.BF2 or 0)
end)

-- A consumer: takes its figure a minute from the end tile of its belt, one item at a time, counting what it could not take.
local function drain(t, d, mode, tick, ph, allowed)
  if tick % RATE_TICKS ~= 0 then return end
  local belt = d.fixtureBelt and t.fix[d.fixtureBelt] or live(t, d.entityId)
  if not belt or not belt.valid then return end
  if mode == 'off' then d.credit = 0; return end
  local rate = (mode == 'on') and d.perMinute or (type(mode) == 'number' and mode or 0)
  if mode == 'all' then rate = 1e9 end
  if rate > 0 then
    d.credit = d.credit + rate * RATE_TICKS / PER_MINUTE
    if d.credit > 8 then ph.missed[d.id] = (ph.missed[d.id] or 0) + (d.credit - 8); d.credit = 8 end
  else d.credit = 0 end
  local got = 0
  for lane = 1, 2 do
    local line = belt.get_transport_line(lane)
    for _, c in pairs(line.get_contents()) do
      if c.name ~= d.item then
        -- not the consumer's item: at the gate (the Egg Cell's belt stands there) it is taken away and noted, never counted as taken; at a fuel tile
        -- the consumer's inserter ignores it and the blueprint's own sink has to clear it
        if d.cleans then
          if allowed and allowed[c.name] then ph.allowedForeign = (ph.allowedForeign or 0) + c.count
          else ph.foreign[#ph.foreign + 1] = {drain = d.id, item = c.name, count = c.count, second = math.floor((tick - t.phaseStart) / 60)} end
          line.remove_item{name = c.name, count = c.count}
        end
      elseif rate > 0 then
        local want = math.floor(d.credit) - got
        if want > 0 then got = got + line.remove_item{name = c.name, count = math.min(c.count, want)} end
      end
    end
  end
  d.credit = d.credit - got
  ph.drawn[d.id] = (ph.drawn[d.id] or 0) + got
  ph.drawnSecond[d.id] = (ph.drawnSecond[d.id] or 0) + got
end

local function top_up(c, on)
  if not on or not c.topUp then return end
  local inv = c.entity.get_inventory(defines.inventory.crafter_input)
  for name, want in pairs(c.topUp) do
    local have = inv.get_item_count(name)
    if have < want then inv.insert{name = name, count = want - have} end
  end
end

-- Age of the nutrients on a belt entity, in seconds (spoil percent of the oldest, nutrients live 300 s), and how much spoilage it holds.
local function belt_age(e, laneAge)
  local oldest, spoil = 0, 0
  for lane = 1, 2 do
    local line = e.get_transport_line(lane)
    local ok, items = pcall(function() return line.get_detailed_contents() end)
    if ok and items then
      for _, d in pairs(items) do
        local s = d.stack
        if s and s.valid_for_read then
          if s.name == 'nutrients' then
            if s.spoil_percent and s.spoil_percent > oldest then oldest = s.spoil_percent end
            if laneAge and s.spoil_percent and s.spoil_percent * 300 > (laneAge[lane] or 0) then laneAge[lane] = s.spoil_percent * 300 end
          elseif s.name == 'spoilage' then spoil = spoil + s.count end
        end
      end
    end
  end
  return oldest * 300, spoil
end

local function chest_contents(t)
  local out = {}
  for _, id in ipairs(M.spoilChests) do local e = live(t, id); if e then for k, v in pairs(contents_map(e.get_inventory(defines.inventory.chest))) do out[k] = (out[k] or 0) + v end end end
  return out
end

local function snapshot_machines(t)
  local s = {}
  for _, m in ipairs(t.machines) do local e = live(t, m.entity); s[m.entity] = e and e.products_finished or 0 end
  for _, c in ipairs(t.chambers) do s[c.id] = c.entity.products_finished end
  return s
end
local function stats(t, name, kind)
  local s = t.force.get_item_production_statistics(t.surface)
  return kind == 'in' and s.get_input_count(name) or s.get_output_count(name)
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, drawn = {}, drawnSecond = {}, missed = {}, foreign = {}, status = {}, minutes = {}, seconds = {}, craftsAtStart = snapshot_machines(t),
    nutrientsAtStart = stats(t, 'nutrients', 'in'), biofluxAtStart = stats(t, 'bioflux', 'in'), burnedAtStart = stats(t, 'nutrients', 'out'), age = {}, fuelEmpty = {}, trunkAgeMax = 0, spoilMax = 0, beltAge = {}, beltLane = {}, portSamples = {}, trunkSamples = {}, endSpoilMax = {}}
  for _, d in ipairs(t.drains) do ph.seconds[d.id] = {}; ph.age[d.id] = 0; ph.portSamples[d.id] = {} end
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

local function tail_spoilage(t)
  local n = 0
  for _, id in ipairs(M.tailBelts) do local e = live(t, id); if e then local _, spoil = belt_age(e); n = n + spoil end end
  return n
end

local function aged_now(t)
  local out = {}
  for _, id in ipairs(M.beltIds) do
    local e = live(t, id)
    if e then local age = belt_age(e); local n = 0; for lane = 1, 2 do n = n + #e.get_transport_line(lane) end; if age > 60 then out[#out + 1] = {entity = id, seconds = age, items = n} end end
  end
  return out
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, draw = spec.draw, drawnPerMinute = {}, missedPerMinute = {}, machines = {}, foreign = ph.foreign, allowedForeignItems = ph.allowedForeign or 0, ageSeconds = ph.age, trunkAgeMaxSeconds = ph.trunkAgeMax, oldestBelts = (function() local l = {}; for id, a in pairs(ph.beltAge) do l[#l + 1] = {entity = id, seconds = a, lanes = ph.beltLane[id]} end; table.sort(l, function(x, y) return x.seconds > y.seconds end); local top = {}; for i = 1, math.min(8, #l) do top[i] = l[i] end; return top end)(), spoilageSeenOnBelts = ph.spoilMax, standingSpoilageAtEnd = (function() local o = {}; for _, d in ipairs(t.drains) do if d.entityId and not d.cleans then local e = live(t, d.entityId); if e then local _, sp = belt_age(e); o[d.id] = sp end end end; return o end)(), standingSpoilageMax = ph.endSpoilMax, ncOutputOldestSeconds = ph.ncOutPct, tailSpoilageAtEnd = tail_spoilage(t), ageStats = (function() local o = {trunk = stat_of(ph.trunkSamples)}; for id, smp in pairs(ph.portSamples) do o[id] = stat_of(smp) end; return o end)(), handOldestSeconds = ph.handPct, handWho = ph.handWho, chest = chest_contents(t), agedAtEnd = aged_now(t), perMinute = ph.minutes}
  for _, d in ipairs(t.drains) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.drawn[d.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.drawn[d.id] or 0) end end
    out.drawnPerMinute[d.id] = {phase = total / minutes, measured = w / window, total = total, rate = d.perMinute}
    out.missedPerMinute[d.id] = (ph.missed[d.id] or 0) / minutes
  end
  out.nutrientsMadePerMinute = {phase = (stats(t, 'nutrients', 'in') - ph.nutrientsAtStart) / minutes, window = ph.nutrientsWindow and (stats(t, 'nutrients', 'in') - ph.nutrientsWindow) / window or nil}
  out.biofluxMadePerMinute = {phase = (stats(t, 'bioflux', 'in') - ph.biofluxAtStart) / minutes, window = ph.biofluxWindow and (stats(t, 'bioflux', 'in') - ph.biofluxWindow) / window or nil}
  out.nutrientsBurnedPerMinute = {phase = (stats(t, 'nutrients', 'out') - ph.burnedAtStart) / minutes}
  local function add_machine(id, role, recipe, e)
    local finished = e and e.products_finished or 0
    local made = finished - ph.craftsAtStart[id]
    out.machines[#out.machines + 1] = {entity = id, role = role, recipe = recipe, products = made, productsPerMinute = made / minutes, statusSamples = ph.status[id] or {}, statusAtEnd = e and status_name(e) or 'not built', fuelEmptySeconds = ph.fuelEmpty[id] or 0, fuelAtEnd = e and contents_map(e.get_fuel_inventory()) or {}, inputAtEnd = e and contents_map(e.get_inventory(defines.inventory.crafter_input)) or {}, outputAtEnd = e and contents_map(e.get_output_inventory()) or {}}
  end
  for _, m in ipairs(t.machines) do add_machine(m.entity, m.role, m.recipe, live(t, m.entity)) end
  for _, c in ipairs(t.chambers) do add_machine(c.id, 'stand-in ' .. c.id, 'bioflux', c.entity) end
  local ex = spec.expect or {}
  if ex.selfFeeding then
    local first
    for i, row in ipairs(ph.minutes) do
      local all = true
      for _, d in ipairs(t.drains) do if spec.draw[d.id] == 'on' and (row.drawn[d.id] or 0) < 0.95 * d.perMinute - 1e-9 then all = false end end
      if all then first = i; break end
    end
    out.selfFeedingMinute = first
    record(t, spec.name .. ': every consumer takes 95% of its figure from minute ' .. ex.selfFeeding.byMinute .. ' at the latest, with only the start stock hand-fed', first ~= nil and first <= ex.selfFeeding.byMinute, {minute = first})
  end
  for id, floor in pairs(ex.minDrawn or {}) do
    local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' at least ' .. floor .. ' per minute', got >= floor - 1e-9, {measured = got, floor = floor})
  end
  for id, ceiling in pairs(ex.maxDrawn or {}) do
    local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' at most ' .. ceiling .. ' per minute', got <= ceiling + 1e-9, {measured = got, ceiling = ceiling})
  end
  for id, share in pairs(ex.maxMissedShare or {}) do
    local d; for _, x in ipairs(t.drains) do if x.id == id then d = x end end
    local missed = out.missedPerMinute[id] or 0
    record(t, spec.name .. ': ' .. id .. ' could not take at most ' .. share * 100 .. '% of its figure', missed <= share * d.perMinute + 1e-9, {missedPerMinute = missed, figure = d.perMinute})
  end
  if ex.nutrientsMade then
    local got = out.nutrientsMadePerMinute.window or out.nutrientsMadePerMinute.phase
    record(t, spec.name .. ': nutrients made between ' .. ex.nutrientsMade.min .. ' and ' .. ex.nutrientsMade.max .. ' per minute', got >= ex.nutrientsMade.min and got <= ex.nutrientsMade.max, {measured = got})
  end
  for id, ceiling in pairs(ex.p95AgeSeconds or {}) do
    local st = out.ageStats[id]
    local got = st and st.p95 or 0
    record(t, spec.name .. ': nutrients at ' .. id .. ' 95% of the time no older than ' .. ceiling .. ' s', got <= ceiling, st)
  end
  if ex.noFuelStarvation then
    local starved = {}
    for _, m in ipairs(out.machines) do if m.fuelEmptySeconds > 0 then starved[#starved + 1] = {entity = m.entity, seconds = m.fuelEmptySeconds} end end
    record(t, spec.name .. ': no chamber was ever without fuel', #starved == 0, starved)
  end
  if ex.ncWorking then
    local total, working = 0, 0
    for k, v in pairs(out.machines[1].statusSamples) do total = total + v; if k == 'working' then working = working + v end end
    out.ncWorkingShare = total > 0 and working / total or 0
    record(t, spec.name .. ': the nutrient chamber was working at least ' .. ex.ncWorking * 100 .. '% of the time', out.ncWorkingShare >= ex.ncWorking, {share = out.ncWorkingShare})
  end
  if ex.maxAllowedForeign then record(t, spec.name .. ': spoilage that reached the gate tile at most ' .. ex.maxAllowedForeign .. ' items (the stale tail beyond the sink splitter)', (ph.allowedForeign or 0) <= ex.maxAllowedForeign, {items = ph.allowedForeign or 0}) end
  if ex.noForeign ~= false then record(t, spec.name .. ': no consumer tile ever held anything but nutrients', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign}) end
  if ex.noStandingSpoilage then
    local bad = {}
    for id, n in pairs(out.standingSpoilageAtEnd) do if n > 0 then bad[id] = n end end
    record(t, spec.name .. ': no spoilage stands on any fuel tile (N1, N2, N3) at the end', next(bad) == nil, bad)
  end
  if ex.chestMin ~= nil then record(t, spec.name .. ': the spoilage chest holds at least ' .. ex.chestMin .. ' spoilage', (out.chest.spoilage or 0) >= ex.chestMin, {chest = out.chest}) end
  if ex.chestMax ~= nil then record(t, spec.name .. ': the spoilage chest holds at most ' .. ex.chestMax .. ' spoilage', (out.chest.spoilage or 0) <= ex.chestMax, {chest = out.chest}) end
  if ex.chestOnlySpoilage then
    local other = 0
    for k, v in pairs(out.chest) do if k ~= 'spoilage' then other = other + v end end
    record(t, spec.name .. ': the spoilage chest holds spoilage only', other == 0, {chest = out.chest})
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
      record(t, spec.name .. ': ' .. id .. ' back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. target .. ' within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
    end
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description}, protocol = P, phases = t.results, routeEvidence = t.routes, handFedNutrients = t.handFed,
    surface = {name = t.surface.name, pressure = t.surface.get_property('pressure'), gravity = t.surface.get_property('gravity')},
    blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-nutrients/native-report.json', helpers.table_to_json(report), false)
  log('AGRI_NUTRIENTS_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI_NUTRIENTS_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  if rel == math.max(1, spec.measureFrom or 0) then ph.nutrientsWindow = stats(t, 'nutrients', 'in'); ph.biofluxWindow = stats(t, 'bioflux', 'in') end
  for _, d in ipairs(t.drains) do drain(t, d, spec.draw[d.id] or 'off', tick, ph, spec.expect and spec.expect.allowForeign) end
  if rel % 30 == 0 then
    for _, c in ipairs(t.chambers) do top_up(c, spec.topUp ~= false) end
    if spec.feedNC then local inv = t.fix.NC.get_inventory(defines.inventory.crafter_input); if inv.get_item_count('bioflux') < 30 then inv.insert{name = 'bioflux', count = 30 - inv.get_item_count('bioflux')} end end
  end
  if rel % 60 == 0 then
    for _, d in ipairs(t.drains) do local s = ph.seconds[d.id]; s[#s + 1] = ph.drawnSecond[d.id] or 0 end
    local function sample(id, e)
      if not e or not e.valid then return end
      local name = status_name(e); local s = ph.status[id] or {}; s[name] = (s[name] or 0) + 1; ph.status[id] = s
      if e.get_fuel_inventory().is_empty() and (not e.burner or e.burner.remaining_burning_fuel <= 0) then ph.fuelEmpty[id] = (ph.fuelEmpty[id] or 0) + 1 end
    end
    for _, m in ipairs(t.machines) do sample(m.entity, live(t, m.entity)) end
    for _, c in ipairs(t.chambers) do sample(c.id, c.entity) end
    ph.drawnSecond = {}
    local spoilNow, trunkNow = 0, 0
    for _, id in ipairs(M.beltIds) do
      local e = live(t, id)
      if e then
        local laneAge = {}
        local age, spoil = belt_age(e, laneAge)
        spoilNow = spoilNow + spoil
        if age > (ph.beltAge[id] or 0) then ph.beltAge[id] = age; ph.beltLane[id] = laneAge end
        if age > ph.trunkAgeMax then ph.trunkAgeMax = age end
        if age > (ph.minuteAge or 0) then ph.minuteAge = age; ph.minuteBelt = id end
        for _, d in ipairs(t.drains) do if d.entityId == id and not d.cleans and spoil > (ph.endSpoilMax[d.id] or 0) then ph.endSpoilMax[d.id] = spoil end end
        for _, d in ipairs(t.drains) do if d.entityId == id then ph.portSamples[d.id][#ph.portSamples[d.id] + 1] = age; if age > ph.age[d.id] then ph.age[d.id] = age end end end
        if M.trunkSet[id] and age > trunkNow then trunkNow = age end
      end
    end
    if spoilNow > ph.spoilMax then ph.spoilMax = spoilNow end
    ph.trunkSamples[#ph.trunkSamples + 1] = trunkNow
    local ncOut = t.fix.NC.get_output_inventory()[1]
    if ncOut and ncOut.valid_for_read and ncOut.spoil_percent then ph.ncOutPct = math.max(ph.ncOutPct or 0, ncOut.spoil_percent * 300) end
    for _, r in ipairs(M.routes) do
      local a = t.entities[r.inserter]
      local h = a and a.valid and a.held_stack
      if h and h.valid_for_read and h.name == 'nutrients' and h.spoil_percent then ph.handPct = math.max(ph.handPct or 0, h.spoil_percent * 300); if h.spoil_percent * 300 > 200 then ph.handWho = r.label end end
    end
    if rel % PER_MINUTE == 0 then
      local row = {drawn = {}, oldest = ph.minuteAge or 0, oldestBelt = ph.minuteBelt}
      ph.minuteAge = 0
      for id, v in pairs(ph.drawn) do row.drawn[id] = v - (ph.lastDrawn and ph.lastDrawn[id] or 0) end
      ph.minutes[#ph.minutes + 1] = row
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
