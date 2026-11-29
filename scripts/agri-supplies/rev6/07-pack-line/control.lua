-- Native harness of the revision-6 agricultural pack line blueprint. One scenario per game run.
-- Import the exact blueprint on a Gleba surface and never repair it. The fixtures stand where the neighbours stand in the plan:
--   the roboport (173,68) with 100 logistic robots (storage bonus 2 = payload 3, speed 8.25 tiles/s) powered by its own outside source,
--   the provider chest PB (180.5,61.5) of the biflux blueprint (the harness puts bioflux into it at the phase rate),
--   the lab side: one requester chest asking for packs (the harness removes packs from it at the phase rate: the labs),
--   the three pack chambers and six egg chambers of the egg cell (pack chambers: recipe, four productivity module 2, nutrients as fuel and pentapod
--   eggs put straight into the chamber at the lineage rate; the egg chambers are idle obstacles), and an outside substation + energy interface for the
--   blueprint's own substation.
-- The robots are the game's own: every hand-off in the test is a real robot trip. No egg is ever put on this blueprint, in a chest or in a robot;
-- every second the harness scans every chest, every inserter hand and every robot's cargo for anything but the line's own items.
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

local function set_power(t, on)
  for _, pw in ipairs(t.powers) do
    pw.power_production = on and P.externalPowerWatts or 0
    pw.electric_buffer_size = P.externalPowerWatts
    pw.energy = on and P.externalPowerWatts or 0
  end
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
local function inv_of(e) return e.get_inventory(defines.inventory.chest) end
local function count_in(e, item) return inv_of(e).get_item_count(item) end

-- Every provider chest of the blueprint, in station order.
local function pk(t, i) return live(t, t.stations[i].pk) end
local function rq(t, i) return live(t, t.stations[i].rq) end
local function pk_total(t) local n = 0; for i = 1, #t.stations do n = n + count_in(pk(t, i), PACK) end return n end
local function set_chests(t, n)
  for i = 1, #t.stations do
    local inv = inv_of(pk(t, i))
    local have = inv.get_item_count(PACK)
    if n > have then
      local need = n - have
      while need > 0 do local put = inv.insert{name = PACK, count = math.min(need, 200)}; if put == 0 then break end; need = need - put; t.preloaded = t.preloaded + put end
    elseif n < have then t.removedByHand = t.removedByHand + inv.remove{name = PACK, count = have - n} end
  end
  t.lastPk = pk_total(t)
end

