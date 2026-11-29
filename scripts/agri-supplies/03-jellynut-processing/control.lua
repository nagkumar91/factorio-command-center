-- Native harness of the jellynut processing blueprint (Factorio 2.1.25, Space Age). One scenario per game run.
-- A Gleba surface is laid out like the user's save around the tower: the 45 x 45 natural jellynut soil square (185,15)-(229,59) at its real
-- world tiles, bark elsewhere, no natural entities. The exact blueprint string is imported at its world origin and never repaired; its
-- jellystem soil gets one jellystem in every free plant cell of the tower's reach (they grow for the first five minutes: the save stands
-- 29 of them). The test supplies only what the blueprint declares: nutrients on the entrance belt N3, outside power (an energy interface on
-- an outside substation wired to the declared power connection), and the user's existing roboport (173,68) with four logistic robots, which
-- is what carries seeds from the provider chest to the requester chest. It takes only from the declared exit (the belt tile J-OUT).
-- A scenario is a list of phases: ticks, nutrients ('generous' | 'none'), draw of the jelly exit ('all' | 'none' | per-minute figure),
-- fruitSink (remove every fruit from the fruit belt: unlimited demand for the tower), topUpSeeds (tower seeds kept topped up), expectations.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
-- The save's tiles are shifted by SH so that the test area lies on the generated chunks around (0,0); every distance and tile pattern is the save's.
local SH = M.shift
local PER_MINUTE = 3600

