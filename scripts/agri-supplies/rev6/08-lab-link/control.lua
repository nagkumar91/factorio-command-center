-- Native harness of the agricultural lab link. One scenario per game run.
-- A synthetic surface with the real roboports of the save near the block-to-labs line (same positions, same spacing), the user's existing
-- requester chest at the labs, the pack line's passive provider chest, and N logistic robots (all other bots of the real network are absent:
-- only the free ones are tested). The exact blueprint string is imported on top of the existing chest and never repaired. The pack line is a
-- feed of packs into the provider chest per minute; the labs are a sink taking packs out of the requester chests. Everything delivered is
-- what the sink took. Per phase: delivered per minute and per second, provider and chest levels, robot batteries (minimum, charging with cargo),
-- robots in flight, conservation of every pack (fed = provider + chests + robot cargo + taken), network count.
local T = require('fixture')
local M, P, SC = T.manifest, T.protocol, T.scenario
local PACK = 'agricultural-science-pack'
local PER_MINUTE = 3600

local function require_ok(ok, message) if not ok then error('AGRI_LAB_LINK6: ' .. message) end end
local function record(t, name, passed, detail)
  t.checks[#t.checks + 1] = {name = name, passed = not not passed, detail = detail}
  if not passed then t.failures[#t.failures + 1] = name end
end
local function live(e) if e and e.valid then return e end end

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
local function one_request(chest, count)
  local r = requests_of(chest)
  return #r == 1 and r[1].name == PACK and r[1].count == count and (r[1].quality == nil or r[1].quality == 'normal'), r
end

local function robots(t) return t.surface.find_entities_filtered{name = 'logistic-robot'} end
local function cargo_total(t)
  local n = 0
  for _, r in pairs(robots(t)) do local inv = r.get_inventory(defines.inventory.robot_cargo); if inv then n = n + inv.get_item_count(PACK) end end
  return n
end
local function levels(t)
  local out = {provider = 0, providers = {}, chests = {}, total = 0}
  for _, q in ipairs(t.providers) do local n = q.entity.get_item_count(PACK); out.providers[q.id] = n; out.provider = out.provider + n end
  for _, c in ipairs(t.chests) do local n = c.entity.get_item_count(PACK); out.chests[c.id] = n; out.total = out.total + n end
  return out
end
local function networks(t)
  local ids, cells, seen, n, each = {}, 0, {}, 0, {}
  for _, rp in ipairs(t.roboports) do
    local e = live(rp.entity)
    if e then
      local net = e.logistic_network
      local id = net and net.network_id or -1
      each[#each + 1] = {x = rp.x, y = rp.y, network = id}
      if not seen[id] then seen[id] = true; n = n + 1; ids[#ids + 1] = id; if net then cells = math.max(cells, #net.cells) end end
    end
  end
  return {count = n, ids = ids, maxCells = cells, roboports = each}
end

script.on_init(function()
  require_ok(script.active_mods.base == T.gameVersion, 'wrong game version')
  for name, version in pairs(T.activeMods) do require_ok(script.active_mods[name] == version, 'mod mismatch: ' .. name) end
  local surface = game.create_surface('lab-link6-test', {width = 320, height = 320, seed = P.seed, peaceful_mode = true})
  surface.request_to_generate_chunks({0, 0}, 5); surface.force_generate_chunk_requests()
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local tiles = {}
  for x = -120, 119 do for y = -120, 119 do tiles[#tiles + 1] = {name = 'concrete', position = {x, y}} end end
  surface.set_tiles(tiles)
  local force = game.create_force('lab-link6-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, checks = {}, failures = {}, chests = {}, roboports = {}, results = {}, phaseData = {}, phase = 1, phaseStart = 0, fed = 0, drawn = 0, feedCredit = 0, bots = {}, events = {}}
  local dx, dy = P.delta.x, P.delta.y
  t.delta = {x = dx, y = dy}
  record(t, 'research gives the planned bots: speed bonus and payload', math.abs(force.worker_robots_speed_modifier - M.sizing.speedBonus) < 1e-9 and force.worker_robots_storage_bonus == M.sizing.storageBonus, {speed = force.worker_robots_speed_modifier, storage = force.worker_robots_storage_bonus})
  local function place(name, x, y) local e = surface.create_entity{name = name, position = {x + dx, y + dy}, force = force}; require_ok(e, 'fixture placement ' .. name); return e end
  -- the real roboports, each with its own substation and a generous power source (no wires: the supply area joins them)
  t.fixtures = {}
  for _, rp in ipairs(M.roboports) do
    local e = place('roboport', rp.x, rp.y)
    local sub = place('substation', rp.x + 3, rp.y)
    local eei = place('electric-energy-interface', rp.x + 5, rp.y)
    eei.electric_buffer_size = 400000000; eei.power_production = P.roboportPowerWatts / 60; eei.power_usage = 0; eei.energy = 400000000
    t.roboports[#t.roboports + 1] = {entity = e, x = rp.x, y = rp.y}
    t.fixtures[#t.fixtures + 1] = {sub, eei}
  end
  t.providers = {}
  for _, q in ipairs(M.providers) do t.providers[#t.providers + 1] = {id = q.id, entity = place('passive-provider-chest', q.x, q.y), credit = 0} end
  -- the user's existing requester chest (no request) where the blueprint's anchor chest lands
  local existing = surface.create_entity{name = 'requester-chest', position = {M.anchor.world.x + dx, M.anchor.world.y + dy}, force = force}
  require_ok(existing, 'existing requester chest')
  record(t, 'the existing requester chest starts with no request', #requests_of(existing) == 0, requests_of(existing))
  -- the exact blueprint, pasted so that its east-south chest lands on the existing one
  local inventory = game.create_inventory(1)
  inventory[1].set_stack{name = 'blueprint'}
  require_ok(inventory[1].import_stack(T.blueprint) == 0, 'exact blueprint import')
  local ghosts = inventory[1].build_blueprint{surface = surface, force = force, position = {M.anchor.world.x + dx - 3.5, M.anchor.world.y + dy - 3.5}, build_mode = defines.build_mode.forced}
  inventory.destroy()
  record(t, 'the blueprint produced ghosts for the new chests (the existing chest takes its settings in place)', #ghosts == 2 or #ghosts == 3, {ghosts = #ghosts})
  for _, g in pairs(ghosts) do local _, e = g.revive{raise_revive = true}; require_ok(e, 'blueprint revival') end
  local found = {}
  for _, c in ipairs(M.chests) do
    local e = surface.find_entity('requester-chest', {c.world.x + dx, c.world.y + dy})
    record(t, 'chest ' .. c.chest .. ' stands at its world tile', e ~= nil, {x = c.world.x, y = c.world.y})
    require_ok(e, 'chest ' .. c.chest .. ' missing')
    local ok, r = one_request(e, c.amount)
    record(t, 'chest ' .. c.chest .. ' requests exactly ' .. c.amount .. ' agricultural science packs as published', ok, r)
    record(t, 'chest ' .. c.chest .. ' is in the logistic network', e.logistic_network ~= nil)
    t.chests[#t.chests + 1] = {id = c.chest, entity = e, credit = 0, share = c.amount / M.requestTotal}
  end
  local count = #surface.find_entities_filtered{name = 'requester-chest', force = force}
  record(t, 'exactly three requester chests stand (the pasted blueprint added none beyond its own)', count == 3, {count = count})
  for _, q in ipairs(t.providers) do record(t, 'provider ' .. q.id .. ' is in the logistic network', q.entity.logistic_network ~= nil) end
  local net = networks(t)
  t.network = net
  record(t, 'all roboports are one logistic network', net.count == 1, net)
  -- the free robots, stationed in the roboport at the block (the pack line's end)
  local home = live(t.roboports[1].entity)
  local inv = home.get_inventory(defines.inventory.roboport_robot)
  require_ok(inv.insert{name = 'logistic-robot', count = SC.bots} == SC.bots, 'robots into the roboport')
  t.begin = game.tick
  storage.run = t
end)

local function begin_phase(t, index)
  local spec = SC.phases[index]
  local ph = {index = index, name = spec.name, ticks = spec.ticks, drawnTotal = 0, drawnSecond = 0, seconds = {}, minutes = {}, level = {}, minEnergy = math.huge, minLoadedEnergy = math.huge, zeroSamples = 0, samples = 0,
    flightSum = 0, chargeLoaded = 0, chargeMidRoute = 0, chargeEmpty = 0, fedStart = t.fed, drawnStart = t.drawn, events = {}}
  ph.level[0] = levels(t)
  t.phaseData[index] = ph
  return ph
end

local function sample_robots(t, ph)
  local list = robots(t)
  for _, r in pairs(list) do
    local id, e = r.unit_number, r.energy
    local inv = r.get_inventory(defines.inventory.robot_cargo)
    local n = inv and inv.get_item_count() or 0
    local prev = t.bots[id]
    ph.minEnergy = math.min(ph.minEnergy, e)
    if n > 0 then ph.minLoadedEnergy = math.min(ph.minLoadedEnergy, e); ph.flightSum = ph.flightSum + 1 end
    if e <= 1 then ph.zeroSamples = ph.zeroSamples + 1 end
    if prev and e > prev.energy + 1000 then
      if n > 0 or prev.cargo > 0 then
        ph.chargeLoaded = ph.chargeLoaded + 1
        -- mid-route: more than 40 tiles from the provider chest and from every requester chest
        local far = true
        for _, q in ipairs(t.providers) do if math.sqrt((r.position.x - q.entity.position.x) ^ 2 + (r.position.y - q.entity.position.y) ^ 2) <= 40 then far = false end end
        for _, c in ipairs(t.chests) do if math.sqrt((r.position.x - c.entity.position.x) ^ 2 + (r.position.y - c.entity.position.y) ^ 2) <= 40 then far = false end end
        if far then ph.chargeMidRoute = ph.chargeMidRoute + 1 end
      else ph.chargeEmpty = ph.chargeEmpty + 1 end
    end
    t.bots[id] = {energy = e, cargo = n}
  end
  ph.samples = ph.samples + 1
  ph.botsSeen = math.max(ph.botsSeen or 0, #list)
end

local function finite(v) if v == math.huge then return -1 end return v end

local function finish_phase(t, ph, spec, ticks)
  local minutes = ticks / PER_MINUTE
  local from = spec.measureFrom or 0
  local window = (ticks - from) / PER_MINUTE
  local total, w = 0, 0
  local rows = {}
  for i, row in ipairs(ph.minutes) do total = total + row.drawn; rows[#rows + 1] = row.drawn; if (i - 1) * PER_MINUTE >= from then w = w + row.drawn end end
  local lv = levels(t)
  local cargo = cargo_total(t)
  local fedPhase, drawnPhase = t.fed - ph.fedStart, t.drawn - ph.drawnStart
  local startIdx, endIdx = from / PER_MINUTE, minutes
  local out = {name = spec.name, minutes = minutes, measuredFromMinute = from / PER_MINUTE, measuredMinutes = window, feed = spec.feed, sink = spec.sink, bots = SC.bots,
    deliveredPerMinute = {phase = total / minutes, measured = w / window, total = total}, perMinute = rows,
    fedPerMinute = fedPhase / minutes, providerLevels = {atStart = ph.level[0].provider, atMeasureStart = ph.level[startIdx] and ph.level[startIdx].provider, atEnd = lv.provider},
    providerDrift = lv.provider - (ph.level[startIdx] and ph.level[startIdx].provider or ph.level[0].provider), chestLevelsAtEnd = lv.chests,
    chestMinuteMinimum = nil, conservation = {fedTotal = t.fed, provider = lv.provider, chests = lv.total, inRobots = cargo, taken = t.drawn, sum = lv.provider + lv.total + cargo + t.drawn},
    battery = {minEnergyJ = finite(ph.minEnergy), minLoadedEnergyJ = finite(ph.minLoadedEnergy), zeroEnergySamples = ph.zeroSamples, chargingSamplesWithCargo = ph.chargeLoaded, chargingSamplesMidRoute = ph.chargeMidRoute, chargingSamplesEmpty = ph.chargeEmpty, batteryJ = M.sizing.batteryJ},
    robotsInFlightMean = ph.flightSum / math.max(1, ph.samples), robotsSeen = ph.botsSeen, events = ph.events, network = networks(t)}
  local lowest = math.huge
  for i = startIdx + 1, #ph.minutes do local l = ph.level[i]; if l then for _, id in pairs(l.chests) do lowest = math.min(lowest, id) end end end
  out.chestMinuteMinimum = lowest == math.huge and nil or lowest
  local ex = spec.expect or {}
  local got = out.deliveredPerMinute.measured
  if ex.minDelivered then record(t, spec.name .. ': delivered at least ' .. ex.minDelivered .. ' packs a minute', got >= ex.minDelivered - 1e-9, {measured = got}) end
  if ex.maxDelivered then record(t, spec.name .. ': delivered at most ' .. ex.maxDelivered .. ' packs a minute', got <= ex.maxDelivered + 1e-9, {measured = got}) end
  if ex.maxProviderDrift then record(t, spec.name .. ': provider chest level flat (within ' .. ex.maxProviderDrift .. ' packs over the window)', math.abs(out.providerDrift) <= ex.maxProviderDrift, {drift = out.providerDrift, levels = out.providerLevels}) end
  if ex.minProviderGrowth then record(t, spec.name .. ': provider chest grows by at least ' .. ex.minProviderGrowth .. ' packs (the labs are blocked)', out.providerDrift >= ex.minProviderGrowth, {drift = out.providerDrift}) end
  record(t, spec.name .. ': no pack lost (fed = provider + chests + robot cargo + taken by the labs)', out.conservation.sum == out.conservation.fedTotal, out.conservation)
  record(t, spec.name .. ': no robot ever at zero energy', ph.zeroSamples == 0, out.battery)
  if ex.network then record(t, spec.name .. ': ' .. ex.network .. ' logistic network(s) at the end', out.network.count == ex.network, out.network) end
  if ex.recoverTo then
    local span = ex.recoverTo.windowSeconds or 60
    local reached
    local seconds = ph.seconds
    for s = span, #seconds do
      local sum = 0
      for k = s - span + 1, s do sum = sum + seconds[k] end
      if sum >= ex.recoverTo.target * (span / 60) * ex.recoverTo.share - 1e-9 then reached = s; break end
    end
    out.recovery = {target = ex.recoverTo.target, share = ex.recoverTo.share, secondsToReach = reached, windowSeconds = span, fromSecond = ex.recoverTo.fromSecond or 0}
    record(t, spec.name .. ': delivery back to ' .. (ex.recoverTo.share * 100) .. '% of ' .. ex.recoverTo.target .. ' a minute within ' .. ex.recoverTo.withinSeconds .. ' s', reached ~= nil and reached <= ex.recoverTo.withinSeconds, {seconds = reached})
  end
  return out
end

local function finish_run(t, tick)
  local clean = #t.failures == 0
  local report = {schema = 1, passed = clean, failures = t.failures, checks = t.checks, gameVersion = script.active_mods.base, activeMods = T.activeMods,
    blueprintSha256 = T.blueprintSha256, prototypeSha256 = T.prototypeSha256, configurationSha256 = T.configurationSha256, nativeControlSha256 = T.nativeControlSha256,
    actualTicks = tick, scenario = {name = SC.name, description = SC.description, bots = SC.bots}, protocol = P, phases = t.results, network = t.network,
    force = {speedModifier = t.force.worker_robots_speed_modifier, storageBonus = t.force.worker_robots_storage_bonus}, technologyClosure = T.technologyClosure}
  helpers.write_file('agri-lab-link6/native-report.json', helpers.table_to_json(report), false)
  log('AGRI_LAB_LINK6_RESULT ' .. helpers.table_to_json({passed = report.passed, failures = report.failures, blueprintSha256 = report.blueprintSha256}))
  t.done = true
  storage.run = {done = true}
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.run; if not t or t.done then return end
  local tick = event.tick - t.begin
  if tick < 1 then return end
  if tick == 1 then log('AGRI_LAB_LINK6_START') end
  local spec = SC.phases[t.phase]
  if not spec then return end
  local ph = t.phaseData[t.phase] or begin_phase(t, t.phase)
  local rel = tick - t.phaseStart
  -- the pack line: packs into the provider chest
  if spec.feed > 0 then
    for _, q in ipairs(t.providers) do
      q.credit = q.credit + spec.feed / #t.providers / PER_MINUTE
      local n = math.floor(q.credit)
      if n >= 1 then local added = q.entity.insert{name = PACK, count = n}; q.credit = q.credit - added; t.fed = t.fed + added end
    end
  end
  -- the labs: packs out of the requester chests
  if tick % 4 == 0 and spec.sink ~= 'none' then
    for _, c in ipairs(t.chests) do
      local have = c.entity.get_item_count(PACK)
      local want
      if spec.sink == 'all' then want = have else c.credit = math.min(8, c.credit + (spec.sink * c.share) * 4 / PER_MINUTE); want = math.floor(c.credit) end
      local take = math.min(want, have)
      if take > 0 then
        local got = c.entity.remove_item{name = PACK, count = take}
        t.drawn = t.drawn + got; ph.drawnTotal = ph.drawnTotal + got; ph.drawnSecond = ph.drawnSecond + got
        if spec.sink ~= 'all' then c.credit = c.credit - got end
      end
    end
  end
  -- events (a roboport removed)
  for _, ev in ipairs(spec.events or {}) do
    if rel == ev.at then
      local rp = t.roboports[ev.roboport]
      local e = live(rp.entity)
      if e then e.destroy() end
      ph.events[#ph.events + 1] = {tick = rel, kind = 'roboport removed', x = rp.x, y = rp.y, networkAfter = networks(t)}
    end
  end
  if rel % 10 == 0 then sample_robots(t, ph) end
  if rel % 60 == 0 then
    ph.seconds[#ph.seconds + 1] = ph.drawnSecond
    ph.drawnSecond = 0
    if rel % PER_MINUTE == 0 then
      local last = 0; for _, row in ipairs(ph.minutes) do last = last + row.drawn end
      ph.minutes[#ph.minutes + 1] = {drawn = ph.drawnTotal - last}
      ph.level[#ph.minutes] = levels(t)
    end
  end
  if rel == spec.ticks then
    t.results[#t.results + 1] = finish_phase(t, ph, spec, rel)
    t.phase = t.phase + 1; t.phaseStart = tick
    if not SC.phases[t.phase] then finish_run(t, tick) end
  end
end)
