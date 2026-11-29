-- Native harness of the biflux blueprint (bioflux chambers). One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. Supply only the declared entrances and outside power (one energy interface on
-- an outside substation wired to the declared power connection). Belt entrances get items put on the entrance belt. Two stand-ins stand where the
-- nutrient chamber (another blueprint) would be: steel chests on the two tiles the bioflux inserters drop on (they are emptied and counted) and a
-- steel chest on the tile the BF1 fuel inserter picks from (kept stocked with fresh nutrients, counted). Take only from the declared exits.
-- The scenario is a list of phases: each has a length, a feed per entrance ('generous' | per-minute figure | 'none') and a draw per exit
-- ('all' | per-minute figure | 'none'). Per phase the harness records what each entrance took and each exit gave per minute, what each machine
-- crafted and its status shares, the age of the mash and jelly on the belts, what is left in the machines' slots and in the spoilage chests, and
-- whether any exit ever held something other than its own product.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600

local function require_ok(ok, message) if not ok then error('AGRI_BIFLUX: ' .. message) end end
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
local function tile_of(t, position) return {x = math.floor(position.x - t.offset.x), y = math.floor(position.y - t.offset.y)} end

-- Everything stands: the import checks.
local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name ~= 'display-panel' and spec.name ~= 'substation' and spec.name ~= 'biochamber' and spec.name ~= 'steel-chest' then
      if e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
    end
    if spec.name == 'display-panel' then record(t, 'display panel visible #' .. spec.entity_number, e.display_panel_always_show and e.display_panel_text == spec.text) end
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
  local found = #surface.find_entities_filtered{force = force} - #t.fixtures
  for _, e in ipairs(surface.find_entities_filtered{type = 'item-request-proxy'}) do found = found - 1 end
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found})
  record(t, 'the module inventory is inventory ' .. defines.inventory.crafter_modules .. ' (the blueprint asks for inventory ' .. T.moduleInventory .. ')', defines.inventory.crafter_modules == T.moduleInventory, {define = defines.inventory.crafter_modules})
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved #' .. m.entity .. ' ' .. m.recipe, recipe and recipe.name == m.recipe)
    record(t, 'recipe enabled by the researched closure alone ' .. m.recipe, force.recipes[m.recipe].enabled)
    local proto, expected = prototypes.recipe[m.recipe], T.recipePrototypes[m.recipe]
    record(t, 'runtime recipe ingredients match the pin ' .. m.recipe, same_map(recipe_map(proto.ingredients), recipe_map(expected.ingredients)))
    record(t, 'runtime recipe products match the pin ' .. m.recipe, same_map(recipe_map(proto.products), recipe_map(expected.results)), {runtime = proto.products, pinned = expected.results})
    record(t, 'recipe time matches the pin ' .. m.recipe, math.abs(proto.energy - expected.energy) < 1e-9)
    record(t, 'cold machine, nothing inside #' .. m.entity, e.products_finished == 0 and e.get_inventory(defines.inventory.crafter_input).is_empty() and e.get_output_inventory().is_empty())
    record(t, 'the surface lets the machine work (Gleba, pressure 2000)', surface.get_property('pressure') == 2000, {pressure = surface.get_property('pressure')})
  end
  record(t, 'inserter capacity research: none (plain bonus 0, bulk bonus at its default of 1: a bulk inserter carries 2)', force.inserter_stack_size_bonus == 0 and force.bulk_inserter_capacity_bonus == 1, {plain = force.inserter_stack_size_bonus, bulk = force.bulk_inserter_capacity_bonus})
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local pick, drop = tile_of(t, a.pickup_position), tile_of(t, a.drop_position)
    record(t, r.label .. ' #' .. r.inserter .. ' picks (' .. r.pickupTile.x .. ',' .. r.pickupTile.y .. ') drops (' .. r.dropTile.x .. ',' .. r.dropTile.y .. ')', pick.x == r.pickupTile.x and pick.y == r.pickupTile.y and drop.x == r.dropTile.x and drop.y == r.dropTile.y, {pick = pick, drop = drop})
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  -- Fuel: a machine burns nutrients and nothing else; mash, jelly and bioflux cannot go in its fuel slot.
  local m = t.entities[M.machines[1].entity]
  local fuel = m.get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not yumako-mash, jelly or bioflux', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = 'yumako-mash', count = 1} and not fuel.can_insert{name = 'jelly', count = 1} and not fuel.can_insert{name = 'bioflux', count = 1})
end

