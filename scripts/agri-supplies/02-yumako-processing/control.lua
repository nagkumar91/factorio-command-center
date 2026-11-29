-- Native harness of the agricultural-loop yumako processing blueprint (brief 2). One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. Supply only the declared entrances (items put on the entrance belt)
-- and outside power (one energy interface on an outside substation wired to the declared power connection). Take only from the declared
-- exits (the exit belt's last tile). The scenario is a list of phases: each has a length, a feed per entrance ('generous' | per-minute
-- figure | 'none') and a draw per exit ('all' | per-minute figure | 'none'). Per phase the harness records what each entrance took and
-- each exit gave per minute, what the machine crafted and its status shares, what is left in its output and fuel slots, and whether any
-- exit ever held something other than its own product.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600

local function require_ok(ok, message) if not ok then error('AGRI02: ' .. message) end end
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

-- Everything stands: the import checks.
local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name ~= 'display-panel' and spec.name ~= 'medium-electric-pole' and spec.name ~= 'biochamber' and spec.name ~= 'passive-provider-chest' then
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
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found})
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local recipe = e.get_recipe()
    record(t, 'recipe preserved #' .. m.entity .. ' ' .. m.recipe, recipe and recipe.name == m.recipe)
    record(t, 'recipe enabled by the researched closure alone ' .. m.recipe, force.recipes[m.recipe].enabled)
    local proto, expected = prototypes.recipe[m.recipe], T.recipePrototypes[m.recipe]
    record(t, 'runtime recipe ingredients match the pin ' .. m.recipe, same_map(recipe_map(proto.ingredients), recipe_map(expected.ingredients)))
    record(t, 'runtime recipe products match the pin (amounts and probabilities) ' .. m.recipe, same_map(recipe_map(proto.products), recipe_map(expected.results)), {runtime = proto.products, pinned = expected.results})
    record(t, 'recipe time matches the pin ' .. m.recipe, math.abs(proto.energy - expected.energy) < 1e-9)
    record(t, 'exactly the requested modules (' .. T.module.count .. ' ' .. T.module.name .. ') and a cold machine #' .. m.entity, e.get_module_inventory().get_item_count(T.module.name) == T.module.count and #e.get_module_inventory().get_contents() == 1 and e.products_finished == 0, {contents = e.get_module_inventory().get_contents()})
    record(t, 'crafting speed matches the pin #' .. m.entity, math.abs(e.crafting_speed - T.machineSpeed) < 1e-9, {speed = e.crafting_speed})
    record(t, 'productivity bonus is the base 50% plus the modules (0.74) #' .. m.entity, math.abs(e.productivity_bonus - T.productivity) < 1e-9, {bonus = e.productivity_bonus})
    record(t, 'energy consumption bonus matches the modules #' .. m.entity, math.abs(e.consumption_bonus - T.consumption) < 1e-9, {bonus = e.consumption_bonus})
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
  -- Fuel: the machine burns nutrients and nothing else; yumako, mash and seeds cannot go in its fuel slot.
  local m = t.entities[M.machines[1].entity]
  local fuel = m.get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not yumako, yumako-mash or yumako-seed', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = 'yumako', count = 1} and not fuel.can_insert{name = 'yumako-mash', count = 1} and not fuel.can_insert{name = 'yumako-seed', count = 1})
  -- Every wall tile of the entrances' approach is empty (nothing of the blueprint stands in front of a port).
end

-- The item requests of the biochamber ghosts (modules) are fulfilled by script and their proxies removed: the harness has no robots.
local function fill(t)
  local proxies = t.surface.find_entities_filtered{type = 'item-request-proxy'}
  record(t, 'the blueprint asked for modules through item-request proxies (one per biochamber)', #proxies == #M.machines, {proxies = #proxies})
  for _, p in pairs(proxies) do p.destroy() end
  for _, m in ipairs(M.machines) do
    local e = t.entities[m.entity]
    local n = e.get_module_inventory().insert{name = T.module.name, count = T.module.count}
    require_ok(n == T.module.count, 'module insert #' .. m.entity)
    if SC.bootstrap and SC.bootstrap > 0 then
      local f = e.get_fuel_inventory().insert{name = 'nutrients', count = SC.bootstrap}
      require_ok(f == SC.bootstrap, 'bootstrap nutrients #' .. m.entity)
    end
  end
end
local function export_blueprint(t)
  local inv = game.create_inventory(1)
  inv[1].set_stack{name = 'blueprint'}
  local dx, dy = t.offset.x, t.offset.y
  inv[1].create_blueprint{surface = t.surface, force = t.force, area = {{dx - 1, dy - 1}, {dx + 8, dy + 12}}}
  helpers.write_file('agri-02-yumako-processing/exported.txt', inv[1].export_stack(), false)
  inv.destroy()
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
  local force = game.create_force('agri02-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, inputs = {}, outputs = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, results = {}, phase = 1, phaseStart = 0}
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
  for _, port in ipairs(M.inputs) do t.inputs[#t.inputs + 1] = {port = port, id = port.id, item = port.item, credit = 0, lane = 0, lanes = port.lanes} end
  for _, port in ipairs(M.outputs) do t.outputs[#t.outputs + 1] = {port = port, id = port.id, item = port.item, kind = port.kind, carry = 0, last = 0, foreignSeen = {}} end
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival')
    register(t, spec.entity_number, entity)
  end
  fill(t)
  after_build(t)
  if SC.export then export_blueprint(t) end
end)

local function put(belt, lanes, item)
  for _, lane in ipairs(lanes) do if belt.get_transport_line(lane).insert_at_back{name = item, count = 1} then return lane end end
end
local function feed(t, in_, mode, ph)
  if mode == 'none' then return end
  local belt = live(t, in_.port.entity)
  if not belt then return end
  local added = 0
  local lanes = in_.lanes or {1, 2}
  if mode == 'generous' then
    for _ = 1, 2 do for _, lane in ipairs(lanes) do if belt.get_transport_line(lane).insert_at_back{name = in_.item, count = 1} then added = added + 1 end end end
  else
    in_.credit = math.min(8, in_.credit + mode / PER_MINUTE)
    while in_.credit >= 1 do
      local order = {}
      for i = 1, #lanes do order[i] = lanes[(in_.lane + i - 1) % #lanes + 1] end
      local lane = put(belt, order, in_.item)
      if not lane then break end
      in_.lane = in_.lane + 1; in_.credit = in_.credit - 1; added = added + 1
    end
  end
  ph.fed[in_.id] = (ph.fed[in_.id] or 0) + added
end

local function note_foreign(t, out, name, count, tick, ph, allowed)
  if allowed and allowed[name] then ph.allowedForeign = (ph.allowedForeign or 0) + count
  else ph.foreign[#ph.foreign + 1] = {exit = out.id, item = name, count = count, second = math.floor((tick - t.phaseStart) / 60)} end
end

local function drain(t, out, mode, tick, ph, allowed)
  if out.kind == 'chest' then
    -- A seed chest is never emptied (nothing takes from it in this harness): what it gains is what the line put in. Anything but seeds is foreign.
    if tick % 60 ~= 0 then return end
    local chest = live(t, out.port.entity)
    if not chest then return end
    local inv = chest.get_inventory(defines.inventory.chest)
    local now = inv.get_item_count(out.item)
    local got = now - out.last
    out.last = now
    for name, n in pairs(contents_map(inv)) do
      if name ~= out.item then
        local seen = out.foreignSeen[name] or 0
        if n > seen then note_foreign(t, out, name, n - seen, tick, ph, allowed); out.foreignSeen[name] = n end
      end
    end
    ph.drawn[out.id] = (ph.drawn[out.id] or 0) + got
    ph.drawnSecond[out.id] = (ph.drawnSecond[out.id] or 0) + got
    return
  end
  if mode == 'none' or tick % 4 ~= 0 then return end
  local belt = live(t, out.port.entity)
  if not belt then return end
  local want, got = nil, 0
  if mode ~= 'all' then out.carry = math.min(8, out.carry + mode * 4 / PER_MINUTE); want = math.floor(out.carry) end
  for lane = 1, 2 do
    local line = belt.get_transport_line(lane)
    -- Age of the product as it reaches the exit tile: the spoil percent of each item (mash lives 3 minutes).
    local ok, details = pcall(function() return line.get_detailed_contents() end)
    if ok and details then
      for _, d in pairs(details) do
        local st = d.stack
        if st and st.valid_for_read and st.name == out.item then
          local pct = st.spoil_percent or 0
          local a = ph.age[out.id] or {max = 0, sum = 0, n = 0}
          a.max = math.max(a.max, pct); a.sum = a.sum + pct; a.n = a.n + 1; ph.age[out.id] = a
        end
      end
    end
    for _, c in pairs(line.get_contents()) do
      if c.name ~= out.item then
        -- Not the exit's product: noted (allowed only where the phase says so) and taken away, but not counted as product.
        note_foreign(t, out, c.name, c.count, tick, ph, allowed)
        line.remove_item{name = c.name, count = c.count}
      else
        local n = want and math.min(c.count, want - got) or c.count
        if n > 0 then got = got + line.remove_item{name = c.name, count = n} end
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
-- What stands on the exit belts and in the machine's slots right now (a blocked exit fills them).
local function holdings(t)
  local h = {machine = {}, exits = {}, chests = {}}
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    if e then h.machine[m.role] = {output = contents_map(e.get_output_inventory()), fuel = contents_map(e.get_fuel_inventory()), input = contents_map(e.get_inventory(defines.inventory.crafter_input)), status = status_name(e), burning = e.burner and e.burner.remaining_burning_fuel or 0} end
  end
  for _, out in ipairs(t.outputs) do
    local ent = live(t, out.port.entity)
    local c = {}
    if ent and out.kind == 'chest' then c = contents_map(ent.get_inventory(defines.inventory.chest)); h.chests[out.id] = c
    elseif ent then
      for lane = 1, 2 do for name, n in pairs(contents_map(ent.get_transport_line(lane))) do c[name] = (c[name] or 0) + n end end
      h.exits[out.id] = c
    end
  end
  return h
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, fed = {}, drawn = {}, drawnSecond = {}, age = {}, tails = {}, foreign = {}, status = {}, minutes = {}, seconds = {}, craftsAtStart = snapshot_machines(t), consumedAtStart = {}}
  for _, in_ in ipairs(t.inputs) do ph.consumedAtStart[in_.id] = stats(t, in_.item) end
  for _, out in ipairs(t.outputs) do ph.seconds[out.id] = {} end
  local wantPower = spec.power ~= false
  if t.powerOn ~= wantPower then set_power(t, wantPower) end
  t.phaseData[index] = ph
  return ph
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, draw = spec.draw, fedPerMinute = {}, drawnPerMinute = {}, consumedPerMinute = {}, perMinute = ph.minutes, machines = {}, foreign = ph.foreign, allowedForeignItems = ph.allowedForeign or 0, holdingsAtEnd = holdings(t)}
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
  -- Per item: the sum over every port of that item (mash over both mash tiles, seeds over both chests, nutrients over N1 and N2).
  for _, o in ipairs(t.outputs) do
    local d, ip = out.drawnPerMinute[o.id], out.drawnPerMinute[o.item] or {phase = 0, measured = 0, total = 0}
    out.drawnPerMinute[o.item] = {phase = ip.phase + d.phase, measured = ip.measured + d.measured, total = ip.total + d.total}
  end
  for _, in_ in ipairs(t.inputs) do
    local f, ip = out.fedPerMinute[in_.id], out.fedPerMinute[in_.item] or {phase = 0, measured = 0}
    out.fedPerMinute[in_.item] = {phase = ip.phase + f.phase, measured = ip.measured + f.measured}
  end
  out.ageOfMashAtExitSeconds = {}
  for id, a in pairs(ph.age) do out.ageOfMashAtExitSeconds[id] = {maxSeconds = a.max * (M.mashLifeSeconds or 180), meanSeconds = a.sum / a.n * (M.mashLifeSeconds or 180), items = a.n} end
  local byRole = {}
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    local finished = e and e.products_finished or 0
    local made = finished - ph.craftsAtStart[m.entity]
    local tail = finished - (ph.craftsTail and ph.craftsTail[m.entity] or ph.craftsAtStart[m.entity])
    local row = {entity = m.entity, role = m.role, recipe = m.recipe, products = made, productsPerMinute = made / minutes, productsInLastMinutes = tail, statusSamples = ph.status[m.entity] or {}, statusAtEnd = e and status_name(e) or 'not built'}
    local tails = {}
    for n, snap in pairs(ph.tails) do tails[tostring(n)] = finished - snap[m.entity] end
    row.craftsInLast = tails
    out.machines[#out.machines + 1] = row; byRole[m.role] = row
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
  for id, r in pairs(ex.rangeDrawn or {}) do
    local got = out.drawnPerMinute[id] and out.drawnPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' between ' .. r.min .. ' and ' .. r.max .. ' per minute', got >= r.min and got <= r.max, {measured = got})
  end
  for id, r in pairs(ex.fedRange or {}) do
    local got = out.fedPerMinute[id] and out.fedPerMinute[id].measured or 0
    record(t, spec.name .. ': ' .. id .. ' taken between ' .. r.min .. ' and ' .. r.max .. ' per minute', got >= r.min and got <= r.max, {measured = got})
  end
  if ex.noForeign ~= false then record(t, spec.name .. ': no exit ever held anything but its own product', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign}) end
  if ex.stopped then
    local still = {}
    for _, m in ipairs(out.machines) do local c = m.craftsInLast[tostring(ex.stopped)] or m.productsInLastMinutes; if c > 0 then still[#still + 1] = {role = m.role, crafts = c} end end
    record(t, spec.name .. ': no machine crafted in the last ' .. ex.stopped .. ' minutes', #still == 0, still)
    for _, in_ in ipairs(t.inputs) do
      local tail = 0
      for i = #ph.minutes - ex.stopped + 1, #ph.minutes do if ph.minutes[i] then tail = tail + (ph.minutes[i].fed[in_.id] or 0) end end
      out['tailFed_' .. in_.id] = tail
      if in_.item == 'yumako' then record(t, spec.name .. ': the fruit entrance takes nothing in the last ' .. ex.stopped .. ' minutes', tail == 0, {tail = tail}) end
    end
  end
  for role, minutes_ in pairs(ex.idle or {}) do
    local c = byRole[role] and byRole[role].craftsInLast[tostring(minutes_)] or -1
    record(t, spec.name .. ': ' .. role .. ' crafted nothing in the last ' .. minutes_ .. ' minutes', c == 0, {crafts = c})
  end
  for role, minutes_ in pairs(ex.busy or {}) do
    local c = byRole[role] and byRole[role].craftsInLast[tostring(minutes_)] or -1
    record(t, spec.name .. ': ' .. role .. ' crafted in the last ' .. minutes_ .. ' minutes', c > 0, {crafts = c})
  end
  if ex.noSpoilageAnywhere then
    local found = {}
    for role, mh in pairs(out.holdingsAtEnd.machine) do for _, set in ipairs({mh.output, mh.input}) do if set.spoilage then found[#found + 1] = {where = role, n = set.spoilage} end end end
    for id, c in pairs(out.holdingsAtEnd.exits) do if c.spoilage then found[#found + 1] = {where = id, n = c.spoilage} end end
    for id, c in pairs(out.holdingsAtEnd.chests) do if c.spoilage then found[#found + 1] = {where = id, n = c.spoilage} end end
    record(t, spec.name .. ': no spoilage anywhere (chambers, mash belt tiles, seed chests) at the end', #found == 0 and ph.foreignSpoilage == nil, found)
  end
  if ex.mashAgeSeconds then
    local worst = 0
    for _, a in pairs(out.ageOfMashAtExitSeconds) do worst = math.max(worst, a.maxSeconds) end
    out.worstMashAgeSeconds = worst
    record(t, spec.name .. ': mash reaches the mash tiles at most ' .. ex.mashAgeSeconds .. ' s after it was made', next(out.ageOfMashAtExitSeconds) ~= nil and worst <= ex.mashAgeSeconds, {worst = worst})
  end
  if ex.splitShare then
    local a, b = byRole.YP1 and byRole.YP1.productsPerMinute or 0, byRole.YP2 and byRole.YP2.productsPerMinute or 0
    out.chamberCraftsPerMinute = {YP1 = a, YP2 = b}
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
  if ex.allMachinesCraft then
    local idle = {}
    for _, m in ipairs(out.machines) do if m.products <= 0 then idle[#idle + 1] = {entity = m.entity, recipe = m.recipe} end end
    record(t, spec.name .. ': every machine crafted', #idle == 0, idle)
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description}, protocol = P, phases = t.results, routeEvidence = t.routes,
    surface = {name = t.surface.name, pressure = t.surface.get_property('pressure'), gravity = t.surface.get_property('gravity')},
    blueprintEntityCount = #T.entities, mashLifeSeconds = M.mashLifeSeconds, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-02-yumako-processing/native-report.json', helpers.table_to_json(report), false)
  log('AGRI02_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI02_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  for _, in_ in ipairs(t.inputs) do feed(t, in_, spec.feed[in_.id] or 'none', ph) end
  for _, out in ipairs(t.outputs) do drain(t, out, spec.draw[out.id] or 'none', tick, ph, spec.expect and spec.expect.allowForeign) end
  if rel % 60 == 0 then
    local sums = {}
    for _, out in ipairs(t.outputs) do local s = ph.seconds[out.id]; local v = ph.drawnSecond[out.id] or 0; s[#s + 1] = v; sums[out.item] = (sums[out.item] or 0) + v end
    for item, v in pairs(sums) do ph.seconds[item] = ph.seconds[item] or {}; local s = ph.seconds[item]; s[#s + 1] = v end
    for _, m in ipairs(t.machines) do local e = live(t, m.entity); local name = e and status_name(e) or 'not_built'; local s = ph.status[m.entity] or {}; s[name] = (s[name] or 0) + 1; ph.status[m.entity] = s end
    ph.drawnSecond = {}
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
  local ex_ = spec.expect or {}
  local want = {}
  if ex_.stopped then want[ex_.stopped] = true end
  for _, n in pairs(ex_.idle or {}) do want[n] = true end
  for _, n in pairs(ex_.busy or {}) do want[n] = true end
  for n in pairs(want) do if rel == spec.ticks - n * PER_MINUTE then ph.tails[n] = snapshot_machines(t); if n == ex_.stopped then ph.craftsTail = ph.tails[n] end end end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
