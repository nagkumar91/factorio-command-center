-- Native harness of the agricultural-loop yumako processing blueprint, revision 6 (brief 2, belt free). One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. Around it stand the neighbours it talks to (all stand-ins of other briefs):
--   * the two tower inserters of brief 1 with a small chest each in place of the tower (fruit offered at the figure of the phase, never more than 8 ahead);
--   * the real roboport of the save at (173, 68) with its power, and REAL logistic robots (research: the manifest closure plus worker-robots-speed-1..4 and
--     worker-robots-storage-1..2, so 8.25 tiles a second and a payload of 3), a passive provider chest with nutrients (brief 5's stand-in) and the requester
--     chests RQ-M1 (request 327) and RQ-M2 (request 149) of brief 4 and RQ-S (request 30 seeds) of brief 1;
--   * consumers: a real bulk inserter beside each mash requester (brief 4's chamber face) lets mash out at 164 and 74 a minute (the script switches it on and off
--     against a running allowance) into a voided chest, so the inserter picks the stack exactly as the game does; RQ-S loses 1.37 seeds a minute (the tower's planting).
-- Everything the line moves goes through its crates and the robots; nothing is repaired. The scenario is a list of phases. Per phase the harness records what
-- each hand-off carried per minute, what the chambers crafted and their status shares, the age of the mash at every stage, what the crates held, and whether
-- anything but the intended item stood where it should not.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600
local MASH_LIFE = M.mashLifeSeconds or 180

local function require_ok(ok, message) if not ok then error('AGRI6_02: ' .. message) end end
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
local function live(e) if e and e.valid then return e end end
local function contents_map(inv)
  local out = {}
  for _, c in pairs(inv.get_contents()) do out[c.name] = (out[c.name] or 0) + c.count end
  return out
end
local function chest_inv(e) return e.get_inventory(defines.inventory.chest) end
-- surface position of a world tile centre of the brief
local function sp(t, wx, wy) return {wx - M.anchor.x + t.offset.x, wy - M.anchor.y + t.offset.y} end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
  t.powerOn = on
end
local function fixture(t, name, wx, wy, direction)
  local e = t.surface.create_entity{name = name, position = sp(t, wx, wy), force = t.force, direction = direction}
  require_ok(e, 'fixture placement ' .. name .. ' at ' .. wx .. ',' .. wy); t.fixtures[#t.fixtures + 1] = e; return e
end
local VEC = {west = {-1, 0}, east = {1, 0}, north = {0, -1}, south = {0, 1}}
-- an inserter that picks up from the given side (the harness asks the game where it picks up and flips it if needed)
local function fixture_inserter(t, name, wx, wy, side)
  local target = sp(t, wx + VEC[side][1], wy + VEC[side][2])
  for _, d in ipairs({defines.direction.north, defines.direction.east, defines.direction.south, defines.direction.west}) do
    local e = t.surface.create_entity{name = name, position = sp(t, wx, wy), force = t.force, direction = d}
    require_ok(e, 'fixture inserter ' .. name)
    local pk = e.pickup_position
    if math.abs(pk.x - target[1]) < 0.6 and math.abs(pk.y - target[2]) < 0.6 then t.fixtures[#t.fixtures + 1] = e; return e end
    e.destroy()
  end
  error('AGRI6_02: no direction picks up from ' .. side)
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
  require_ok(point, 'logistic point of a requester chest')
  local section = point.get_section(1) or point.add_section()
  if count > 0 then section.filters = {{value = {name = item, quality = 'normal', comparator = '='}, min = count}} else section.filters = {} end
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
  local surface, force = t.surface, t.force
  local exact, count = true, 0
  local dx, dy = t.offset.x, t.offset.y
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name == 'fast-inserter' or spec.name == 'bulk-inserter' then
      if e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
      local want, got, same = spec.filters or {}, {}, true
      for i = 1, 5 do local f = e.get_filter(i); got[#got + 1] = f and f.name or nil end
      if #got ~= #want then same = false end
      for i, name in ipairs(want) do if got[i] ~= name then same = false end end
      if #want > 0 and not e.use_filters then same = false end
      record(t, 'inserter filter as published #' .. spec.entity_number, same, {filters = got})
    end
    if spec.name == 'display-panel' then record(t, 'display panel visible #' .. spec.entity_number, e.display_panel_always_show and e.display_panel_text == spec.text) end
  end
  record(t, 'every entity imported at its exact position, direction and filter', exact, {entities = count})
  local found = 0
  for _, e in pairs(surface.find_entities_filtered{force = force}) do if e.valid and e.type ~= 'entity-ghost' then found = found + 1 end end
  record(t, 'no entity beyond the blueprint and the declared stand-ins', found == #T.entities + #t.fixtures, {found = found, blueprint = #T.entities, fixtures = #t.fixtures})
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
  record(t, 'research gives the planned robots: speed +175% (8.25 tiles a second) and payload 3', math.abs(force.worker_robots_speed_modifier - M.robots.speedBonus) < 1e-9 and force.worker_robots_storage_bonus == M.robots.storageBonus, {speed = force.worker_robots_speed_modifier, storage = force.worker_robots_storage_bonus})
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local source, dest = t.entities[r.sourceEntity], t.entities[r.destEntity]
    local function inside(e, pos) local b = e.selection_box; return pos.x > b.left_top.x and pos.x < b.right_bottom.x and pos.y > b.left_top.y and pos.y < b.right_bottom.y end
    record(t, r.label .. ' #' .. r.inserter, source and dest and inside(source, a.pickup_position) and inside(dest, a.drop_position))
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  -- The circuit cap and its wire.
  for _, c in ipairs(M.caps) do
    local arm, crate = t.entities[c.inserter], t.entities[c.crate]
    local red = arm.get_wire_connector(defines.wire_connector_id.circuit_red, false)
    local joined = red and red.is_connected_to(crate.get_wire_connector(defines.wire_connector_id.circuit_red, false))
    local cb = arm.get_control_behavior()
    local cc = cb and cb.circuit_condition
    record(t, 'the mash arm #' .. c.inserter .. ' is wired to its crate and enabled only while it holds fewer than ' .. c.cap .. ' mash', joined and cb.circuit_enable_disable and cc and cc.first_signal and cc.first_signal.name == 'yumako-mash' and cc.comparator == '<' and cc.constant == c.cap, {joined = joined, enable = cb and cb.circuit_enable_disable, condition = cc})
  end
  -- The requester crates ask for exactly what the blueprint says.
  for _, q in ipairs(M.requesters) do
    local r = requests_of(t.entities[q.entity])
    record(t, q.id .. ' requests exactly ' .. q.request .. ' ' .. q.item .. ' as published', #r == 1 and r[1].name == q.item and r[1].count == q.request and (r[1].quality == nil or r[1].quality == 'normal'), r)
  end
  record(t, 'entry pole joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(t.entities[M.power.entry].get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  local m = t.entities[M.machines[1].entity]
  local fuel = m.get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not yumako, yumako-mash or yumako-seed', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = 'yumako', count = 1} and not fuel.can_insert{name = 'yumako-mash', count = 1} and not fuel.can_insert{name = 'yumako-seed', count = 1})
  local net = t.roboport.logistic_network
  local function inNet(e) return e.logistic_network ~= nil and e.logistic_network == net end
  local all = net ~= nil and inNet(t.entities[M.ports.PM1.entity]) and inNet(t.entities[M.ports.PM2.entity]) and inNet(t.entities[M.ports.S1.entity]) and inNet(t.entities[M.ports.S2.entity]) and inNet(t.entities[M.ports['RQ-N1'].entity]) and inNet(t.entities[M.ports['RQ-N2'].entity]) and inNet(t.rqM[1]) and inNet(t.rqM[2]) and inNet(t.rqS) and inNet(t.provider)
  record(t, 'every crate (blueprint and stand-ins) is in the one logistic network of the roboport', all)
end

-- The item requests of the biochamber ghosts (modules) are fulfilled by script and their proxies removed (the robots here carry the line's items only).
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
  local force = game.create_force('agri6-02-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  for _, name in ipairs(M.robots.technologies) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, results = {}, phase = 1, phaseStart = 0,
    credit = {fruit = 0, seeds = 0, M1 = 0, M2 = 0}, standIn = {}, eaters = {}, sinks = {}, fruitIns = {}, turn = 0, spoilSinks = {}}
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
  require_ok(dx == math.floor(dx) and dy == math.floor(dy), 'the blueprint landed on whole tiles')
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
  -- outside power: a substation wired to the entry pole and one energy interface in its supply area (it also powers the roboport)
  local ext = M.power.externalWorld
  t.externalPole = fixture(t, 'substation', ext.x, ext.y)
  t.power = fixture(t, 'electric-energy-interface', ext.x + 2, ext.y)
  set_power(t, true)
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival')
    register(t, spec.entity_number, entity)
  end
  fill(t)
  -- stand-ins of the neighbours
  local N = M.neighbours
  t.roboport = fixture(t, 'roboport', N.roboport.x, N.roboport.y)
  t.roboport.get_inventory(defines.inventory.roboport_robot).insert{name = 'logistic-robot', count = SC.bots}
  t.provider = fixture(t, 'passive-provider-chest', N.nutrientProvider.x, N.nutrientProvider.y)
  t.rqM = {}
  for i, r in ipairs(N.mashRequesters) do
    t.rqM[i] = fixture(t, 'requester-chest', r.x, r.y)
    local ask = SC.requests and SC.requests[r.id] or r.request
    set_request(t.rqM[i], 'yumako-mash', ask)
    record(t, r.id .. ' (brief 4) asks for ' .. ask .. ' mash', (requests_of(t.rqM[i])[1] or {}).count == ask, requests_of(t.rqM[i]))
    t.eaters[i] = fixture_inserter(t, 'bulk-inserter', r.x + 1, r.y, 'west')
    t.sinks[i] = fixture(t, 'steel-chest', r.x + 2, r.y)
    -- brief 4's spoilage filter inserter beside each mash requester (the brief asks for one): expired mash goes to a voided chest
    local south = i == 2
    local si = fixture_inserter(t, 'fast-inserter', r.x, r.y + (south and 1 or -1), south and 'north' or 'south')
    si.use_filters = true
    si.set_filter(1, {name = 'spoilage'})
    record(t, 'brief 4 stand-in: the spoilage inserter beside ' .. r.id .. ' takes spoilage only', si.get_filter(1) ~= nil and si.get_filter(1).name == 'spoilage' and si.use_filters and si.inserter_filter_mode == 'whitelist', {filter = si.get_filter(1), use = si.use_filters, mode = si.inserter_filter_mode})
    t.spoilSinks[i] = fixture(t, 'steel-chest', r.x, r.y + (south and 2 or -2))
  end
  t.rqS = fixture(t, 'requester-chest', N.requesterSeeds.x, N.requesterSeeds.y)
  set_request(t.rqS, 'yumako-seed', N.requesterSeeds.request)
  chest_inv(t.rqS).insert{name = 'yumako-seed', count = N.requesterSeeds.request}
  for i, w in ipairs(N.towerInserters) do
    local from = i == 1 and {x = w.x - 1, y = w.y} or {x = w.x, y = w.y - 1}
    t.standIn[i] = fixture(t, 'steel-chest', from.x, from.y)
    t.fruitIns[i] = fixture_inserter(t, 'fast-inserter', w.x, w.y, i == 1 and 'west' or 'north')
  end
  after_build(t)
end)

-- ---- per tick -----------------------------------------------------------------------------------------------------------------
local function feed_fruit(t, ph, mode)
  if mode == 'none' then return end
  if mode == 'generous' then
    for _, c in ipairs(t.standIn) do
      local inv = chest_inv(c)
      local have = inv.get_item_count('yumako')
      if have < 40 then local n = inv.insert{name = 'yumako', count = 40 - have}; ph.c.fruitAdded = ph.c.fruitAdded + n end
    end
    return
  end
  t.credit.fruit = math.min(8, t.credit.fruit + mode / PER_MINUTE)
  while t.credit.fruit >= 1 do
    -- one item to whichever stand-in chest holds fewer (never more than 8 ahead), ties in turn: the tower gives each inserter what it asks for
    local best, bestN
    for k = 1, #t.standIn do
      local c_ = t.standIn[(t.turn + k - 1) % #t.standIn + 1]
      local n = chest_inv(c_).get_item_count('yumako')
      if n < 8 and (not best or n < bestN) then best, bestN = c_, n end
    end
    if not best then break end
    t.turn = t.turn + 1
    chest_inv(best).insert{name = 'yumako', count = 1}
    t.credit.fruit = t.credit.fruit - 1; ph.c.fruitAdded = ph.c.fruitAdded + 1
  end
end
-- The bioflux chambers of brief 4: a real inserter takes mash from its requester crate; the script lets it work only while the minute's allowance is not used up.
local function eat(t, ph, spec)
  local rate = spec.consume
  for i, r in ipairs(M.neighbours.mashRequesters) do
    local key = 'M' .. i
    local sink = chest_inv(t.sinks[i])
    -- what the inserter put in the voided chest since the last tick: counted, its age (spoil percent of the stack) noted, removed
    for s = 1, #sink do
      local st = sink[s]
      if st.valid_for_read then
        if st.name == 'yumako-mash' then
          local pct, n = st.spoil_percent or 0, st.count
          local a = ph.age[r.id] or {max = 0, sum = 0, n = 0}
          a.max = math.max(a.max, pct); a.sum = a.sum + pct * n; a.n = a.n + n; ph.age[r.id] = a
          ph.c[key] = ph.c[key] + n; t.credit[key] = t.credit[key] - n
        else
          ph.foreignAtSink = (ph.foreignAtSink or 0) + st.count
        end
      end
    end
    sink.clear()
    local spoilInv = chest_inv(t.spoilSinks[i])
    local expired = spoilInv.get_item_count('spoilage')
    if expired > 0 then ph.c['spoiled' .. key] = ph.c['spoiled' .. key] + expired; spoilInv.clear() end
    if not rate then t.credit[key] = 0; t.eaters[i].disabled_by_script = true
    else
      local scale = rate == true and 1 or rate
      t.credit[key] = t.credit[key] + r.perMinute * scale / PER_MINUTE
      if t.credit[key] > 4 then ph.c.starved = ph.c.starved + (t.credit[key] - 4); t.credit[key] = 4 end
      t.eaters[i].disabled_by_script = t.credit[key] < 1
    end
  end
  if not rate then t.credit.seeds = 0 return end
  t.credit.seeds = math.min(4, t.credit.seeds + M.neighbours.requesterSeeds.perMinute / PER_MINUTE)
  while t.credit.seeds >= 1 do
    if chest_inv(t.rqS).remove{name = 'yumako-seed', count = 1} == 1 then t.credit.seeds = t.credit.seeds - 1; ph.c.seedsEaten = ph.c.seedsEaten + 1 else t.credit.seeds = 0; break end
  end
end
-- Capability test: the two mash crates emptied at once (robots without limit), to see what one bulk inserter carries out of a chamber.
local function drain(t, ph)
  for _, id in ipairs({'PM1', 'PM2'}) do
    local inv = chest_inv(live(t.entities[M.ports[id].entity]))
    local n = inv.get_item_count('yumako-mash')
    if n > 0 then ph.c['D' .. id] = ph.c['D' .. id] + inv.remove{name = 'yumako-mash', count = n} end
  end
end
local function top_up_provider(t, ph)
  local inv = chest_inv(t.provider)
  local have = inv.get_item_count('nutrients')
  if have < 300 then local n = inv.insert{name = 'nutrients', count = 300 - have}; ph.c.nutrientsTaken = ph.c.nutrientsTaken + n end
end

local function stack_ages(inv, item)
  local max, n = 0, 0
  for i = 1, #inv do local s = inv[i]; if s.valid_for_read and s.name == item then n = n + s.count; max = math.max(max, s.spoil_percent or 0) end end
  return max, n
end
local function sample_second(t, ph)
  local S = ph.sample
  local function spoil_in(where, inv)
    local n = inv.get_item_count('spoilage')
    if n > 0 then S.spoilageSeconds[where] = (S.spoilageSeconds[where] or 0) + 1; S.spoilageMax[where] = math.max(S.spoilageMax[where] or 0, n) end
  end
  for _, m in ipairs(t.machines) do
    local e = live(t.entities[m.entity])
    if e then
      local name = status_name(e); ph.status[m.entity] = ph.status[m.entity] or {}; ph.status[m.entity][name] = (ph.status[m.entity][name] or 0) + 1
      spoil_in(m.role .. ' output', e.get_output_inventory()); spoil_in(m.role .. ' input', e.get_inventory(defines.inventory.crafter_input))
      S.outputMash[m.role] = math.max(S.outputMash[m.role] or 0, e.get_output_inventory().get_item_count('yumako-mash'))
    end
  end
  for _, id in ipairs({'PM1', 'PM2'}) do
    local inv = chest_inv(live(t.entities[M.ports[id].entity]))
    local age, n = stack_ages(inv, 'yumako-mash')
    S.pmMax[id] = math.max(S.pmMax[id] or 0, n); S.pmAge[id] = math.max(S.pmAge[id] or 0, age); S.pmSum[id] = (S.pmSum[id] or 0) + n
    spoil_in(id, inv)
  end
  for _, id in ipairs({'S1', 'S2'}) do local inv = chest_inv(live(t.entities[M.ports[id].entity])); spoil_in(id, inv); S.seeds[id] = inv.get_item_count('yumako-seed') end
  for _, id in ipairs({'RQ-N1', 'RQ-N2'}) do
    local inv = chest_inv(live(t.entities[M.ports[id].entity])); spoil_in(id, inv)
    local n = inv.get_item_count('nutrients'); S.nutrientsMin[id] = math.min(S.nutrientsMin[id] or n, n); S.nutrientsMax[id] = math.max(S.nutrientsMax[id] or 0, n)
  end
  for i, r in ipairs(M.neighbours.mashRequesters) do
    local inv = chest_inv(t.rqM[i]); local age, n = stack_ages(inv, 'yumako-mash')
    S.rqAge[r.id] = math.max(S.rqAge[r.id] or 0, age); S.rqMax[r.id] = math.max(S.rqMax[r.id] or 0, n)
    S.rqMin[r.id] = math.min(S.rqMin[r.id] or n, n)
    local sp_ = inv.get_item_count('spoilage'); if sp_ > 0 then S.rqSpoilage[r.id] = math.max(S.rqSpoilage[r.id] or 0, sp_) end
  end
  local seedsHere = chest_inv(t.rqS).get_item_count('yumako-seed')
  S.rqSeedMin = math.min(S.rqSeedMin or seedsHere, seedsHere); S.rqSeedMax = math.max(S.rqSeedMax or 0, seedsHere)
  S.fixtureStatus = S.fixtureStatus or {}
  for i, e in ipairs(t.fruitIns) do local k = 'tower inserter ' .. i .. ' ' .. status_name(e); S.fixtureStatus[k] = (S.fixtureStatus[k] or 0) + 1 end
  for i, e in ipairs(t.eaters) do local k = 'bioflux inserter ' .. i .. ' ' .. status_name(e); S.fixtureStatus[k] = (S.fixtureStatus[k] or 0) + 1 end
  local carrying = 0
  for _, r in pairs(t.surface.find_entities_filtered{name = 'logistic-robot'}) do
    if not r.get_inventory(defines.inventory.robot_cargo).is_empty() then carrying = carrying + 1 end
    if r.energy <= 0 then S.zeroEnergy = (S.zeroEnergy or 0) + 1 end
  end
  S.botsCarryingSum = (S.botsCarryingSum or 0) + carrying; S.botsCarryingMax = math.max(S.botsCarryingMax or 0, carrying); S.samples = (S.samples or 0) + 1
end

local function snapshot_machines(t)
  local s = {}
  for _, m in ipairs(t.machines) do local e = live(t.entities[m.entity]); s[m.entity] = e and e.products_finished or 0 end
  return s
end
local function stats(t, name) local st = t.force.get_item_production_statistics(t.surface); return {made = st.get_input_count(name), used = st.get_output_count(name)} end
local ITEMS = {'yumako-mash', 'yumako-seed', 'nutrients', 'yumako'}
local function cum_now(t, ph)
  local row = {}
  for k, v in pairs(ph.c) do row[k] = v end
  for _, item in ipairs(ITEMS) do
    local s = stats(t, item); row['made:' .. item] = s.made - ph.base[item].made; row['used:' .. item] = s.used - ph.base[item].used
  end
  for _, m in ipairs(t.machines) do local e = live(t.entities[m.entity]); row['crafts:' .. m.role] = (e and e.products_finished or 0) - ph.craftsAtStart[m.entity] end
  return row
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, c = {fruitAdded = 0, M1 = 0, M2 = 0, seedsEaten = 0, nutrientsTaken = 0, starved = 0, DPM1 = 0, DPM2 = 0, spoiledM1 = 0, spoiledM2 = 0}, age = {}, foreign = {}, status = {}, cum = {}, sec = {}, tails = {}, base = {},
    craftsAtStart = snapshot_machines(t), standInStart = 0,
    sample = {spoilageSeconds = {}, spoilageMax = {}, outputMash = {}, pmMax = {}, pmAge = {}, pmSum = {}, seeds = {}, nutrientsMin = {}, nutrientsMax = {}, rqAge = {}, rqMax = {}, rqMin = {}, rqSpoilage = {}}}
  for _, item in ipairs(ITEMS) do ph.base[item] = stats(t, item) end
  for _, c in ipairs(t.standIn) do ph.standInStart = ph.standInStart + chest_inv(c).get_item_count('yumako') end
  -- phase events: the fuel of YP1 cut or restored
  if spec.n1 == 'cut' then
    local chest = t.entities[M.ports['RQ-N1'].entity]
    set_request(chest, 'nutrients', 0); chest_inv(chest).clear()
  elseif spec.n1 == 'on' then
    set_request(t.entities[M.ports['RQ-N1'].entity], 'nutrients', M.ports['RQ-N1'].request)
  end
  -- brief 4's requesters stop asking (the bioflux chambers are full) or ask again
  if (spec.requestsOff or false) ~= (t.requestsOff or false) then
    for i, r in ipairs(M.neighbours.mashRequesters) do set_request(t.rqM[i], 'yumako-mash', spec.requestsOff and 0 or (SC.requests and SC.requests[r.id] or r.request)) end
    t.requestsOff = spec.requestsOff or false
  end
  t.phaseData[index] = ph
  return ph
end

local function window(ph, key, fromMinute, toMinute)
  local a = fromMinute > 0 and ph.cum[fromMinute] or {}
  local b = ph.cum[toMinute]
  return ((b and b[key]) or 0) - (a[key] or 0)
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local wMin = (ticks - from) / PER_MINUTE
  local first = math.floor(from / PER_MINUTE + 0.5)
  if ticks % PER_MINUTE ~= 0 then ph.cum[#ph.cum + 1] = cum_now(t, ph) end
  local last = #ph.cum
  local function per(key) return window(ph, key, first, last) / wMin end
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = wMin, spec = {fruit = spec.fruit, consume = spec.consume, n1 = spec.n1}, perMinute = {}, machines = {}, foreign = ph.foreign}
  local keys = {'fruitAdded', 'M1', 'M2', 'DPM1', 'DPM2', 'spoiledM1', 'spoiledM2', 'seedsEaten', 'nutrientsTaken', 'starved', 'made:yumako-mash', 'used:yumako-mash', 'made:yumako-seed', 'made:nutrients', 'used:nutrients', 'used:yumako'}
  for _, k in ipairs(keys) do out.perMinute[k] = per(k) end
  out.perMinute.mashDelivered = out.perMinute.M1 + out.perMinute.M2
  local standInEnd = 0
  for _, c in ipairs(t.standIn) do standInEnd = standInEnd + chest_inv(c).get_item_count('yumako') end
  out.perMinute.fruitTaken = (ph.c.fruitAdded - (standInEnd - ph.standInStart)) / minutes
  out.fruitLeftInStandIns = standInEnd
  out.ageAtConsumption = {}
  for id, a in pairs(ph.age) do out.ageAtConsumption[id] = {maxSeconds = a.max * MASH_LIFE, meanSeconds = a.sum / a.n * MASH_LIFE, items = a.n} end
  local S = ph.sample
  out.samples = {spoilageSeconds = S.spoilageSeconds, spoilageMax = S.spoilageMax, outputMashMax = S.outputMash, pmMax = S.pmMax, pmMeanContent = {}, pmAgeMaxSeconds = {}, seedsInCrates = S.seeds, nutrientsMin = S.nutrientsMin, nutrientsMax = S.nutrientsMax,
    rqAgeMaxSeconds = {}, rqMax = S.rqMax, rqMin = S.rqMin, rqSpoilage = S.rqSpoilage, rqSeedMin = S.rqSeedMin, rqSeedMax = S.rqSeedMax, fixtureStatus = S.fixtureStatus, zeroEnergySeconds = S.zeroEnergy or 0, fixtureStatus = S.fixtureStatus, botsCarryingMean = (S.botsCarryingSum or 0) / math.max(1, S.samples or 1), botsCarryingMax = S.botsCarryingMax or 0}
  for id, v in pairs(S.pmAge) do out.samples.pmAgeMaxSeconds[id] = v * MASH_LIFE end
  for id, v in pairs(S.pmSum) do out.samples.pmMeanContent[id] = v / math.max(1, S.samples or 1) end
  for id, v in pairs(S.rqAge) do out.samples.rqAgeMaxSeconds[id] = v * MASH_LIFE end
  local byRole = {}
  for _, m in ipairs(t.machines) do
    local e = live(t.entities[m.entity])
    local finished = e and e.products_finished or 0
    local made = finished - ph.craftsAtStart[m.entity]
    local row = {entity = m.entity, role = m.role, recipe = m.recipe, products = made, productsPerMinute = made / minutes, craftsPerMinuteMeasured = window(ph, 'crafts:' .. m.role, first, last) / wMin, statusSamples = ph.status[m.entity] or {}, statusAtEnd = e and status_name(e) or 'not built', craftsInLast = {}}
    for n, snap in pairs(ph.tails) do row.craftsInLast[tostring(n)] = finished - snap[m.entity] end
    out.machines[#out.machines + 1] = row; byRole[m.role] = row
  end
  local holdings = {chambers = {}, crates = {}}
  for _, m in ipairs(t.machines) do
    local e = live(t.entities[m.entity])
    if e then holdings.chambers[m.role] = {output = contents_map(e.get_output_inventory()), fuel = contents_map(e.get_fuel_inventory()), input = contents_map(e.get_inventory(defines.inventory.crafter_input)), status = status_name(e)} end
  end
  for id, port in pairs(M.ports) do if port.kind ~= 'direct' then holdings.crates[id] = contents_map(chest_inv(live(t.entities[port.entity]))) end end
  holdings.requestersOfBrief4 = {}
  for i, r in ipairs(M.neighbours.mashRequesters) do holdings.requestersOfBrief4[r.id] = contents_map(chest_inv(t.rqM[i])) end
  holdings.RQS = contents_map(chest_inv(t.rqS))
  out.holdingsAtEnd = holdings

  local ex = spec.expect or {}
  local function num(key) return out.perMinute[key] or 0 end
  for key, floor in pairs(ex.min or {}) do record(t, spec.name .. ': ' .. key .. ' at least ' .. floor .. ' per minute', num(key) >= floor - 1e-9, {measured = num(key), floor = floor}) end
  for key, ceiling in pairs(ex.max or {}) do record(t, spec.name .. ': ' .. key .. ' at most ' .. ceiling .. ' per minute', num(key) <= ceiling + 1e-9, {measured = num(key), ceiling = ceiling}) end
  for key, r in pairs(ex.range or {}) do record(t, spec.name .. ': ' .. key .. ' between ' .. r.min .. ' and ' .. r.max .. ' per minute', num(key) >= r.min and num(key) <= r.max, {measured = num(key)}) end
  if ex.ageAtConsumptionSeconds then
    local worst = 0
    for _, a in pairs(out.ageAtConsumption) do worst = math.max(worst, a.maxSeconds) end
    out.worstAgeAtConsumptionSeconds = worst
    record(t, spec.name .. ': mash is taken from RQ-M1 and RQ-M2 (first stack first, as an inserter would) at most ' .. ex.ageAtConsumptionSeconds .. ' s after it was made', next(out.ageAtConsumption) ~= nil and worst <= ex.ageAtConsumptionSeconds, {worst = worst})
  end
  if ex.ageInCratesSeconds then
    local worst = 0
    for _, v in pairs(out.samples.rqAgeMaxSeconds) do worst = math.max(worst, v) end
    for _, v in pairs(out.samples.pmAgeMaxSeconds) do worst = math.max(worst, v) end
    out.worstAgeInCratesSeconds = worst
    record(t, spec.name .. ': no mash stack in PM1, PM2, RQ-M1 or RQ-M2 is ever older than ' .. ex.ageInCratesSeconds .. ' s', worst <= ex.ageInCratesSeconds, {worst = worst, pm = out.samples.pmAgeMaxSeconds, rq = out.samples.rqAgeMaxSeconds})
  end
  if ex.noSpoilageMine then
    local found = {}
    for where, n in pairs(S.spoilageSeconds) do found[#found + 1] = {where = where, seconds = n, most = S.spoilageMax[where]} end
    record(t, spec.name .. ': no spoilage item in the chambers, PM1, PM2, S1, S2, RQ-N1 or RQ-N2 at any second of the phase', #found == 0, found)
  end
  if ex.noSpoilageRequesters then
    local found = {}
    for id, n in pairs(S.rqSpoilage) do found[#found + 1] = {where = id, most = n} end
    record(t, spec.name .. ': no spoilage item in the mash requester crates RQ-M1 and RQ-M2', #found == 0, found)
  end
  if ex.pmReachedCap then
    local c = ex.pmReachedCap
    local ok = true
    for _, id in ipairs({'PM1', 'PM2'}) do ok = ok and (S.pmMax[id] or 0) >= c.min and (S.pmMax[id] or 0) <= c.max end
    record(t, spec.name .. ': PM1 and PM2 fill to the cap and the arm stops there (' .. c.min .. ' to ' .. c.max .. ' mash)', ok, S.pmMax)
  end
  if ex.pmMax then
    local ok = true
    for _, id in ipairs({'PM1', 'PM2'}) do ok = ok and (S.pmMax[id] or 0) <= ex.pmMax end
    record(t, spec.name .. ': PM1 and PM2 never hold more than ' .. ex.pmMax .. ' mash', ok, S.pmMax)
  end
  if ex.stalledLastTicks then
    local still = {}
    for _, m in ipairs(out.machines) do local c = m.craftsInLast[tostring(ex.stalledLastTicks)] or m.products; if c > 0 then still[#still + 1] = {role = m.role, crafts = c} end end
    record(t, spec.name .. ': no chamber crafted in the last ' .. ex.stalledLastTicks / 60 .. ' s (the mash arm stopped at the cap, the chamber filled and stalled)', #still == 0, still)
  end
  for role, n in pairs(ex.idle or {}) do
    local c = byRole[role] and byRole[role].craftsInLast[tostring(n)] or -1
    record(t, spec.name .. ': ' .. role .. ' crafted nothing in the last ' .. n / 3600 .. ' minutes', c == 0, {crafts = c})
  end
  for role, n in pairs(ex.busy or {}) do
    local c = byRole[role] and byRole[role].craftsInLast[tostring(n)] or -1
    record(t, spec.name .. ': ' .. role .. ' crafted in the last ' .. n / 3600 .. ' minutes', c > 0, {crafts = c})
  end
  for role, floor in pairs(ex.craftsMin or {}) do
    local c = byRole[role] and byRole[role].craftsPerMinuteMeasured or 0
    record(t, spec.name .. ': ' .. role .. ' finished products (crafts x 1.74; 72 crafts = 125.3) at least ' .. floor .. ' a minute', c >= floor - 1e-9, {crafts = c})
  end
  if ex.rqSeedMin then record(t, spec.name .. ': the seed requester RQ-S never fell below ' .. ex.rqSeedMin .. ' seeds (the robots collect S1 and S2)', (S.rqSeedMin or 0) >= ex.rqSeedMin, {min = S.rqSeedMin, max = S.rqSeedMax}) end
  if ex.fuelCratesBounded then
    record(t, spec.name .. ': the fuel crates never hold more than their request plus one delivery', (S.nutrientsMax['RQ-N1'] or 0) <= M.ports['RQ-N1'].request + 10 and (S.nutrientsMax['RQ-N2'] or 0) <= M.ports['RQ-N2'].request + 10, {min = S.nutrientsMin, max = S.nutrientsMax})
  end
  if ex.noZeroEnergy then record(t, spec.name .. ': no robot ever at zero energy', (S.zeroEnergy or 0) == 0, {seconds = S.zeroEnergy}) end
  if ex.recoverTo then
    local span = ex.recoverTo.windowSeconds or 60
    local seconds = ph.sec
    local reached
    for s = span, #seconds do
      local sum = seconds[s] - (seconds[s - span] or 0)
      if sum >= ex.recoverTo.target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = ex.recoverTo.target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span}
    record(t, spec.name .. ': mash delivered to the bioflux chambers back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. ex.recoverTo.target .. ' within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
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
    robots = {speedModifier = t.force.worker_robots_speed_modifier, storageBonus = t.force.worker_robots_storage_bonus, count = SC.bots},
    blueprintEntityCount = #T.entities, mashLifeSeconds = M.mashLifeSeconds, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-6-02-yumako-processing/native-report.json', helpers.table_to_json(report), false)
  log('AGRI6_02_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI6_02_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  if tick == 300 then
    local net = t.roboport.logistic_network
    record(t, 'the roboport network holds all ' .. SC.bots .. ' robots', net ~= nil and net.all_logistic_robots == SC.bots, {robots = net and net.all_logistic_robots})
  end
  feed_fruit(t, ph, spec.fruit or 'none')
  eat(t, ph, spec)
  if spec.drain and tick % 4 == 0 then drain(t, ph) end
  if tick % 30 == 0 then top_up_provider(t, ph) end
  if rel % 60 == 0 then
    sample_second(t, ph)
    ph.sec[#ph.sec + 1] = ph.c.M1 + ph.c.M2
    if rel % PER_MINUTE == 0 then ph.cum[#ph.cum + 1] = cum_now(t, ph) end
  end
  for _, n in pairs(spec.tailTicks or {}) do if rel == spec.ticks - n then ph.tails[n] = snapshot_machines(t) end end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
