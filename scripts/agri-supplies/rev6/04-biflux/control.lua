-- Native harness of the biflux blueprint, revision 6 (bioflux chambers, belt-free). One scenario per game run.
-- The exact blueprint is imported on a Gleba surface and never repaired. Around it stand only fixtures that belong to OTHER blueprints or to the save:
--   * the existing roboport at world (173, 68) with its own power (one substation and one energy interface) and N real logistic robots in it
--     (force research: worker robot speed 1-4 = x2.75 = 8.25 tiles/s, storage 1-2 = payload 3);
--   * passive provider chests standing for the upstream blueprints: mash (brief 2), jelly (brief 3), nutrients (brief 5). A feed adds fresh items at the
--     per-minute figure of the phase and stops at a cap (one minute of production), as a circuit-capped provider does;
--   * two steel chests on the nutrient chamber NC tiles the two BF1 bulk inserters drop on (they hold one stack, are emptied at the NC draw and are counted);
--   * a requester chest standing for the spoilage recycler (it asks for spoilage, brief 5) and three requester chests standing for the pack line (they ask
--     for 23 bioflux each, brief 7); both are emptied at a draw and counted;
--   * outside power (one energy interface on an outside substation wired to the declared power connection).
-- Everything the chambers get comes through the six requester chests by robots, and everything they give leaves through the blueprint's own inserters.
-- The scenario is a list of phases: a length, a feed per provider (per minute | 'generous' | 'none'), a draw per sink (per minute | 'all' | 'none'), and what to check.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PER_MINUTE = 3600

local function require_ok(ok, message) if not ok then error('AGRI_BIFLUX6: ' .. message) end end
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
local function ok_entity(e) return e and e.valid end
local function contents_map(inv)
  local out = {}
  for _, c in pairs(inv.get_contents()) do out[c.name] = (out[c.name] or 0) + c.count end
  return out
end
local function count_of(e, name) if not ok_entity(e) then return 0 end return e.get_inventory(defines.inventory.chest).get_item_count(name) end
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
-- world tile centre (x east, y south) to the test surface
local function at(t, wx, wy) return {x = wx - M.worldOrigin.x + t.offset.x, y = wy - M.worldOrigin.y + t.offset.y} end
local function tile_of(t, position) return {x = math.floor(position.x - t.offset.x), y = math.floor(position.y - t.offset.y)} end

local function set_power(t, on)
  t.power.power_production = on and P.externalPowerWatts or 0
  t.power.electric_buffer_size = P.externalPowerWatts
  t.power.energy = on and P.externalPowerWatts or 0