local function require_ok(ok, message) if not ok then error('AGRI03: ' .. message) end end
local function record(t, name, passed, detail)
  t.checks[#t.checks + 1] = {name = name, passed = not not passed, detail = detail}
  if not passed then t.failures[#t.failures + 1] = name end
end
local status_names = {}
for n, v in pairs(defines.entity_status) do status_names[v] = n end
local function status_name(e) return e and e.valid and (status_names[e.status] or tostring(e.status)) or 'not_built' end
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
local function inv_count(inv, name) return inv and inv.get_item_count(name) or 0 end
local function belt_count(b, name) local n = 0; if b and b.valid then for i = 1, 2 do n = n + b.get_transport_line(i).get_item_count(name) end end; return n end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
  t.powerOn = on
end
local function fixture(t, name, position)
  local e = t.surface.create_entity{name = name, position = position, force = t.force, raise_built = false}
  require_ok(e, 'fixture placement ' .. name); t.fixtures[#t.fixtures + 1] = e; return e
end
local function wire(a, b)
  local ca, cb = a.get_wire_connector(defines.wire_connector_id.pole_copper, true), b.get_wire_connector(defines.wire_connector_id.pole_copper, true)
  if not ca.is_connected_to(cb) then ca.connect_to(cb) end
  return ca.is_connected_to(cb)
end

local function seeds_total(t)
  local tower, req, prov = live(t, M.tower), live(t, M.requester), live(t, M.provider)
  return {tower = tower and inv_count(tower.get_inventory(defines.inventory.agricultural_tower_input), 'jellynut-seed') or 0, requester = req and inv_count(req.get_inventory(defines.inventory.chest), 'jellynut-seed') or 0, provider = prov and inv_count(prov.get_inventory(defines.inventory.chest), 'jellynut-seed') or 0}
end
local function fruit_state(t)
  local belts = 0
  for _, id in ipairs(M.fruitBelts) do belts = belts + belt_count(live(t, id), 'jellynut') end
  local tower = live(t, M.tower)
  return {belts = belts, towerOut = tower and inv_count(tower.get_inventory(defines.inventory.agricultural_tower_output), 'jellynut') or 0}
end
local function stats(t, name, kind)
  local s = t.force.get_item_production_statistics(t.surface)
  if kind == 'in' then return s.get_input_count(name) end
  return s.get_output_count(name)
end

-- Everything stands: the import checks.
local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if e.supports_direction and spec.name ~= 'display-panel' and spec.name ~= 'substation' and spec.name ~= 'biochamber' and spec.name ~= 'agricultural-tower' and spec.name ~= 'passive-provider-chest' and spec.name ~= 'requester-chest' then
      if e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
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
  record(t, 'the import landed on the declared world origin (' .. M.worldOrigin.x .. ',' .. M.worldOrigin.y .. '), shifted by the test offset', dx == M.worldOrigin.x + SH.x and dy == M.worldOrigin.y + SH.y, {dx = dx, dy = dy})
  local tower = t.entities[M.tower]
  record(t, 'tower T2 stands at world (192.5,56.5)', tower.position.x == 192.5 + SH.x and tower.position.y == 56.5 + SH.y, tower.position)
  -- The module item request (bots insert modules in the save): the harness inserts exactly what the blueprint requests, then checks the machine.
  local proxies = surface.find_entities_filtered{name = 'item-request-proxy'}
  local requested = 0
  for _, pr in ipairs(proxies) do for _, plan in pairs(pr.insert_plan or {}) do for _, it in pairs(plan.items and plan.items.in_inventory or {}) do requested = requested + (it.count or 1) end end end
  record(t, 'the blueprint requests 4 productivity-module-2 for the biochamber (item request proxy)', #proxies == 1 and requested == M.modules.count, {proxies = #proxies, requested = requested})
  for _, pr in ipairs(proxies) do pr.destroy() end
  local jp1 = t.entities[M.machines[1].entity]
  jp1.get_module_inventory().insert{name = M.modules.name, count = M.modules.count}
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved #' .. m.entity .. ' ' .. m.recipe, recipe and recipe.name == m.recipe)
    record(t, 'recipe enabled by the researched closure alone ' .. m.recipe, force.recipes[m.recipe].enabled)
    local proto, expected = prototypes.recipe[m.recipe], T.recipePrototypes[m.recipe]
    record(t, 'runtime recipe ingredients match the pin ' .. m.recipe, same_map(recipe_map(proto.ingredients), recipe_map(expected.ingredients)))
    record(t, 'runtime recipe products match the pin (amounts and probabilities) ' .. m.recipe, same_map(recipe_map(proto.products), recipe_map(expected.results)), {runtime = proto.products, pinned = expected.results})
    record(t, 'recipe time matches the pin ' .. m.recipe, math.abs(proto.energy - expected.energy) < 1e-9)
    record(t, 'the four modules are in and the machine is cold #' .. m.entity, e.get_module_inventory().get_item_count(M.modules.name) == M.modules.count and e.products_finished == 0)
    record(t, 'crafting speed 1.2 with the four modules #' .. m.entity, math.abs(e.crafting_speed - M.expect.speed) < 1e-6, {speed = e.crafting_speed})
    record(t, 'productivity bonus 0.74 (base 50% + 4 x 6%) #' .. m.entity, math.abs(e.productivity_bonus - M.expect.productivity) < 1e-6, {bonus = e.productivity_bonus})
    record(t, 'the surface lets the machine work (Gleba, pressure 2000)', t.surface.get_property('pressure') == 2000, {pressure = t.surface.get_property('pressure')})
  end
  record(t, 'inserter capacity bonus is zero for this force', force.inserter_stack_size_bonus == 0)
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local source, dest
    if r.sourceEntity then source = t.entities[r.sourceEntity] else for _, id in ipairs(r.sourceBelts) do local b = t.entities[id]; if contains(b, a.pickup_position) then source = b end end end
    if r.destEntity then dest = t.entities[r.destEntity] else for _, id in ipairs(r.destBelts) do local b = t.entities[id]; if contains(b, a.drop_position) then dest = b end end end
    record(t, r.label .. ' #' .. r.inserter, source and dest and contains(source, a.pickup_position) and contains(dest, a.drop_position))
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  local fuel = jp1.get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not jellynut, jelly or jellynut-seed', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = 'jellynut', count = 1} and not fuel.can_insert{name = 'jelly', count = 1} and not fuel.can_insert{name = 'jellynut-seed', count = 1})
  -- chests and the seed request, read back from the game
  local req, prov = t.entities[M.requester], t.entities[M.provider]
  record(t, 'the chests are a requester chest and a passive provider chest', req.name == 'requester-chest' and prov.name == 'passive-provider-chest')
  local ok, filter = pcall(function() local pt = req.get_requester_point(); local sec = pt.get_section(1); return sec.filters[1] end)
  local fname = ok and filter and filter.value and filter.value.name or nil
  local fcount = ok and filter and (filter.min or filter.count) or nil
  record(t, 'the requester chest requests jellynut-seed 30 (read from the game)', ok and fname == 'jellynut-seed' and fcount == M.seedRequest, {ok = ok, name = fname, count = fcount})
  record(t, 'the requester chest is inside the logistic network of the existing roboport (173,68)', t.roboport.logistic_network ~= nil and t.roboport.logistic_network.can_satisfy_request ~= nil and #t.roboport.logistic_network.requester_points > 0, {requesters = t.roboport.logistic_network and #t.roboport.logistic_network.requester_points or 0, providers = t.roboport.logistic_network and #t.roboport.logistic_network.provider_points or 0})
  -- the entities beyond the blueprint (fixtures and robots excluded)
  local extra = 0
  for _, e in pairs(surface.find_entities_filtered{force = force}) do if e.name ~= 'logistic-robot' then extra = extra + 1 end end
  record(t, 'no entity beyond the blueprint', extra - #t.fixtures == #T.entities, {found = extra, fixtures = #t.fixtures, blueprint = #T.entities})
end

local function plant_cells(t)
  -- one jellystem in each free cell of the tower's reach (3 x 3 cells, radius 3), on natural jellynut soil, nearest cells first; SC.plant limits the number
  local tower = t.entities[M.tower]
  local cells = {}
  for i = -3, 3 do for j = -3, 3 do if not (i == 0 and j == 0) then cells[#cells + 1] = {i = i, j = j, d = math.abs(i) + math.abs(j) + math.abs(i) * 0.01 + math.abs(j) * 0.001} end end end
  table.sort(cells, function(a, b) if a.d ~= b.d then return a.d < b.d end; if a.i ~= b.i then return a.i < b.i end; return a.j < b.j end)
  local planted, limit = 0, SC.plant or 1000
  for _, c in ipairs(cells) do
    if planted < limit then
      local x, y = tower.position.x + 3 * c.i, tower.position.y + 3 * c.j
      if t.surface.get_tile(x, y).name == 'natural-jellynut-soil' and t.surface.can_place_entity{name = 'jellystem', position = {x, y}, force = 'neutral'} then
        if t.surface.create_entity{name = 'jellystem', position = {x, y}, force = 'neutral'} then planted = planted + 1 end
      end
    end
  end
  return planted
end

script.on_init(function()
  require_ok(script.active_mods.base == T.gameVersion, 'wrong game version')
  for name, version in pairs(T.activeMods) do require_ok(script.active_mods[name] == version, 'mod mismatch: ' .. name) end
  local surface = game.planets.gleba.create_surface({seed = P.seed, width = 192, height = 128})
  require_ok(surface.planet and surface.planet.name == 'gleba', 'not a Gleba surface')
  surface.request_to_generate_chunks({0, 0}, 4); surface.force_generate_chunk_requests()
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local tiles = {}
  for x = 150, 260 do for y = -10, 100 do
    local soil = x >= M.soil.x0 and x <= M.soil.x1 and y >= M.soil.y0 and y <= M.soil.y1
    tiles[#tiles + 1] = {name = soil and 'natural-jellynut-soil' or 'midland-turquoise-bark', position = {x + SH.x, y + SH.y}}
  end end
  surface.set_tiles(tiles)
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local force = game.create_force('agri-03-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, results = {}, phase = 1, phaseStart = 0,
    cum = {drawn = 0, sunk = 0, fed = 0, topUp = 0, foreign = 0}, credit = 0, carry = 0, lane = 0, firstEntry = nil, firstExit = nil}
  record(t, 'surface is the Gleba planet with its own surface properties', surface.get_property('pressure') == 2000, {pressure = surface.get_property('pressure'), gravity = surface.get_property('gravity')})
  record(t, 'the tower stands on natural jellynut soil in the south-west corner of the 45 x 45 square', surface.get_tile(192 + SH.x, 56 + SH.y).name == 'natural-jellynut-soil' and surface.get_tile(M.soil.x0 + SH.x, M.soil.y1 + SH.y).name == 'natural-jellynut-soil' and surface.get_tile(M.soil.x0 - 1 + SH.x, 56 + SH.y).name ~= 'natural-jellynut-soil' and surface.get_tile(192 + SH.x, M.soil.y1 + 1 + SH.y).name ~= 'natural-jellynut-soil')
  local inventory = game.create_inventory(1)
  inventory[1].set_stack{name = 'blueprint'}
  require_ok(inventory[1].import_stack(T.blueprint) == 0, 'exact blueprint import')
  local center = {x = M.worldOrigin.x + SH.x + M.footprint.width / 2, y = M.worldOrigin.y + SH.y + M.footprint.height / 2}
  local ghosts = inventory[1].build_blueprint{surface = surface, force = force, position = center, build_mode = defines.build_mode.forced}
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
  local ep = M.power.externalPoleWorld
  t.externalPole = fixture(t, 'substation', {ep.x + SH.x, ep.y + SH.y})
  t.power = fixture(t, 'electric-energy-interface', {ep.x - 3 + SH.x, ep.y + SH.y})
  -- the user's existing roboport (173,68), powered from its own outside substation, with four logistic robots: the only logistics in the test
  t.roboportPole = fixture(t, 'substation', {178 + SH.x, 66 + SH.y})
  t.roboport = fixture(t, 'roboport', {173 + SH.x, 68 + SH.y})
  require_ok(wire(t.externalPole, t.roboportPole), 'roboport pole wire')
  set_power(t, true)
  t.roboport.get_inventory(defines.inventory.roboport_robot).insert{name = 'logistic-robot', count = 4}
  t.fruitBeltIds = M.fruitBelts
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival of #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = entity
    if spec.entity_number == M.power.entry then require_ok(wire(t.externalPole, entity), 'external power wire') end
  end
  after_build(t)
  t.soilCells = 0
  for i = -3, 3 do for j = -3, 3 do
    if not (i == 0 and j == 0) then
      local cx, cy = t.entities[M.tower].position.x + 3 * i, t.entities[M.tower].position.y + 3 * j
      local all = true
      for u = -1, 1 do for v = -1, 1 do if surface.get_tile(math.floor(cx - 0.5) + u, math.floor(cy - 0.5) + v).name ~= 'natural-jellynut-soil' then all = false end end end
      if all then t.soilCells = t.soilCells + 1 end
    end
  end end
  t.treesPlanted = plant_cells(t)
  record(t, 'the tower\'s reach is seeded with jellystems (' .. tostring(SC.plant or 'every free plant cell') .. '; the save stands 29 in the area)', t.treesPlanted >= math.min(SC.plant or 15, 15), {planted = t.treesPlanted})
  t.nutrientsBelt = t.entities[M.inputs[1].entity]
  t.exitBelt = t.entities[M.outputs[1].entity]
  t.entryBelts = {t.entities[M.jellyEntries[1]], t.entities[M.jellyEntries[2]]}
end)

local function feed_nutrients(t, mode, ph)
  if mode == 'none' then return end
  local belt = t.nutrientsBelt
  if not belt or not belt.valid then return end
  local added = 0
  for lane = 1, 2 do for _ = 1, 2 do if belt.get_transport_line(lane).insert_at_back{name = 'nutrients', count = 1} then added = added + 1 end end end
  t.cum.fed = t.cum.fed + added
end

local function draw_jelly(t, mode, tick, ph, allowed)
  if mode == 'none' or tick % 4 ~= 0 then return end
  local belt = t.exitBelt
  local want, got = nil, 0
  if mode ~= 'all' then t.carry = math.min(8, t.carry + mode * 4 / PER_MINUTE); want = math.floor(t.carry) end
  for lane = 1, 2 do
    local line = belt.get_transport_line(lane)
    for _, c in pairs(line.get_contents()) do
      if c.name ~= 'jelly' then
        if allowed and allowed[c.name] then ph.allowedForeign = (ph.allowedForeign or 0) + c.count
        else ph.foreign[#ph.foreign + 1] = {item = c.name, count = c.count, second = math.floor((tick - t.phaseStart) / 60)} end
        line.remove_item{name = c.name, count = c.count}
      else
        local n = want and math.min(c.count, want - got) or c.count
        if n > 0 then got = got + line.remove_item{name = 'jelly', count = n} end
      end
    end
  end
  if want then
    if got < want and want >= 1 then ph.missed = (ph.missed or 0) + 1 end
    t.carry = t.carry - got
  end
  t.cum.drawn = t.cum.drawn + got
  ph.drawnSecond = (ph.drawnSecond or 0) + got
end

local function sink_fruit(t, ph)
  local got = 0
  for _, id in ipairs(M.fruitBelts) do
    local b = live(t, id)
    if b then for i = 1, 2 do local line = b.get_transport_line(i); local c = line.get_item_count('jellynut'); if c > 0 then got = got + line.remove_item{name = 'jellynut', count = c} end end end
  end
  t.cum.sunk = t.cum.sunk + got
end

local function top_up_seeds(t)
  local tower = live(t, M.tower)
  local inv = tower.get_inventory(defines.inventory.agricultural_tower_input)
  local have = inv.get_item_count('jellynut-seed')
  if have < 20 then local n = inv.insert{name = 'jellynut-seed', count = 20 - have}; t.cum.topUp = t.cum.topUp + n end
end

local function snapshot(t)
  local jp1 = live(t, M.machines[1].entity)
  local s = seeds_total(t)
  local sub = t.entities[M.power.entry]
  local counts = sub and sub.electric_network_statistics.input_counts or {}
  return {tick = game.tick - t.begin, drawn = t.cum.drawn, sunk = t.cum.sunk, fed = t.cum.fed, topUp = t.cum.topUp,
    crafts = jp1 and jp1.products_finished or 0, seedsMade = stats(t, 'jellynut-seed', 'in'), jellyMade = stats(t, 'jelly', 'in'),
    nutrientsUsed = stats(t, 'nutrients', 'out'), fruitUsed = stats(t, 'jellynut', 'out'),
    trees = t.surface.count_entities_filtered{name = 'jellystem'}, seeds = s, fruit = fruit_state(t),
    energy = {tower = counts['agricultural-tower'] or 0, inserters = counts['fast-inserter'] or 0, panels = counts['display-panel'] or 0}}
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, foreign = {}, status = {}, towerStatus = {}, snaps = {snapshot(t)}, seconds = {}, drawnSecond = 0}
  local wantPower = spec.power ~= false
  if t.powerOn ~= wantPower then set_power(t, wantPower) end
  if spec.handFuel then live(t, M.machines[1].entity).get_fuel_inventory().insert{name = 'nutrients', count = spec.handFuel} end
  t.phaseData[index] = ph
  return ph
end

local function rate(a, b, field, sub)
  local x, y = a[field], b[field]
  if sub then x, y = x[sub], y[sub] end
  return (y - x) * PER_MINUTE / (b.tick - a.tick)
end

local function finish_phase(t, ph, spec, ticks)
  local snaps = ph.snaps
  local fromMinute = (spec.measureFrom or 0) / PER_MINUTE
  local a, b = snaps[fromMinute + 1], snaps[#snaps]
  local minutes = ticks / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = fromMinute, measuredMinutes = (b.tick - a.tick) / PER_MINUTE, nutrients = spec.nutrients, draw = spec.draw, fruitSink = spec.fruitSink, topUpSeeds = spec.topUpSeeds,
    foreign = ph.foreign, allowedForeignItems = ph.allowedForeign or 0, missedDraws = ph.missed or 0}
  out.perMinute = {
    jellyDrawn = rate(a, b, 'drawn'), jellyMade = rate(a, b, 'jellyMade'), crafts = rate(a, b, 'crafts'), fruitSunk = rate(a, b, 'sunk'), fruitUsed = rate(a, b, 'fruitUsed'),
    nutrientsFed = rate(a, b, 'fed'), nutrientsUsed = rate(a, b, 'nutrientsUsed'), seedsMade = rate(a, b, 'seedsMade'), seedsTopUp = rate(a, b, 'topUp'),
    towerKW = rate(a, b, 'energy', 'tower') / 60 / 1000, inserterKW = rate(a, b, 'energy', 'inserters') / 60 / 1000,
  }
  out.perMinute.fruitHarvested = out.perMinute.fruitSunk + out.perMinute.fruitUsed
  local lo, hi, tmin, tmax = 1e9, 0, 1e9, 0
  for i = fromMinute + 1, #snaps do
    local s = snaps[i]; lo = math.min(lo, s.trees); hi = math.max(hi, s.trees)
  end
  out.trees = {atStart = snaps[1].trees, atMeasureStart = a.trees, atEnd = b.trees, min = lo, max = hi}
  out.seedStock = {start = snaps[1].seeds, ['end'] = b.seeds}
  out.fruitState = {atEnd = b.fruit}
  out.statusSamples = {chamber = ph.status, tower = ph.towerStatus}
  out.holdingsAtEnd = {chamber = (function() local e = live(t, M.machines[1].entity); return {output = e.get_output_inventory().get_contents(), fuel = e.get_fuel_inventory().get_contents(), input = e.get_inventory(defines.inventory.crafter_input).get_contents(), status = status_name(e)} end)(),
    exit = {jelly = belt_count(t.exitBelt, 'jelly'), spoilage = belt_count(t.exitBelt, 'spoilage')}}
  local ex = spec.expect or {}
  if ex.drawRange then record(t, spec.name .. ': jelly drawn between ' .. ex.drawRange.min .. ' and ' .. ex.drawRange.max .. ' per minute', out.perMinute.jellyDrawn >= ex.drawRange.min and out.perMinute.jellyDrawn <= ex.drawRange.max, {measured = out.perMinute.jellyDrawn}) end
  if ex.minJellyTotal then record(t, spec.name .. ': at least ' .. ex.minJellyTotal .. ' jelly drawn in the phase', b.drawn - snaps[1].drawn >= ex.minJellyTotal, {total = b.drawn - snaps[1].drawn, crafts = b.crafts - snaps[1].crafts}); out.jellyTotal = b.drawn - snaps[1].drawn; out.craftsTotal = b.crafts - snaps[1].crafts end
  if ex.minTreesEnd then record(t, spec.name .. ': at least ' .. ex.minTreesEnd .. ' jellystems standing at the end (the loop kept the tower planting)', b.trees >= ex.minTreesEnd, {trees = b.trees}) end
  if ex.minDrawn then record(t, spec.name .. ': jelly drawn at least ' .. ex.minDrawn .. ' per minute', out.perMinute.jellyDrawn >= ex.minDrawn, {measured = out.perMinute.jellyDrawn}) end
  if ex.maxDrawn then record(t, spec.name .. ': jelly drawn at most ' .. ex.maxDrawn .. ' per minute', out.perMinute.jellyDrawn <= ex.maxDrawn + 1e-9, {measured = out.perMinute.jellyDrawn}) end
  if ex.minSeeds then record(t, spec.name .. ': seeds made at least ' .. ex.minSeeds .. ' per minute', out.perMinute.seedsMade >= ex.minSeeds, {measured = out.perMinute.seedsMade}) end
  if ex.fuelRange then record(t, spec.name .. ': nutrients burnt between ' .. ex.fuelRange.min .. ' and ' .. ex.fuelRange.max .. ' per minute', out.perMinute.nutrientsUsed >= ex.fuelRange.min and out.perMinute.nutrientsUsed <= ex.fuelRange.max, {measured = out.perMinute.nutrientsUsed}) end
  if ex.fruitRange then record(t, spec.name .. ': fruit taken between ' .. ex.fruitRange.min .. ' and ' .. ex.fruitRange.max .. ' per minute', out.perMinute.fruitUsed >= ex.fruitRange.min and out.perMinute.fruitUsed <= ex.fruitRange.max, {measured = out.perMinute.fruitUsed}) end
  if ex.noForeign ~= false then record(t, spec.name .. ': the exit never held anything but jelly', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign}) end
  if ex.notStarved then
    local bad, total = 0, 0
    for name, n in pairs(ph.status) do total = total + n; if name == 'no_fuel' or name == 'no_power' or name == 'low_power' then bad = bad + n end end
    local short = (ph.status.item_ingredient_shortage or 0)
    local tbad, ttotal = 0, 0
    for name, n in pairs(ph.towerStatus) do ttotal = ttotal + n; if name == 'no_power' or name == 'low_power' then tbad = tbad + n end end
    out.starved = {chamberNoFuelOrPowerShare = total > 0 and bad / total or 0, chamberIngredientShortageShare = total > 0 and short / total or 0, towerNoPowerShare = ttotal > 0 and tbad / ttotal or 0, fruitBeltAndTowerEmptyShare = (ph.samples or 0) > 0 and (ph.fruitEmpty or 0) / ph.samples or 0, missedDrawShare = (ph.missed or 0) / (ticks / 4)}
    local s = out.starved
    record(t, spec.name .. ': nothing starved (chamber never without fuel or power, the fruit belt and tower output never both empty, tower never without power, the draw never finding the exit empty: each at most ' .. (ex.notStarved.share * 100) .. '% of samples; the chamber waiting between two fruit at most ' .. (ex.notStarved.shortage * 100) .. '%)', s.chamberNoFuelOrPowerShare <= ex.notStarved.share and s.towerNoPowerShare <= ex.notStarved.share and s.fruitBeltAndTowerEmptyShare <= ex.notStarved.share and s.missedDrawShare <= ex.notStarved.share and s.chamberIngredientShortageShare <= ex.notStarved.shortage, s)
  end
  if ex.stopped then
    local last = snaps[#snaps - ex.stopped]
    local crafted = b.crafts - last.crafts
    out.craftsInLastMinutes = crafted
    record(t, spec.name .. ': the chamber crafted nothing in the last ' .. ex.stopped .. ' minutes', crafted == 0, {crafts = crafted})
  end
  if ex.towerStopped then
    local last = snaps[#snaps - ex.towerStopped]
    record(t, spec.name .. ': the tower stopped: the tree count is unchanged over the last ' .. ex.towerStopped .. ' minutes', last.trees == b.trees, {before = last.trees, after = b.trees})
  end
  if ex.fruitBackedUp then
    local fs = b.fruit
    record(t, spec.name .. ': the fruit backs up (at least ' .. ex.fruitBackedUp .. ' on the fruit belt, the tower output holding the rest)', fs.belts >= ex.fruitBackedUp, fs)
  end
  if ex.noLoss then
    record(t, spec.name .. ': no loss: no more than one tree fewer than when the exit was blocked, the seed stock not lower', b.trees >= snaps[1].trees - 1 and (b.seeds.tower + b.seeds.requester + b.seeds.provider) >= (snaps[1].seeds.tower + snaps[1].seeds.requester + snaps[1].seeds.provider) - 1, {trees = {snaps[1].trees, b.trees}, seeds = {snaps[1].seeds, b.seeds}})
  end
  if ex.recoverTo then
    out.recovery = {}
    local span = ex.recoverTo.windowSeconds or 60
    local target = ex.recoverTo.target
    local seconds = ph.seconds
    local reached
    for s = span, #seconds do
      local sum = 0
      for k = s - span + 1, s do sum = sum + seconds[k] end
      if sum >= target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span}
    record(t, spec.name .. ': jelly back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. target .. ' within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
  end
  if ex.ceiling then
    out.ceiling = {fruitPerMinute = out.perMinute.fruitHarvested, treesMax = hi, treesMin = lo, armLimit = M.armFruitPerMinute}
    record(t, spec.name .. ': the tower with no demand harvests at least ' .. ex.ceiling .. ' fruit a minute', out.perMinute.fruitHarvested >= ex.ceiling, out.ceiling)
  end
  return out
end

local function tree_cells(t)
  local tower = t.entities[M.tower]
  local cells = {}
  for _, tree in pairs(t.surface.find_entities_filtered{name = 'jellystem'}) do
    local i, j = math.floor((tree.position.x - tower.position.x) / 3 + 0.5), math.floor((tree.position.y - tower.position.y) / 3 + 0.5)
    local key = i .. ',' .. j
    cells[key] = (cells[key] or 0) + 1
  end
  return cells
end

local function finish_run(t, tick)
  t.treeCells = tree_cells(t)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description}, protocol = P, phases = t.results, routeEvidence = t.routes,
    transit = {firstEntryTick = t.firstEntry, firstExitTick = t.firstExit, seconds = (t.firstEntry and t.firstExit) and (t.firstExit - t.firstEntry) / 60 or nil},
    treesPlanted = t.treesPlanted, treeCells = t.treeCells, soilCellsInReach = t.soilCells, surface = {name = t.surface.name, pressure = t.surface.get_property('pressure')},
    blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-03/native-report.json', helpers.table_to_json(report), false)
  log('AGRI03_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI03_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  -- transit of the first jelly from the entry belts to the exit belt (scenario 1 only measures it; later scenarios find it already set)
  if not t.firstExit then
    if not t.firstEntry and (belt_count(t.entryBelts[1], 'jelly') + belt_count(t.entryBelts[2], 'jelly')) > 0 then t.firstEntry = tick end
    if t.firstEntry and belt_count(t.exitBelt, 'jelly') > 0 then t.firstExit = tick end
  end
  feed_nutrients(t, spec.nutrients, ph)
  draw_jelly(t, spec.draw, tick, ph, spec.expect and spec.expect.allowForeign)
  if spec.fruitSink and tick % 4 == 0 then sink_fruit(t, ph) end
  if spec.topUpSeeds and tick % 30 == 0 then top_up_seeds(t) end
  if rel % 60 == 0 then
    ph.seconds[#ph.seconds + 1] = ph.drawnSecond; ph.drawnSecond = 0
    local jp1 = live(t, M.machines[1].entity)
    local name = status_name(jp1); ph.status[name] = (ph.status[name] or 0) + 1
    local tn = status_name(t.entities[M.tower]); ph.towerStatus[tn] = (ph.towerStatus[tn] or 0) + 1
    local fs = fruit_state(t); ph.samples = (ph.samples or 0) + 1
    if fs.belts == 0 and fs.towerOut == 0 then ph.fruitEmpty = (ph.fruitEmpty or 0) + 1 end
    if rel % PER_MINUTE == 0 then ph.snaps[#ph.snaps + 1] = snapshot(t) end
  end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