local function request_of(chest)
  local out = {}
  local sections = chest.get_logistic_sections()
  if not sections then return out end
  for _, s in pairs(sections.sections) do for _, f in pairs(s.filters) do if f.value then out[#out + 1] = {name = f.value.name, quality = f.value.quality, min = f.min, max = f.max, section = s.index, active = s.active} end end end
  return out
end

local function alarm_reading(t, i)
  local lamp = live(t, t.stations[i].lamp)
  local net = lamp.get_circuit_network(defines.wire_connector_id.circuit_red)
  return {status = status_name(lamp), signal = net and net.get_signal{type = 'item', name = PACK} or nil, lit = lamp.status == defines.entity_status.working}
end

local function robot_list(t) return t.surface.find_entities_filtered{type = 'logistic-robot', force = t.force} end
local function robot_cargo(t)
  local out = {}
  for _, r in pairs(robot_list(t)) do local inv = r.get_inventory(defines.inventory.robot_cargo); if inv then add_into(out, contents_map(inv)) end end
  return out
end

local function after_build(t)
  local surface, force, dx, dy = t.surface, t.force, t.offset.x, t.offset.y
  local exact, count = true, 0
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x + dx, spec.position.y + dy})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e; count = count + 1
    if spec.name == 'fast-inserter' then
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
  local found = #surface.find_entities_filtered{force = force, type = {'inserter', 'logistic-container', 'lamp', 'electric-pole', 'display-panel'}} - (t.fixtureCount or 0)
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found, blueprint = #T.entities})
  for _, s in ipairs(M.standIns) do
    local e = t.chambers[s.id]
    record(t, 'stand-in pack chamber ' .. s.id .. ' as the egg cell makes it: recipe, four productivity module 2, speed 1.2, productivity 1.74x', e.get_recipe() and e.get_recipe().name == PACK and math.abs(e.crafting_speed - T.chamber.speed) < 1e-9 and math.abs(e.productivity_bonus - T.chamber.productivity) < 1e-9, {speed = e.crafting_speed, bonus = e.productivity_bonus})
  end
  record(t, 'recipe enabled by the researched closure alone ' .. PACK, force.recipes[PACK].enabled)
  record(t, 'inserter capacity bonus is zero for this force', force.inserter_stack_size_bonus == 0)
  for _, r in ipairs(M.routes) do
    local a = t.entities[r.inserter]
    local function side(spec, position)
      if spec.standIn then return contains(t.chambers[spec.standIn], position) end
      if spec.chest then return contains(t.entities[spec.chest], position) end
      return false
    end
    record(t, r.label .. ' #' .. r.inserter, side(r.pickup, a.pickup_position) and side(r.drop, a.drop_position))
    t.routes[#t.routes + 1] = {label = r.label, inserter = r.inserter, pickup = a.pickup_position, drop = a.drop_position}
  end
  local pole = t.entities[M.power.entry]
  record(t, 'entry substation joined to the outside substation', t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true).is_connected_to(pole.get_wire_connector(defines.wire_connector_id.pole_copper, true)))
  for i, s in ipairs(M.standIns) do
    local chest, lamp, req = t.entities[s.pk], t.entities[s.lamp], t.entities[s.rq]
    local cond = lamp.get_control_behavior() and lamp.get_control_behavior().circuit_condition
    record(t, s.id .. ': alarm lamp as published: wired to its provider chest, lit by the pack count above ' .. M.alarm.above, cond and cond.first_signal and cond.first_signal.name == PACK and cond.comparator == '>' and cond.constant == M.alarm.above and lamp.get_wire_connector(defines.wire_connector_id.circuit_red, true).is_connected_to(chest.get_wire_connector(defines.wire_connector_id.circuit_red, true)), {condition = cond})
    record(t, s.id .. ': the provider chest holds 48 slots of 200 packs and is a passive provider chest', #inv_of(chest) == 48 and chest.prototype.logistic_mode == 'passive-provider' and prototypes.item[PACK].stack_size == 200)
    local rf = request_of(req)
    record(t, s.id .. ': the requester chest asks for exactly bioflux x ' .. T.request, req.prototype.logistic_mode == 'requester' and #rf == 1 and rf[1].name == FLUX and rf[1].min == T.request and (rf[1].quality == 'normal' or rf[1].quality == nil), {request = rf})
    t.stations[i].request = rf
  end
  local fuel = t.chambers[M.standIns[1].id].get_fuel_inventory()
  record(t, 'the chamber fuel slot takes nutrients but neither bioflux nor eggs', fuel.can_insert{name = 'nutrients', count = 1} and not fuel.can_insert{name = FLUX, count = 1} and not fuel.can_insert{name = EGG, count = 1})
  record(t, 'the roboport network holds the three requesters and the three provider chests and PB (all chests inside its logistic area)', t.network ~= nil and #t.network.requesters >= 4 and #t.network.providers >= 4, {requesters = #t.network.requesters, providers = #t.network.providers})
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
  force.worker_robots_speed_modifier = P.robotSpeedModifier
  force.worker_robots_storage_bonus = P.robotStorageBonus
  local t = {surface = surface, force = force, begin = game.tick, checks = {}, failures = {}, entities = {}, phaseData = {}, fixtures = {}, routes = {}, chambers = {}, chamberList = {}, results = {}, phase = 1, phaseStart = 0, powers = {},
    fedTotal = 0, preloaded = 0, removedByHand = 0, eggsPutIn = 0, foreignTotal = 0, foreignFirst = {}, labTotal = 0, labCarry = 0, feedCredit = 0, stations = {}, lastPk = 0}
  for i, s in ipairs(M.standIns) do t.stations[i] = {id = s.id, rq = s.rq, pk = s.pk, feed = s.feed, out = s.out, lamp = s.lamp, rqMax = 0, rqMin = 1e9} end
  record(t, 'surface is the Gleba planet with its own surface properties', surface.get_property('pressure') == 2000, {pressure = surface.get_property('pressure')})
  record(t, 'robots: worker robot storage bonus ' .. P.robotStorageBonus .. ' (payload ' .. (1 + P.robotStorageBonus) .. ') and speed ' .. (0.05 * (1 + P.robotSpeedModifier) * 60) .. ' tiles per second', force.worker_robots_storage_bonus == P.robotStorageBonus and math.abs(0.05 * (1 + force.worker_robots_speed_modifier) * 60 - T.robotTilesPerSecond) < 1e-6, {speed = 0.05 * (1 + force.worker_robots_speed_modifier) * 60, bonus = force.worker_robots_storage_bonus})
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
  -- world tile (x, y) -> blueprint-relative position of the fixture
  local function rel(x, y) return {x - T.origin.x + dx, y - T.origin.y + dy} end
  t.externalPole = fixture(t, 'substation', {M.power.externalPole.x + dx, M.power.externalPole.y + dy})
  t.powers[#t.powers + 1] = fixture(t, 'electric-energy-interface', {M.power.externalPole.x + dx + 2, M.power.externalPole.y + dy})
  -- the roboport (173,68) with its own power and its robots
  local rp = T.fixtures.roboport
  t.roboport = fixture(t, 'roboport', rel(rp.x, rp.y))
  local rpPole = fixture(t, 'substation', rel(rp.x + 4, rp.y + 4))
  t.powers[#t.powers + 1] = fixture(t, 'electric-energy-interface', rel(rp.x + 7, rp.y + 4))
  set_power(t, true)
  local robots = t.roboport.get_inventory(defines.inventory.roboport_robot)
  local placed = robots.insert{name = 'logistic-robot', count = P.robots}
  record(t, 'the roboport holds the robots the test plans (' .. P.robots .. ')', placed == P.robots, {inserted = placed, slots = #robots})
  t.robotsPlanned = placed
  -- PB, the bioflux provider chest of the biflux blueprint; the lab-side requester chest
  local pb = T.fixtures.pb
  t.pb = fixture(t, 'passive-provider-chest', rel(pb.x, pb.y))
  local sk = T.fixtures.sink
  t.sink = fixture(t, 'requester-chest', rel(sk.x, sk.y))
  local sec = t.sink.get_logistic_sections().add_section()
  sec.set_slot(1, {value = {name = PACK, quality = 'normal', comparator = '='}, min = T.sinkRequest})
  t.sinkSection = sec
  sec.active = false
  -- pack chambers (stand-ins) and egg chambers (obstacles)
  for _, s in ipairs(M.standIns) do
    local e = fixture(t, 'biochamber', {s.center.x + dx, s.center.y + dy})
    e.set_recipe(PACK)
    e.get_module_inventory().insert{name = T.chamber.module, count = T.chamber.modules}
    t.chambers[s.id] = e; t.chamberList[#t.chamberList + 1] = {id = s.id, entity = e, feed = s.feed, out = s.out}
  end
  for _, o in ipairs(T.obstacles) do fixture(t, 'biochamber', {o.x + dx, o.y + dy}) end
  t.fixtureCount = 4
  storage.run = t
  for _, spec in ipairs(T.entities) do
    local _, entity = ghostOf[spec.entity_number].revive{raise_revive = true}
    require_ok(entity, 'blueprint revival')
    register(t, spec.entity_number, entity)
  end
  t.network = nil
  local net = t.roboport.logistic_network
  require_ok(net, 'the roboport has a logistic network')
  t.network = {requesters = net.requesters, providers = net.providers, handle = net}
  after_build(t)
end)

-- PB: the biflux blueprint's output. 'generous' keeps 400 in it, a number is bioflux per minute, 'none' nothing.
local function feed(t, mode, ph)
  if mode == 'none' then return end
  local added = 0
  if mode == 'generous' then
    local have = count_in(t.pb, FLUX)
    if have < 400 then added = inv_of(t.pb).insert{name = FLUX, count = 400 - have} end
  else
    t.feedCredit = math.min(8, t.feedCredit + mode / PER_MINUTE)
    local n = math.floor(t.feedCredit)
    if n > 0 then added = inv_of(t.pb).insert{name = FLUX, count = n}; t.feedCredit = t.feedCredit - added end
  end
  ph.fed = ph.fed + added
  t.fedTotal = t.fedTotal + added
end

-- The labs: packs removed from the lab-side requester chest at the phase rate ('none', 'all' or a per-minute figure); 'on'/'off' sets whether it asks for packs.
local function labs(t, mode, tick, ph)
  local want_on = mode ~= 'off'
  if t.sinkSection.active ~= want_on then t.sinkSection.active = want_on end
  if mode == 'off' or mode == 'hold' or tick % 4 ~= 0 then return end
  local inv = inv_of(t.sink)
  local have = inv.get_item_count(PACK)
  local n
  if mode == 'all' then n = have else t.labCarry = math.min(8, t.labCarry + mode * 4 / PER_MINUTE); n = math.min(have, math.floor(t.labCarry)) end
  if n > 0 then
    local removed = inv.remove{name = PACK, count = n}
    t.labTotal = t.labTotal + removed; ph.labRemoved = ph.labRemoved + removed
    if mode ~= 'all' then t.labCarry = t.labCarry - removed end
  end
end

-- Stand-in chambers: nutrients as fuel always. Eggs reach a chamber the way its lineage supplies them (11.5 a minute, or 'plenty'), and only while it can craft.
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

-- What stands where right now.
local function holdings(t)
  local h = {chambers = {}, hands = {}, rq = {}, pk = {}}
  for _, c in ipairs(t.chamberList) do
    h.chambers[c.id] = {input = contents_map(c.entity.get_inventory(defines.inventory.crafter_input)), output = contents_map(c.entity.get_output_inventory()), status = status_name(c.entity)}
  end
  for _, r in ipairs(M.routes) do
    local a = live(t, r.inserter)
    if a and a.held_stack and a.held_stack.valid_for_read then h.hands[#h.hands + 1] = {inserter = r.inserter, item = a.held_stack.name, count = a.held_stack.count} end
  end
  for i = 1, #t.stations do h.rq[t.stations[i].id] = contents_map(inv_of(rq(t, i))); h.pk[t.stations[i].id] = contents_map(inv_of(pk(t, i))) end
  h.pb = contents_map(inv_of(t.pb)); h.sink = contents_map(inv_of(t.sink)); h.robotCargo = robot_cargo(t)
  return h
end

-- Cumulative bookkeeping: every bioflux put in PB is consumed, in PB, in a requester, in a robot, in a hand or in a chamber; every pack made is in a provider
-- chest, in the lab chest, taken out by the labs or by hand, in a robot, in a hand or in a chamber's output.
local function conservation(t)
  local h = holdings(t)
  local flux, outputs = 0, 0
  for _, c in ipairs(t.chamberList) do flux = flux + (h.chambers[c.id].input[FLUX] or 0); outputs = outputs + (h.chambers[c.id].output[PACK] or 0) end
  local handFlux, handPacks = 0, 0
  for _, hd in ipairs(h.hands) do if hd.item == FLUX then handFlux = handFlux + hd.count elseif hd.item == PACK then handPacks = handPacks + hd.count end end
  local inRq, inPk = 0, 0
  for _, m in pairs(h.rq) do inRq = inRq + (m[FLUX] or 0) end
  for _, m in pairs(h.pk) do inPk = inPk + (m[PACK] or 0) end
  local consumed = stats(t).get_output_count(FLUX)
  local fluxUnaccounted = t.fedTotal - (consumed + flux + handFlux + inRq + (h.pb[FLUX] or 0) + (h.robotCargo[FLUX] or 0))
  local produced = stats(t).get_input_count(PACK)
  local packsUnaccounted = produced - ((inPk - t.preloaded) + (h.sink[PACK] or 0) + t.labTotal + t.removedByHand + (h.robotCargo[PACK] or 0) + handPacks + outputs)
  return {biofluxFed = t.fedTotal, biofluxConsumed = consumed, biofluxInRequesters = inRq, biofluxInPB = h.pb[FLUX] or 0, biofluxInRobots = h.robotCargo[FLUX] or 0, biofluxInChambers = flux, biofluxInHands = handFlux, biofluxUnaccounted = fluxUnaccounted,
    packsProduced = produced, packsInProviders = inPk, packsPreloaded = t.preloaded, packsInLabChest = h.sink[PACK] or 0, packsTakenByLabs = t.labTotal, packsTakenByHand = t.removedByHand, packsInRobots = h.robotCargo[PACK] or 0, packsInHands = handPacks, packsInChamberOutputs = outputs, packsUnaccounted = packsUnaccounted}
end

-- Foreign items: requester chests hold bioflux only, provider chests packs and spoilage, robots carry bioflux or packs (or spoilage), hands carry their own; no egg anywhere.
local function scan_foreign(t, ph, rel)
  local function note(where, item, count)
    t.foreignTotal = t.foreignTotal + count
    ph.foreign[#ph.foreign + 1] = {where = where, item = item, count = count, second = math.floor(rel / 60)}
    if #t.foreignFirst < 5 then t.foreignFirst[#t.foreignFirst + 1] = ph.foreign[#ph.foreign] end
  end
  for i = 1, #t.stations do
    for item, n in pairs(contents_map(inv_of(rq(t, i)))) do if item ~= FLUX then note('requester ' .. t.stations[i].id, item, n) end end
    for item, n in pairs(contents_map(inv_of(pk(t, i)))) do if item ~= PACK and item ~= 'spoilage' then note('provider ' .. t.stations[i].id, item, n) end end
  end
  for _, e in pairs({t.pb, t.sink}) do for item, n in pairs(contents_map(inv_of(e))) do if item == EGG then note('fixture chest', item, n) end end end
  for item, n in pairs(robot_cargo(t)) do if item ~= FLUX and item ~= PACK and item ~= 'spoilage' then note('robot cargo', item, n) end end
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
  local ph = {index = index, name = spec.name, ticks = spec.ticks, fed = 0, labRemoved = 0, foreign = {}, status = {}, seconds = {}, craftsAtStart = snapshot_crafts(t), consumedAtStart = stats(t).get_output_count(FLUX), producedAtStart = stats(t).get_input_count(PACK), eggsAtStart = t.eggsPutIn,
    lastCraftSecond = 0, craftsSeen = 0, rqMax = {}, rqMin = {}, busySum = 0, busyN = 0, busyMax = 0, allMax = 0, pkMax = 0, labAtFrom = 0, fedAtFrom = 0, pkAtFrom = {}, rqSeen = {}}
  if spec.chestSet then set_chests(t, spec.chestSet) end
  if spec.power == false then set_power(t, false) elseif t.powerOn == false then set_power(t, true) end
  ph.pkStart = {}
  for i = 1, #t.stations do ph.pkStart[i] = count_in(pk(t, i), PACK) end
  t.phaseData[index] = ph
  return ph
end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, labs = spec.labs, chambers = {}, foreign = ph.foreign, holdingsAtEnd = holdings(t), eggsPutIn = t.eggsPutIn - ph.eggsAtStart,
    fedPerMinute = {phase = ph.fed / minutes, measured = (ph.fed - ph.fedAtFrom) / window}, labsPerMinute = {phase = ph.labRemoved / minutes, measured = (ph.labRemoved - ph.labAtFrom) / window},
    consumedPerMinute = (stats(t).get_output_count(FLUX) - ph.consumedAtStart) / minutes, producedPerMinute = (stats(t).get_input_count(PACK) - ph.producedAtStart) / minutes}
  out.providers = {}
  local arrivedTotal = 0
  for i, s in ipairs(t.stations) do
    local level = count_in(pk(t, i), PACK)
    local atFrom = ph.pkAtFrom[i] or ph.pkStart[i]
    out.providers[s.id] = {start = ph.pkStart[i], startOfWindow = atFrom, ['end'] = level, changeOverWindow = level - atFrom, max = ph.pkMaxOf and ph.pkMaxOf[i] or level, perMinuteChange = (level - atFrom) / window, alarm = alarm_reading(t, i)}
    arrivedTotal = arrivedTotal + (level - atFrom)
  end
  out.providersChangePerMinute = arrivedTotal / window
  out.requesters = {}
  for i, s in ipairs(t.stations) do out.requesters[s.id] = {max = ph.rqMax[i] or 0, min = ph.rqMin[i] or 0, atEnd = count_in(rq(t, i), FLUX), request = T.request, ceiling = T.requestCeiling} end
  out.robots = {planned = t.robotsPlanned, busyMax = ph.busyMax, busyMean = ph.busyN > 0 and ph.busySum / ph.busyN or 0, totalInNetwork = ph.allMax}
  for _, c in ipairs(t.chamberList) do
    local finished = c.entity.products_finished
    local atFrom = ph.craftsAtFrom and ph.craftsAtFrom[c.id] or ph.craftsAtStart[c.id]
    local inWindow = finished - atFrom
    local tail = finished - (ph.craftsTail and ph.craftsTail[c.id] or ph.craftsAtStart[c.id])
    out.chambers[#out.chambers + 1] = {id = c.id, products = finished - ph.craftsAtStart[c.id], packsPerMinute = inWindow / window, craftsPerMinute = inWindow / window / (1 + c.entity.productivity_bonus), productsInLastMinutes = tail, statusSamples = ph.status[c.id] or {}, statusAtEnd = status_name(c.entity)}
  end
  out.secondsToStall = ph.lastCraftSecond
  out.wrigglers = t.surface.count_entities_filtered{type = 'unit'}
  out.conservation = conservation(t)
  local ex = spec.expect or {}
  local sumPacks = 0
  for _, c in ipairs(out.chambers) do sumPacks = sumPacks + c.packsPerMinute end
  out.packsMadePerMinute = sumPacks
  if ex.minPacksMade then record(t, spec.name .. ': packs made at least ' .. ex.minPacksMade .. ' a minute (all three chambers)', sumPacks >= ex.minPacksMade - 1e-9, {measured = sumPacks}) end
  if ex.maxPacksMade then record(t, spec.name .. ': packs made at most ' .. ex.maxPacksMade .. ' a minute', sumPacks <= ex.maxPacksMade + 1e-9, {measured = sumPacks}) end
  if ex.minArrived then record(t, spec.name .. ': packs reach the provider chests at least ' .. ex.minArrived .. ' a minute (level change, nothing taken out)', out.providersChangePerMinute >= ex.minArrived - 1e-9, {measured = out.providersChangePerMinute}) end
  if ex.maxArrived then record(t, spec.name .. ': packs reach the provider chests at most ' .. ex.maxArrived .. ' a minute', out.providersChangePerMinute <= ex.maxArrived + 1e-9, {measured = out.providersChangePerMinute}) end
  if ex.fedRange then record(t, spec.name .. ': bioflux used between ' .. ex.fedRange.min .. ' and ' .. ex.fedRange.max .. ' a minute', out.consumedPerMinute >= ex.fedRange.min and out.consumedPerMinute <= ex.fedRange.max, {measured = out.consumedPerMinute}) end
  if ex.minCraftsEach then
    local low = {}
    for _, c in ipairs(out.chambers) do if c.craftsPerMinute < ex.minCraftsEach - 1e-9 then low[#low + 1] = {chamber = c.id, craftsPerMinute = c.craftsPerMinute} end end
    record(t, spec.name .. ': every pack chamber crafts at least ' .. ex.minCraftsEach .. ' a minute (90% of its share)', #low == 0, low)
  end
  if ex.requesterAtMost then
    local bad = {}
    for id, r in pairs(out.requesters) do if r.max > ex.requesterAtMost then bad[#bad + 1] = {requester = id, max = r.max} end end
    record(t, spec.name .. ': no bioflux requester ever holds more than ' .. ex.requesterAtMost .. ' (2.2 x the request of ' .. T.request .. ')', #bad == 0, bad)
  end
  if ex.providerFlat then
    local bad = {}
    for id, r in pairs(out.providers) do if math.abs(r.changeOverWindow) > ex.providerFlat then bad[#bad + 1] = {provider = id, change = r.changeOverWindow} end end
    record(t, spec.name .. ': every provider chest level changes by at most ' .. ex.providerFlat .. ' packs over the window (flat)', #bad == 0, bad)
  end
  if ex.labsAtLeast then record(t, spec.name .. ': the labs take at least ' .. ex.labsAtLeast .. ' packs a minute through the robots', out.labsPerMinute.measured >= ex.labsAtLeast - 1e-9, {measured = out.labsPerMinute.measured}) end
  if ex.providersAre then
    local bad = {}
    for id, r in pairs(out.providers) do if r['end'] ~= ex.providersAre or r.max > ex.providersAre then bad[#bad + 1] = {provider = id, ['end'] = r['end'], max = r.max} end end
    record(t, spec.name .. ': every provider chest holds exactly ' .. ex.providersAre .. ' packs at the end and never more', #bad == 0, bad)
  end
  if ex.alarm then
    local bad = {}
    for id, r in pairs(out.providers) do if r.alarm.lit ~= (ex.alarm == 'on') then bad[#bad + 1] = {provider = id, alarm = r.alarm} end end
    record(t, spec.name .. ': all three alarm lamps ' .. ex.alarm, #bad == 0, bad)
  end
  record(t, spec.name .. ': no item but the line\'s own ever stood in any chest, hand or robot of the blueprint (no egg anywhere)', #ph.foreign == 0, {first = ph.foreign[1], count = #ph.foreign})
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
    local seconds = ph.seconds
    local reached
    for s = span, #seconds do
      local sum = 0
      for k = s - span + 1, s do sum = sum + seconds[k] end
      if sum >= ex.recoverTo.target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = ex.recoverTo.target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span}
    record(t, spec.name .. ': packs made back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. ex.recoverTo.target .. ' within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description}, protocol = P, phases = t.results, routeEvidence = t.routes, stations = t.stations,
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
  feed(t, spec.feed, ph)
  labs(t, spec.labs, tick, ph)
  if rel == (spec.measureFrom or 0) then
    ph.craftsAtFrom = snapshot_crafts(t); ph.labAtFrom = ph.labRemoved; ph.fedAtFrom = ph.fed
    for i = 1, #t.stations do ph.pkAtFrom[i] = count_in(pk(t, i), PACK) end
    ph.consumedAtFrom = stats(t).get_output_count(FLUX)
  end
  if rel % 60 == 0 then
    local sum = 0
    for _, c in ipairs(t.chamberList) do sum = sum + c.entity.products_finished end
    if sum > ph.craftsSeen then ph.lastCraftSecond = rel / 60; ph.craftsSeen = sum end
    local total = pk_total(t)
    ph.seconds[#ph.seconds + 1] = (sum - (ph.lastSum or sum)) -- packs made this second
    ph.lastSum = sum
    t.lastPk = total
    for _, c in ipairs(t.chamberList) do local name = status_name(c.entity); local s = ph.status[c.id] or {}; s[name] = (s[name] or 0) + 1; ph.status[c.id] = s end
    ph.pkMaxOf = ph.pkMaxOf or {}
    for i = 1, #t.stations do
      local n = count_in(rq(t, i), FLUX)
      ph.rqMax[i] = math.max(ph.rqMax[i] or 0, n)
      if rel >= (spec.measureFrom or 0) then ph.rqMin[i] = math.min(ph.rqMin[i] or 1e9, n) end
      t.stations[i].rqMax = math.max(t.stations[i].rqMax, n)
      ph.pkMaxOf[i] = math.max(ph.pkMaxOf[i] or 0, count_in(pk(t, i), PACK))
    end
    local net = t.roboport.logistic_network
    if net then
      local function n(v) if type(v) == 'number' then return v end return #v end
      local all, avail = n(net.all_logistic_robots), n(net.available_logistic_robots)
      local busy = all - avail
      ph.busySum = ph.busySum + busy; ph.busyN = ph.busyN + 1; ph.busyMax = math.max(ph.busyMax, busy); ph.allMax = math.max(ph.allMax, all)
    end
    scan_foreign(t, ph, rel)
  end
  local tailMinutes = spec.expect and spec.expect.stopped
  if tailMinutes and rel == spec.ticks - tailMinutes * PER_MINUTE then ph.craftsTail = snapshot_crafts(t) end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