end
local function fixture(t, name, position)
  local e = t.surface.create_entity{name = name, position = position, force = t.force}
  require_ok(e, 'fixture placement ' .. name .. ' at ' .. position.x .. ',' .. position.y); t.fixtures[#t.fixtures + 1] = e; return e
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
    if (spec.name == 'fast-inserter' or spec.name == 'bulk-inserter') and e.direction ~= (spec.direction or 0) then exact = false; record(t, 'direction changed #' .. spec.entity_number, false, {want = spec.direction or 0, got = e.direction}) end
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
  record(t, 'research gives the planned bots: speed bonus 1.75 (x2.75 = 8.25 tiles a second) and payload 3', math.abs(force.worker_robots_speed_modifier - M.sizing.robots.speedBonus) < 1e-9 and force.worker_robots_storage_bonus == M.sizing.robots.storageBonus, {speed = force.worker_robots_speed_modifier, storage = force.worker_robots_storage_bonus})
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local pick, drop = tile_of(t, a.pickup_position), tile_of(t, a.drop_position)
    record(t, r.label .. ' #' .. r.inserter .. ' picks (' .. r.pickupTile.x .. ',' .. r.pickupTile.y .. ') drops (' .. r.dropTile.x .. ',' .. r.dropTile.y .. ')', pick.x == r.pickupTile.x and pick.y == r.pickupTile.y and drop.x == r.dropTile.x and drop.y == r.dropTile.y, {pick = pick, drop = drop})
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  local m = t.entities[M.machines[1].entity]
  local fuel = m.get_fuel_inventory()
  record(t, 'the fuel slot takes nutrients but not yumako-mash, jelly or bioflux', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = 'yumako-mash', count = 1} and not fuel.can_insert{name = 'jelly', count = 1} and not fuel.can_insert{name = 'bioflux', count = 1})
  -- requesters: exact requests as published; all of them and every provider chest in one logistic network with the roboport
  t.rq = {}
  for _, r in ipairs(M.requests) do
    local e = t.entities[r.entity]
    local got = requests_of(e)
    record(t, 'requester ' .. r.chest .. ' requests exactly ' .. r.amount .. ' ' .. r.item .. ' as published', #got == 1 and got[1].name == r.item and got[1].count == r.amount and (got[1].quality == nil or got[1].quality == 'normal'), got)
    record(t, 'requester ' .. r.chest .. ' is in the logistic network', e.logistic_network ~= nil)
    t.rq[#t.rq + 1] = {id = r.chest, item = r.item, amount = r.amount, entity = e, maxCount = 0, maxAge = 0, maxSpoilage = 0, minCount = math.huge}
  end
  t.pb = t.entities[M.pb.entity]
  record(t, 'PB is a passive provider chest in the logistic network', t.pb.name == 'passive-provider-chest' and t.pb.logistic_network ~= nil)
  t.sp = {}
  for _, s in ipairs(M.spoilage) do
    local e = t.entities[s.entity]
    record(t, 'spoilage out ' .. s.chest .. ' is a passive provider chest in the logistic network', e.name == 'passive-provider-chest' and e.logistic_network ~= nil)
    t.sp[#t.sp + 1] = {id = s.chest, entity = e}
  end
  -- the PB cap circuit as published: red wire between PB and its arm, enable condition bioflux < cap
  local arm = t.entities[M.pbArm]
  local ac, pc = arm.get_wire_connector(defines.wire_connector_id.circuit_red, false), t.pb.get_wire_connector(defines.wire_connector_id.circuit_red, false)
  record(t, 'the PB arm is on a red wire to PB', ac ~= nil and pc ~= nil and ac.is_connected_to(pc))
  local cb = arm.get_or_create_control_behavior()
  local okc, cond = pcall(function() return cb.circuit_condition end)
  local oke, enable = pcall(function() return cb.circuit_enable_disable end)
  local okm, mode = pcall(function() return cb.circuit_mode_of_operation end)
  local enabled = (oke and enable == true) or (okm and mode == defines.control_behavior.inserter.circuit_mode_of_operation.enable_disable)
  record(t, 'the PB arm is enabled by bioflux < ' .. M.pbCap, okc and enabled and cond.first_signal and cond.first_signal.name == 'bioflux' and cond.comparator == '<' and cond.constant == M.pbCap, {enable = enable, mode = mode, condition = okc and cond or tostring(cond)})
end

-- The blueprint's module requests: checked, then satisfied by hand-free insertion, as a builder would.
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
  local force = game.create_force('agri-biflux6-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, phaseData = {}, fixtures = {}, routes = {}, machines = {}, results = {}, phase = 1, phaseStart = 0, proxies = {},
    credit = {}, fed = {}, discarded = {}, bots = {}}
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
  require_ok(dx == math.floor(dx) and dy == math.floor(dy), 'the paste offset is not a whole number of tiles')
  local byPlace, ghostOf, unplaced = {}, {}, {}
  for _, g in pairs(ghosts) do byPlace[place_key(g.ghost_name, g.position.x - dx, g.position.y - dy)] = g end
  for _, spec in ipairs(T.entities) do
    local g = byPlace[place_key(spec.name, spec.position.x, spec.position.y)]
    if g then ghostOf[spec.entity_number] = g else unplaced[#unplaced + 1] = spec.entity_number end
  end
  record(t, 'every ghost lies where the blueprint puts it', #unplaced == 0, unplaced)
  require_ok(#unplaced == 0, 'ghosts not where expected ' .. helpers.table_to_json(unplaced))
  for _, m in ipairs(M.machines) do t.machines[#t.machines + 1] = {entity = m.entity, role = m.role, recipe = m.recipe} end
  -- outside power for the blueprint's substation
  t.externalPole = fixture(t, 'substation', {x = M.power.externalPole.x + dx, y = M.power.externalPole.y + dy})
  t.power = fixture(t, 'electric-energy-interface', {x = M.power.externalPole.x + dx - 3, y = M.power.externalPole.y + dy})
  set_power(t, true)
  -- the existing roboport at world (173, 68) with its own power, and the robots in it
  local rp = M.standIns.roboport
  t.roboport = fixture(t, 'roboport', at(t, rp.x, rp.y))
  local rsub = fixture(t, 'substation', at(t, rp.x + 3, rp.y))
  local reei = fixture(t, 'electric-energy-interface', at(t, rp.x + 6, rp.y))
  reei.electric_buffer_size = 400000000; reei.power_production = P.roboportPowerWatts / 60; reei.power_usage = 0; reei.energy = 400000000
  -- providers of the upstream blueprints, sinks of the downstream ones
  local S = M.standIns
  t.providers = {}
  for key, spec in pairs(S.providers) do t.providers[key] = fixture(t, 'passive-provider-chest', at(t, spec.x, spec.y)); t.credit[key] = 0; t.fed[key] = 0; t.discarded[key] = 0 end
  t.ncSinks = {}
  for _, s in ipairs(S.ncSinks) do local c = fixture(t, 'steel-chest', at(t, s.x, s.y)); c.get_inventory(defines.inventory.chest).set_bar(2); t.ncSinks[#t.ncSinks + 1] = {entity = c, credit = 0} end
  t.sr = fixture(t, 'requester-chest', at(t, S.recycler.x, S.recycler.y))
  t.srPoint = t.sr.get_logistic_point(defines.logistic_member_index.logistic_container)
  local sec = #t.srPoint.sections > 0 and t.srPoint.sections[1] or t.srPoint.add_section()
  sec.set_slot(1, {value = {name = 'spoilage', quality = 'normal', comparator = '='}, min = S.recycler.request})
  t.pSinks = {}
  for _, s in ipairs(S.packChests) do
    local c = fixture(t, 'requester-chest', at(t, s.x, s.y))
    local point2 = c.get_logistic_point(defines.logistic_member_index.logistic_container)
    local sec2 = #point2.sections > 0 and point2.sections[1] or point2.add_section()
    sec2.set_slot(1, {value = {name = 'bioflux', quality = 'normal', comparator = '='}, min = S.packRequest})
    t.pSinks[#t.pSinks + 1] = {entity = c, credit = 0}
  end
  t.srCredit = 0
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
  -- all chests of the test (blueprint and stand-ins) and the roboport form one logistic network
  local net = t.roboport.logistic_network
  local all = true
  for _, c in ipairs(t.rq) do if c.entity.logistic_network ~= net then all = false end end
  for _, c in pairs(t.providers) do if c.logistic_network ~= net then all = false end end
  for _, c in ipairs(t.pSinks) do if c.entity.logistic_network ~= net then all = false end end
  if t.sr.logistic_network ~= net or t.pb.logistic_network ~= net then all = false end
  record(t, 'every chest of the test (six requesters, PB, six spoilage out, three providers, recycler, three pack chests) is in the roboport\'s logistic network', all and net ~= nil)
  local inv = t.roboport.get_inventory(defines.inventory.roboport_robot)
  require_ok(inv.insert{name = 'logistic-robot', count = SC.bots} == SC.bots, 'robots into the roboport')
  -- the black-start reserve already built (PB at its cap), for the scenarios that are not about building it
  if SC.prefillPB then t.pb.get_inventory(defines.inventory.chest).insert{name = 'bioflux', count = SC.prefillPB} end
  -- the hand-fed start of a scenario (nutrients straight into every chamber's fuel slot)
  if SC.handFuel then for _, m in ipairs(t.machines) do t.entities[m.entity].get_fuel_inventory().insert{name = 'nutrients', count = SC.handFuel} end end
end)

-- Providers: fresh items at the phase's figure, stopping at the cap (one minute of the figure); 'generous' keeps a large stock; 'none' adds nothing.
local function feed(t, key, mode, ph)
  if mode == 'none' then return end
  local chest = t.providers[key]
  if not ok_entity(chest) then return end
  local inv = chest.get_inventory(defines.inventory.chest)
  local item = M.standIns.providers[key].item
  if mode == 'generous' then
    local have = inv.get_item_count(item)
    if have < 600 then local n = inv.insert{name = item, count = 600 - have}; t.fed[key] = t.fed[key] + n; ph.fed[key] = (ph.fed[key] or 0) + n end
    return
  end
  t.credit[key] = math.min(8, t.credit[key] + mode / PER_MINUTE)
  -- one minute of the figure, but at most one stack: a provider holding several stacks of mash or jelly keeps its first stack as dead stock that spoils (an
  -- upstream matter, briefs 2 and 3), which would put spoilage into the numbers of this blueprint
  local cap = math.min(M.sizing.stack[item], math.max(30, math.ceil(mode)))
  while t.credit[key] >= 1 do
    t.credit[key] = t.credit[key] - 1
    if inv.get_item_count(item) < cap then inv.insert{name = item, count = 1}; t.fed[key] = t.fed[key] + 1; ph.fed[key] = (ph.fed[key] or 0) + 1
    else ph.discarded[key] = (ph.discarded[key] or 0) + 1 end
  end
end

local function drain_chest(entity, item, want)
  if not ok_entity(entity) then return 0 end
  local have = entity.get_inventory(defines.inventory.chest).get_item_count(item)
  local n = want and math.min(have, want) or have
  if n > 0 then return entity.remove_item{name = item, count = n} end
  return 0
end

local function draw(t, tick, spec, ph)
  if tick % 4 ~= 0 then return end
  local d = spec.draw
  -- NC: the two steel chests the BF1 inserters drop into
  if d.nc ~= 'none' then
    local want
    if d.nc ~= 'all' then t.ncCredit = math.min(8, (t.ncCredit or 0) + d.nc * 4 / PER_MINUTE); want = math.floor(t.ncCredit) end
    local got = 0
    for _, s in ipairs(t.ncSinks) do
      local c = s.entity
      if ok_entity(c) then
        for name, count in pairs(contents_map(c.get_inventory(defines.inventory.chest))) do
          if name ~= 'bioflux' then ph.foreign[#ph.foreign + 1] = {sink = 'NC', item = name, count = count}; c.remove_item{name = name, count = count}
          else local n = want and math.min(count, want - got) or count; if n > 0 then got = got + c.remove_item{name = name, count = n} end end
        end
      end
    end
    if want then t.ncCredit = t.ncCredit - got end
    ph.drawn.nc = ph.drawn.nc + got; ph.drawnSecond.nc = ph.drawnSecond.nc + got
  end
  -- the pack line's three requesters (brief 7): bioflux out at the per-minute figure shared three ways
  if d.p ~= 'none' then
    local got = 0
    for _, s in ipairs(t.pSinks) do
      local want
      if d.p ~= 'all' then s.credit = math.min(8, s.credit + (d.p / #t.pSinks) * 4 / PER_MINUTE); want = math.floor(s.credit) end
      local n = drain_chest(s.entity, 'bioflux', want)
      if want then s.credit = s.credit - n end
      got = got + n
      if ok_entity(s.entity) then for name, count in pairs(contents_map(s.entity.get_inventory(defines.inventory.chest))) do if name ~= 'bioflux' then ph.foreign[#ph.foreign + 1] = {sink = 'P', item = name, count = count}; s.entity.remove_item{name = name, count = count} end end end
    end
    ph.drawn.p = ph.drawn.p + got; ph.drawnSecond.p = ph.drawnSecond.p + got
  end
  -- the spoilage recycler (brief 5): takes every spoilage item it is given
  if d.sr ~= 'none' then
    local got = drain_chest(t.sr, 'spoilage', nil)
    ph.drawn.sr = ph.drawn.sr + got
    for name, count in pairs(contents_map(t.sr.get_inventory(defines.inventory.chest))) do if name ~= 'spoilage' then ph.foreign[#ph.foreign + 1] = {sink = 'SR', item = name, count = count}; t.sr.remove_item{name = name, count = count} end end
  end
end

local function snapshot_machines(t)
  local s = {}
  for _, m in ipairs(t.machines) do local e = live(t, m.entity); s[m.entity] = e and e.products_finished or 0 end
  return s
end
local function stats(t, name) return t.force.get_item_production_statistics(t.surface).get_output_count(name) end
-- Oldest stack of an item in an inventory, in seconds (spoil percent times the item's life), and the spoilage stored there.
local function ages(inv, item)
  local worst = 0
  for i = 1, #inv do
    local s = inv[i]
    if s.valid_for_read and s.name == item then worst = math.max(worst, s.spoil_percent * T.lifeSeconds[item]) end
  end
  return worst
end
local function level_snapshot(t)
  local pbN = count_of(t.pb, 'bioflux')
  local pc = 0
  for _, s in ipairs(t.pSinks) do pc = pc + count_of(s.entity, 'bioflux') end
  return {pb = pbN, packChests = pc}
end
local function robots_of(t) return t.surface.find_entities_filtered{name = 'logistic-robot'} end

local function holdings(t)
  local h = {machine = {}, requesters = {}, spoilageOut = {}, pb = count_of(t.pb, 'bioflux')}
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    if e then h.machine[m.entity] = {role = m.role, output = contents_map(e.get_output_inventory()), fuel = contents_map(e.get_fuel_inventory()), input = contents_map(e.get_inventory(defines.inventory.crafter_input)), trash = contents_map(e.get_inventory(defines.inventory.crafter_trash)), status = status_name(e), burning = e.burner and e.burner.remaining_burning_fuel or 0} end
  end
  for _, c in ipairs(t.rq) do h.requesters[c.id] = contents_map(c.entity.get_inventory(defines.inventory.chest)) end
  for _, s in ipairs(t.sp) do h.spoilageOut[s.id] = contents_map(s.entity.get_inventory(defines.inventory.chest)) end
  return h
end

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, fed = {}, discarded = {}, drawn = {nc = 0, p = 0, sr = 0}, drawnSecond = {nc = 0, p = 0}, foreign = {}, status = {}, minutes = {}, seconds = {}, craftsAtStart = snapshot_machines(t), consumedAtStart = {},
    maxAge = {['yumako-mash'] = 0, jelly = 0, nutrients = 0}, chamberAge = {['yumako-mash'] = 0, jelly = 0}, maxSpoilageInRequesters = 0, rqMax = {}, rqMin = {}, pbMax = 0, pbMin = math.huge, samples = 0, busySum = 0, cargoSum = 0, busyMax = 0, minEnergy = math.huge, zeroEnergy = 0,
    levels0 = level_snapshot(t)}
  for _, item in ipairs({'yumako-mash', 'jelly', 'nutrients'}) do ph.consumedAtStart[item] = stats(t, item) end
  if spec.flush then for _, key in ipairs(spec.flush) do local c = t.providers[key]; if ok_entity(c) then c.get_inventory(defines.inventory.chest).clear() end; t.credit[key] = 0 end end
  t.phaseData[index] = ph
  return ph
end

local function sample(t, ph, rel, spec)
  ph.samples = ph.samples + 1
  if SC.debugSlots and rel % 600 == 0 then
    ph.debug = ph.debug or {}
    local row = {second = rel / 60}
    for _, c in ipairs(t.rq) do
      if c.id == 'RQ-M1' or c.id == 'RQ-J1' or c.id == 'RQ-M2' then
        local inv, slots = c.entity.get_inventory(defines.inventory.chest), {}
        for i = 1, #inv do local s = inv[i]; if s.valid_for_read then slots[#slots + 1] = string.format('%d:%s x%d %.0f%%', i, s.name:sub(1, 1), s.count, s.spoil_percent * 100) end end
        row[c.id] = slots
      end
    end
    ph.debug[#ph.debug + 1] = row
  end
  for _, c in ipairs(t.rq) do
    local inv = c.entity.get_inventory(defines.inventory.chest)
    local n = inv.get_item_count(c.item)
    if rel >= (spec.measureFrom or 0) then
      ph.rqMax[c.id] = math.max(ph.rqMax[c.id] or 0, n); ph.rqMin[c.id] = math.min(ph.rqMin[c.id] or math.huge, n)
      if ph.maxAge[c.item] ~= nil then ph.maxAge[c.item] = math.max(ph.maxAge[c.item], ages(inv, c.item)) end
      if c.item ~= 'nutrients' then ph.maxSpoilageInRequesters = math.max(ph.maxSpoilageInRequesters, inv.get_item_count('spoilage')) end
    end
    c.maxCount = math.max(c.maxCount, n)
  end
  local pbN = count_of(t.pb, 'bioflux')
  ph.pbMax = math.max(ph.pbMax, pbN); ph.pbMin = math.min(ph.pbMin, pbN)
  t.pbMaxAll = math.max(t.pbMaxAll or 0, pbN)
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    local name = e and status_name(e) or 'not_built'
    local s = ph.status[m.entity] or {}; s[name] = (s[name] or 0) + 1; ph.status[m.entity] = s
    if e and rel >= (spec.measureFrom or 0) then
      local inv = e.get_inventory(defines.inventory.crafter_input)
      for _, item in ipairs({'yumako-mash', 'jelly'}) do ph.chamberAge[item] = math.max(ph.chamberAge[item], ages(inv, item)) end
    end
  end
  local list = robots_of(t)
  local cargo = 0
  for _, r in pairs(list) do
    local inv = r.get_inventory(defines.inventory.robot_cargo)
    if inv and inv.get_item_count() > 0 then cargo = cargo + 1 end
    ph.minEnergy = math.min(ph.minEnergy, r.energy)
    if r.energy <= 1 then ph.zeroEnergy = ph.zeroEnergy + 1 end
  end
  ph.busySum = ph.busySum + #list; ph.cargoSum = ph.cargoSum + cargo; ph.busyMax = math.max(ph.busyMax, #list)
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local lv = level_snapshot(t)
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, draw = spec.draw, fedPerMinute = {}, discardedPerMinute = {}, consumedPerMinute = {}, drawnPerMinute = {}, perMinute = ph.minutes, machines = {}, foreign = ph.foreign,
    maxAgeSeconds = ph.maxAge, chamberAgeSeconds = ph.chamberAge, maxSpoilageInRequesters = ph.maxSpoilageInRequesters, requesterMax = ph.rqMax, requesterMin = ph.rqMin, pbMax = ph.pbMax, pbMin = ph.pbMin == math.huge and 0 or ph.pbMin, holdingsAtEnd = holdings(t), debug = ph.debug,
    robots = {meanAirborne = ph.busySum / math.max(1, ph.samples), meanCarrying = ph.cargoSum / math.max(1, ph.samples), maxAirborne = ph.busyMax, bots = SC.bots, minEnergyJ = ph.minEnergy == math.huge and -1 or ph.minEnergy, zeroEnergySamples = ph.zeroEnergy},
    spoilageTakenByRecycler = ph.drawn.sr}
  for key in pairs(t.providers) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row.fed[key] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row.fed[key] or 0) end end
    out.fedPerMinute[key] = {phase = total / minutes, measured = w / window}
    out.discardedPerMinute[key] = (ph.discarded[key] or 0) / minutes
  end
  for _, item in ipairs({'yumako-mash', 'jelly', 'nutrients'}) do out.consumedPerMinute[item] = (stats(t, item) - ph.consumedAtStart[item]) / minutes end
  -- drawn per minute: nc = what the NC chests gave; p = what the three pack chests gave; received = what PB's inserter put in (drawn + growth of PB and the pack chests)
  for _, k in ipairs({'nc', 'p'}) do
    local total, w = 0, 0
    for i, row in ipairs(ph.minutes) do total = total + (row[k] or 0); if (i - 1) * PER_MINUTE >= from then w = w + (row[k] or 0) end end
    out.drawnPerMinute[k] = {phase = total / minutes, measured = w / window, total = total}
  end
  local growth = (lv.pb - ph.levels0.pb) + (lv.packChests - ph.levels0.packChests)
  out.drawnPerMinute.pReceived = {phase = (ph.drawn.p + growth) / minutes, growth = growth}
  local wp = 0
  if ph.levelsFrom then wp = (ph.drawn.p - ph.drawnPAtFrom) + ((lv.pb + lv.packChests) - (ph.levelsFrom.pb + ph.levelsFrom.packChests)) end
  out.drawnPerMinute.pReceived.measured = ph.levelsFrom and wp / window or out.drawnPerMinute.pReceived.phase
  out.totalDrawnPerMinute = {phase = out.drawnPerMinute.nc.phase + out.drawnPerMinute.pReceived.phase, measured = out.drawnPerMinute.nc.measured + out.drawnPerMinute.pReceived.measured}
  for _, m in ipairs(t.machines) do
    local e = live(t, m.entity)
    local finished = e and e.products_finished or 0
    local made = finished - ph.craftsAtStart[m.entity]
    local tail = finished - (ph.craftsTail and ph.craftsTail[m.entity] or ph.craftsAtStart[m.entity])
    out.machines[#out.machines + 1] = {entity = m.entity, role = m.role, recipe = m.recipe, products = made, productsPerMinute = made / minutes, productsInLastMinutes = tail, statusSamples = ph.status[m.entity] or {}, statusAtEnd = e and status_name(e) or 'not built'}
  end
  local ex = spec.expect or {}
  local nc, pr = out.drawnPerMinute.nc.measured, out.drawnPerMinute.pReceived.measured
  if ex.minNC then record(t, spec.name .. ': NC gets at least ' .. ex.minNC .. ' bioflux per minute', nc >= ex.minNC - 1e-9, {measured = nc}) end
  if ex.minPB then record(t, spec.name .. ': PB receives at least ' .. ex.minPB .. ' bioflux per minute', pr >= ex.minPB - 1e-9, {measured = pr}) end
  if ex.maxPB then record(t, spec.name .. ': PB receives at most ' .. ex.maxPB .. ' bioflux per minute', pr <= ex.maxPB + 1e-9, {measured = pr}) end
  if ex.minTotal then record(t, spec.name .. ': all bioflux made at least ' .. ex.minTotal.min .. ' per minute and at most ' .. ex.minTotal.max, out.totalDrawnPerMinute.measured >= ex.minTotal.min - 1e-9 and out.totalDrawnPerMinute.measured <= ex.minTotal.max + 1e-9, {measured = out.totalDrawnPerMinute.measured}) end
  if ex.minTotalCount then record(t, spec.name .. ': at least ' .. ex.minTotalCount .. ' bioflux made in all', out.totalDrawnPerMinute.phase * minutes >= ex.minTotalCount - 1e-9, {made = out.totalDrawnPerMinute.phase * minutes}) end
  for item, ceiling in pairs(ex.maxAgeSeconds or {}) do record(t, spec.name .. ': the oldest ' .. item .. ' stack in its requester at most ' .. ceiling .. ' s', ph.maxAge[item] <= ceiling, {oldest = ph.maxAge[item]}) end
  if ex.maxSpoilageInRequesters then record(t, spec.name .. ': at most ' .. ex.maxSpoilageInRequesters .. ' spoilage in the mash and jelly requesters at any sample (one stack)', ph.maxSpoilageInRequesters <= ex.maxSpoilageInRequesters, {worst = ph.maxSpoilageInRequesters}) end
  if ex.spoilageAtEndInRequesters then
    local n = 0
    for _, id in ipairs({'RQ-M1', 'RQ-J1', 'RQ-M2', 'RQ-J2'}) do n = n + (out.holdingsAtEnd.requesters[id].spoilage or 0) end
    record(t, spec.name .. ': at the end no more than ' .. ex.spoilageAtEndInRequesters .. ' spoilage stands in the four mash and jelly requesters (the filter inserters moved it)', n <= ex.spoilageAtEndInRequesters, {spoilage = n})
  end
  if ex.recyclerTakes then record(t, spec.name .. ': the recycler stand-in (a requester asking for spoilage) was given spoilage out of the spoilage out provider chests', ph.drawn.sr > 0, {taken = ph.drawn.sr}) end
  if ex.fillsRequesters then
    local low = {}
    for _, c in ipairs(t.rq) do if (ph.rqMax[c.id] or 0) < ex.fillsRequesters * c.amount then low[#low + 1] = {chest = c.id, max = ph.rqMax[c.id], request = c.amount} end end
    record(t, spec.name .. ': every requester reached ' .. (ex.fillsRequesters * 100) .. '% of its request (the two-minute stock really stood there)', #low == 0, low)
  end
  if ex.noForeign ~= false then record(t, spec.name .. ': no sink ever held anything but its own item', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign}) end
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
  if ex.pbAtCap then record(t, spec.name .. ': PB stands at its cap (' .. M.pbCap .. ') at the end and never above ' .. (M.pbCap + 2), out.holdingsAtEnd.pb >= M.pbCap - 3 and ph.pbMax <= M.pbCap + 2, {atEnd = out.holdingsAtEnd.pb, max = ph.pbMax}) end
  if ex.recoverTo then
    local ids = ex.recoverTo
    local span = ids.windowSeconds or 60
    local seconds = ph.seconds
    local reached
    for s = span, #seconds do
      local sum = 0
      for k = s - span + 1, s do sum = sum + seconds[k] end
      if sum >= ids.target * (span / 60) * ids.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = ids.target, share = ids.share, secondsToReach = reached, windowSeconds = span}
    record(t, spec.name .. ': bioflux back to ' .. (ids.share * 100) .. '% of ' .. ids.target .. ' within ' .. ids.withinSeconds .. ' s', reached ~= nil and reached <= ids.withinSeconds, {seconds = reached})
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
  record(t, spec.name .. ': no robot ever at zero energy', ph.zeroEnergy == 0, {samples = ph.zeroEnergy, minEnergyJ = out.robots.minEnergyJ})
  -- every requester stayed at or below 2.2 x its request in this phase (the brief's over-delivery bound)
  local over = {}
  for _, c in ipairs(t.rq) do if (ph.rqMax[c.id] or 0) > 2.2 * c.amount then over[#over + 1] = {chest = c.id, max = ph.rqMax[c.id], request = c.amount} end end
  record(t, spec.name .. ': no requester ever above 2.2 x its request', #over == 0, over)
  record(t, spec.name .. ': PB never above its cap plus two (' .. (M.pbCap + 2) .. ')', ph.pbMax <= M.pbCap + 2, {max = ph.pbMax})
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description, bots = SC.bots}, protocol = P, phases = t.results, routeEvidence = t.routes,
    surface = {name = t.surface.name, pressure = t.surface.get_property('pressure'), gravity = t.surface.get_property('gravity')},
    force = {speedModifier = t.force.worker_robots_speed_modifier, storageBonus = t.force.worker_robots_storage_bonus}, standIns = M.standIns,
    blueprintEntityCount = #T.entities, fixtureEntityCount = #t.fixtures, footprint = M.footprint, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-biflux6/native-report.json', helpers.table_to_json(report), false)
  log('AGRI_BIFLUX6_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  for _, e in pairs(t.surface.find_entities()) do if e.valid and e.type ~= 'character' then e.destroy() end end
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI_BIFLUX6_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  for key in pairs(t.providers) do feed(t, key, spec.feed[key] or 'none', ph) end
  draw(t, tick, spec, ph)
  if rel == math.max(1, spec.measureFrom or 0) then ph.levelsFrom = level_snapshot(t); ph.drawnPAtFrom = ph.drawn.p end
  if rel % 60 == 0 then
    -- bioflux made this second = drawn at NC and the pack line + growth of PB and the pack chests (what PB's inserter and BF1's inserters moved)
    local lvl = level_snapshot(t)
    local cum = ph.drawn.nc + ph.drawn.p + (lvl.pb + lvl.packChests) - (ph.levels0.pb + ph.levels0.packChests)
    ph.seconds[#ph.seconds + 1] = cum - (ph.lastMade or 0)
    ph.lastMade = cum
    ph.drawnSecond = {nc = 0, p = 0}
    sample(t, ph, rel, spec)
    if rel % PER_MINUTE == 0 then
      local row = {fed = {}, nc = ph.drawn.nc - (ph.lastNc or 0), p = ph.drawn.p - (ph.lastP or 0)}
      for key, v in pairs(ph.fed) do row.fed[key] = v - ((ph.lastFed or {})[key] or 0) end
      ph.minutes[#ph.minutes + 1] = row
      ph.lastNc, ph.lastP, ph.lastFed = ph.drawn.nc, ph.drawn.p, {}
      for key, v in pairs(ph.fed) do ph.lastFed[key] = v end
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