-- The blueprint's module requests (they stand as an item request proxy per machine): checked, then satisfied by hand-free insertion, as a builder would.
local function fit_modules(t, number, proxy)
  local e = t.entities[number]
  local plan = proxy and proxy.valid and proxy.insert_plan or {}
  local slots, names, distinct = 0, {}, 0
  for _, req in ipairs(plan) do
    if not names[req.id.name] then distinct = distinct + 1 end
    names[req.id.name] = true
    local inv = req.items and req.items.in_inventory or {}
    for _, pos in ipairs(inv) do if pos.inventory == defines.inventory.crafter_modules then slots = slots + (pos.count or 1) end end
  end
  record(t, 'blueprint requests four ' .. T.module .. ' in the module slots of #' .. number, slots == 4 and names[T.module] and distinct == 1, {plan = plan})
  local inv = e.get_module_inventory()
  for i = 1, #inv do inv[i].set_stack{name = T.module, count = 1} end
  if proxy and proxy.valid then proxy.destroy() end
  record(t, 'four ' .. T.module .. ' fitted to #' .. number, inv.get_item_count(T.module) == 4, {count = inv.get_item_count(T.module)})
  record(t, 'crafting speed 1.2 with the modules #' .. number, math.abs(e.crafting_speed - T.expect.speed) < 1e-6, {speed = e.crafting_speed})
  record(t, 'productivity bonus 0.74 (base 0.5 + 4 x 0.06) #' .. number, math.abs(e.productivity_bonus - T.expect.productivity) < 1e-6, {bonus = e.productivity_bonus})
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
  local force = game.create_force('agri-biflux-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, inputs = {}, outputs = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, results = {}, phase = 1, phaseStart = 0, proxies = {}}
  record(t, 'surface is the Gleba planet with its own surface properties', surface.get_property('pressure') == 2000, {pressure = surface.get_property('pressure'), gravity = surface.get_property('gravity')})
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
  -- Stand-ins for the nutrient chamber (a different blueprint), on tiles outside this blueprint.
  t.sinks, t.fuelChest = {}, nil
  for _, s in ipairs(T.standIns.sinks) do t.sinks[#t.sinks + 1] = fixture(t, 'steel-chest', {s.x + dx, s.y + dy}) end
  t.fuelChest = fixture(t, 'steel-chest', {T.standIns.fuel.x + dx, T.standIns.fuel.y + dy})
  for _, port in ipairs(M.inputs) do t.inputs[#t.inputs + 1] = {port = port, id = port.id, item = port.item, kind = port.kind, credit = 0, lane = 0} end
  for _, port in ipairs(M.outputs) do t.outputs[#t.outputs + 1] = {port = port, id = port.id, item = port.item, kind = port.kind, carry = 0} end
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity, proxy = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival')
    register(t, spec.entity_number, entity)
    if spec.name == 'biochamber' then t.proxies[spec.entity_number] = proxy end
  end
  after_build(t)
  for number, proxy in pairs(t.proxies) do fit_modules(t, number, proxy) end
  for _, e in ipairs(t.surface.find_entities_filtered{type = 'item-request-proxy'}) do e.destroy() end
  -- The hand-fed start of a scenario (nutrients put straight into every machine's fuel slot).
  if SC.handFuel then for _, m in ipairs(t.machines) do t.entities[m.entity].get_fuel_inventory().insert{name = 'nutrients', count = SC.handFuel} end end
end)

local function feed(t, in_, mode, ph)
  if mode == 'none' then return end
  local added = 0
  if in_.kind == 'inserter' then
    -- The nutrient chamber stand-in: a chest kept stocked with fresh nutrients (only at the figure, so they stay fresh).
    local chest = t.fuelChest
    if not chest.valid then return end
    local inv = chest.get_inventory(defines.inventory.chest)
    if mode == 'generous' then
      local have = inv.get_item_count('nutrients')
      if have < 30 then added = inv.insert{name = 'nutrients', count = 30 - have} end
    else
      in_.credit = math.min(8, in_.credit + mode / PER_MINUTE)
      while in_.credit >= 1 do if inv.insert{name = 'nutrients', count = 1} < 1 then break end in_.credit = in_.credit - 1; added = added + 1 end
    end
    ph.fed[in_.id] = (ph.fed[in_.id] or 0) + added
    return
  end
  local belt = live(t, in_.port.entity)
  if not belt then return end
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

local function note_foreign(t, ph, out, name, count, tick, allowed)
  if allowed and allowed[name] then ph.allowedForeign = (ph.allowedForeign or 0) + count
  else ph.foreign[#ph.foreign + 1] = {exit = out.id, item = name, count = count, second = math.floor((tick - t.phaseStart) / 60)} end
end

local function drain(t, out, mode, tick, ph, allowed)
  if mode == 'none' or tick % 4 ~= 0 then return end
  local want, got = nil, 0
  if mode ~= 'all' then out.carry = math.min(8, out.carry + mode * 4 / PER_MINUTE); want = math.floor(out.carry) end
  if out.kind == 'inserters' then
    -- The nutrient chamber stand-in: the two chests the bioflux inserters drop into.
    for _, chest in ipairs(t.sinks) do
      if chest.valid then
        local inv = chest.get_inventory(defines.inventory.chest)
        for name, count in pairs(contents_map(inv)) do
          if name ~= out.item then note_foreign(t, ph, out, name, count, tick, allowed); inv.remove{name = name, count = count}
          else local n = want and math.min(count, want - got) or count; if n > 0 then got = got + inv.remove{name = name, count = n} end end
        end
      end
    end
  else
    local belt = live(t, out.port.entity)
    if not belt then return end
    for lane = 1, 2 do
      local line = belt.get_transport_line(lane)
      for _, c in pairs(line.get_contents()) do
        if c.name ~= out.item then note_foreign(t, ph, out, c.name, c.count, tick, allowed); line.remove_item{name = c.name, count = c.count}
        else local n = want and math.min(c.count, want - got) or c.count; if n > 0 then got = got + line.remove_item{name = c.name, count = n} end end
      end
    end
  end
  if want then out.carry = out.carry - got end
  ph.drawn[out.id] = (ph.drawn[out.id] or 0) + got
  ph.drawnSecond[out.id] = (ph.drawnSecond[out.id] or 0) + got
end

local function snapshot_machines(t)
  local s = {}
  for _, m in ipairs(t.machines) do local e = live(t, m.entity); s[m.entity] = e and e.products_finished or 0 end
  return s
end
local function stats(t, name) return t.force.get_item_production_statistics(t.surface).get_output_count(name) end
-- The oldest mash and jelly on the belts right now, in seconds (spoil percent times the item's life); and whether spoilage stands on a belt.
local function ages(t)
  local worst = {['yumako-mash'] = 0, jelly = 0}
  local spoilage = 0
  for _, id in ipairs(T.feedBelts) do
    local belt = live(t, id)
    if belt then for lane = 1, 2 do
      for _, item in pairs(belt.get_transport_line(lane).get_detailed_contents()) do
        local name = item.stack.name
        if name == 'spoilage' then spoilage = spoilage + item.stack.count
        elseif worst[name] then worst[name] = math.max(worst[name], item.stack.spoil_percent * T.lifeSeconds[name]) end
      end
    end end
  end
  return worst, spoilage
end
-- What stands in the machines' slots, on the belts' exits and in the spoilage chests right now.
local function holdings(t)
  local h = {machine = {}, exits = {}, spoilageChests = {}}
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    if e then h.machine[m.entity] = {role = m.role, output = contents_map(e.get_output_inventory()), fuel = contents_map(e.get_fuel_inventory()), input = contents_map(e.get_inventory(defines.inventory.crafter_input)), trash = contents_map(e.get_inventory(defines.inventory.crafter_trash)), status = status_name(e), burning = e.burner and e.burner.remaining_burning_fuel or 0} end
  end
  for _, out in ipairs(t.outputs) do
    local c = {}
    if out.kind == 'belt' then
      local belt = live(t, out.port.entity)
      if belt then for lane = 1, 2 do for name, n in pairs(contents_map(belt.get_transport_line(lane))) do c[name] = (c[name] or 0) + n end end end
    else for _, chest in ipairs(t.sinks) do if chest.valid then for name, n in pairs(contents_map(chest.get_inventory(defines.inventory.chest))) do c[name] = (c[name] or 0) + n end end end end
    h.exits[out.id] = c
  end
  for _, id in ipairs(T.spoilageChests) do
    local e = live(t, id)
    if e then h.spoilageChests[#h.spoilageChests + 1] = {entity = id, contents = contents_map(e.get_inventory(defines.inventory.chest))} end
  end
  h.feedBelts = {}
  for _, id in ipairs(T.feedBelts) do
    local belt = live(t, id)
    if belt then for lane = 1, 2 do for name, n in pairs(contents_map(belt.get_transport_line(lane))) do h.feedBelts[name] = (h.feedBelts[name] or 0) + n end end end
  end
  return h
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, fed = {}, drawn = {}, drawnSecond = {}, foreign = {}, status = {}, minutes = {}, seconds = {}, craftsAtStart = snapshot_machines(t), consumedAtStart = {}, maxAge = {['yumako-mash'] = 0, jelly = 0}, ageSamples = 0, spoilageOnBelts = 0}
  for _, in_ in ipairs(t.inputs) do ph.consumedAtStart[in_.id] = stats(t, in_.item) end
  for _, out in ipairs(t.outputs) do ph.seconds[out.id] = {} end
  t.phaseData[index] = ph
  return ph
end

local function sum_ids(series, ids, k) local s = 0; for _, id in ipairs(ids) do s = s + (series[id] and series[id][k] or 0) end; return s end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, draw = spec.draw, fedPerMinute = {}, drawnPerMinute = {}, consumedPerMinute = {}, perMinute = ph.minutes, machines = {}, foreign = ph.foreign, allowedForeignItems = ph.allowedForeign or 0, maxAgeSeconds = ph.maxAge, spoilageSeenOnFeedBelts = ph.spoilageOnBelts, holdingsAtEnd = holdings(t)}
  for _, in_ in ipairs(t.inputs) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.fed[in_.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.fed[in_.id] or 0) end end
    out.fedPerMinute[in_.id] = {phase = total / minutes, measured = w / window}
    out.consumedPerMinute[in_.id] = (stats(t, in_.item) - ph.consumedAtStart[in_.id]) / minutes
  end
  for _, o in ipairs(t.outputs) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.drawn[o.id] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.drawn[o.id] or 0) end end
    out.drawnPerMinute[o.id] = {phase = total / minutes, measured = w / window, total = total}
  end
  local allIds = {}
  for _, o in ipairs(t.outputs) do allIds[#allIds + 1] = o.id end
  out.totalDrawnPerMinute = {phase = 0, measured = 0}
  for _, id in ipairs(allIds) do out.totalDrawnPerMinute.phase = out.totalDrawnPerMinute.phase + out.drawnPerMinute[id].phase; out.totalDrawnPerMinute.measured = out.totalDrawnPerMinute.measured + out.drawnPerMinute[id].measured end
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    local finished = e and e.products_finished or 0
    local made = finished - ph.craftsAtStart[m.entity]
    local tail = finished - (ph.craftsTail and ph.craftsTail[m.entity] or ph.craftsAtStart[m.entity])
    out.machines[#out.machines + 1] = {entity = m.entity, role = m.role, recipe = m.recipe, products = made, productsPerMinute = made / minutes, productsInLastMinutes = tail, statusSamples = ph.status[m.entity] or {}, statusAtEnd = e and status_name(e) or 'not built'}
  end
  local ex = spec.expect or {}
  for id, floor in pairs(ex.minDrawn or {}) do
    local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' at least ' .. floor .. ' per minute', got >= floor - 1e-9, {measured = got, floor = floor})
  end
  for id, ceiling in pairs(ex.maxDrawn or {}) do
    local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' at most ' .. ceiling .. ' per minute', got <= ceiling + 1e-9, {measured = got, ceiling = ceiling})
  end
  if ex.minTotal then record(t, spec.name .. ': all bioflux drawn at least ' .. ex.minTotal.min .. ' per minute and at most ' .. ex.minTotal.max, out.totalDrawnPerMinute.measured >= ex.minTotal.min - 1e-9 and out.totalDrawnPerMinute.measured <= ex.minTotal.max + 1e-9, {measured = out.totalDrawnPerMinute.measured}) end
  if ex.minTotalCount then record(t, spec.name .. ': at least ' .. ex.minTotalCount .. ' bioflux made in all', out.totalDrawnPerMinute.phase * minutes >= ex.minTotalCount - 1e-9, {made = out.totalDrawnPerMinute.phase * minutes}) end
  for id, r in pairs(ex.fedRange or {}) do
    local got = out.fedPerMinute[id] and out.fedPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' taken between ' .. r.min .. ' and ' .. r.max .. ' per minute', got >= r.min and got <= r.max, {measured = got})
  end
  for item, ceiling in pairs(ex.maxAgeSeconds or {}) do
    record(t, spec.name .. ': the oldest ' .. item .. ' on the belts at most ' .. ceiling .. ' s', ph.maxAge[item] <= ceiling, {oldest = ph.maxAge[item]})
  end
  if ex.noForeign ~= false then record(t, spec.name .. ': no exit ever held anything but its own product', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign}) end
  if ex.noSpoilageOnBelts then record(t, spec.name .. ': no spoilage stood on a feed belt', ph.spoilageOnBelts == 0, {seen = ph.spoilageOnBelts}) end
  if ex.stopped then
    local still = {}
    for _, m in ipairs(out.machines) do if m.productsInLastMinutes > 0 then still[#still + 1] = {entity = m.entity, recipe = m.recipe, crafts = m.productsInLastMinutes} end end
    record(t, spec.name .. ': no machine crafted in the last ' .. ex.stopped .. ' minutes', #still == 0, still)
  end
  if ex.stoppedMachine then
    local still = {}
    for _, m in ipairs(out.machines) do if m.role == ex.stoppedMachine.role and m.productsInLastMinutes > 0 then still[#still + 1] = {entity = m.entity, crafts = m.productsInLastMinutes} end end
    record(t, spec.name .. ': ' .. ex.stoppedMachine.role .. ' crafted nothing in the last ' .. ex.stoppedMachine.minutes .. ' minutes', #still == 0, still)
  end
  if ex.recoverTo then
    local ids = ex.recoverTo.ids
    local span = ex.recoverTo.windowSeconds or 60
    local seconds = {}
    for k = 1, #(ph.seconds[ids[1]] or {}) do seconds[k] = sum_ids(ph.seconds, ids, k) end
    local reached
    for s = span, #seconds do
      local sum = 0
      for k = s - span + 1, s do sum = sum + seconds[k] end
      if sum >= ex.recoverTo.target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = ex.recoverTo.target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span}
    record(t, spec.name .. ': bioflux back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. ex.recoverTo.target .. ' within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
  end
  if ex.allMachinesCraft then
    local idle = {}
    for _, m in ipairs(out.machines) do if m.products <= 0 then idle[#idle + 1] = {entity = m.entity, recipe = m.recipe} end end
    record(t, spec.name .. ': every machine crafted', #idle == 0, idle)
  end
  if ex.noSpoilageStuckInMachines then
    local stuck = {}
    for id, h in pairs(out.holdingsAtEnd.machine) do for _, inv in ipairs({'input', 'output', 'trash'}) do if (h[inv].spoilage or 0) > 0 then stuck[#stuck + 1] = {machine = id, inventory = inv, count = h[inv].spoilage} end end end
    record(t, spec.name .. ': no spoilage left in a machine\'s input, output or trash slots', #stuck == 0, stuck)
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description}, protocol = P, phases = t.results, routeEvidence = t.routes,
    surface = {name = t.surface.name, pressure = t.surface.get_property('pressure'), gravity = t.surface.get_property('gravity')},
    blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-biflux/native-report.json', helpers.table_to_json(report), false)
  log('AGRI_BIFLUX_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI_BIFLUX_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  for _, in_ in ipairs(t.inputs) do feed(t, in_, spec.feed[in_.id] or 'none', ph) end
  for _, out in ipairs(t.outputs) do drain(t, out, spec.draw[out.id] or 'none', tick, ph, spec.expect and spec.expect.allowForeign) end
  if rel % 60 == 0 then
    for _, out in ipairs(t.outputs) do local s = ph.seconds[out.id]; s[#s + 1] = ph.drawnSecond[out.id] or 0 end
    for _, m in ipairs(t.machines) do local e = live(t, m.entity); local name = e and status_name(e) or 'not_built'; local s = ph.status[m.entity] or {}; s[name] = (s[name] or 0) + 1; ph.status[m.entity] = s end
    ph.drawnSecond = {}
    if rel >= (spec.measureFrom or 0) then
      local worst, spoilage = ages(t)
      for item, v in pairs(worst) do if v > ph.maxAge[item] then ph.maxAge[item] = v end end
      if spoilage > 0 then ph.spoilageOnBelts = ph.spoilageOnBelts + 1 end
    end
    if rel % PER_MINUTE == 0 then
      local row = {fed = {}, drawn = {}}
      for id, v in pairs(ph.fed) do row.fed[id] = v - (ph.lastFed and ph.lastFed[id] or 0) end
      for id, v in pairs(ph.drawn) do row.drawn[id] = v - (ph.lastDrawn and ph.lastDrawn[id] or 0) end
      ph.minutes[#ph.minutes + 1] = row
      ph.lastFed, ph.lastDrawn = {}, {}
      for id, v in pairs(ph.fed) do ph.lastFed[id] = v end
      for id, v in pairs(ph.drawn) do ph.lastDrawn[id] = v end
    end
  end
  local tailMinutes = spec.expect and (spec.expect.stopped or (spec.expect.stoppedMachine and spec.expect.stoppedMachine.minutes))
  if tailMinutes and rel == spec.ticks - tailMinutes * PER_MINUTE then ph.craftsTail = snapshot_machines(t) end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
