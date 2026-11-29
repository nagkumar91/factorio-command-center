-- Native test of agricultural-loop blueprint 1, revision 6 (belt-free), the yumako farm (Factorio 2.1.25, Space Age). Runs in a private headless profile; see native.mjs.
-- A fresh nauvis surface is laid out as grass with the natural yumako soil as the real 45 x 45 square (tiles x 120..164, y 15..59); the tower T1 sits in its
-- south-east corner, exactly where the blueprint puts it. The blueprint is built from its exact string. Fixtures outside the blueprint:
--   * the power source;
--   * the two yumako chambers of brief 2 as stand-ins: biochamber entities at YP1 (166.5, 56.5) and YP2 (162.5, 60.5) with the recipe yumako-processing, no fuel
--     and no power, so they only hold what the two bulk inserters hand them; a script drains their ingredient slot at the demanded rate (the consumer);
--   * the seed provider chests S1 (166.5, 53.5) and S2 (162.5, 63.5) of brief 2 and a stand-in for the robots (the harness has no roboports): every fruit the
--     consumer takes adds 0.02 x 1.74 of a seed, a seed lands in S1 or S2 alternately, and a robot trip (2 d / 8.25 + 4 s, up to 3 seeds) carries it to RQ-S.
-- One run of consecutive phases:
--   capacity    both chambers drain without limit (test d: the most the tower gives)
--   target      each chamber takes half the demand, 68.5 a minute in all (test a)
--   halfblock   YP1 takes nothing, YP2 takes all 68.5 (test b, first half)
--   bothblock   both take nothing: the tower stalls when both are full (test b, second half)
--   recovery    both take the target again
--   seedcut     the seed stock is removed and no seed comes back for 10 minutes (test c)
--   reseed      seeds return again
--   poweroff    all power removed for 2 minutes (test e)
--   poweron     power back
--   longblock   both chambers take nothing for 66 minutes, longer than fruit lives: the fruit in the tower's output spoils in place (extra to the brief)
--   longrelease both take the target again
local T = require('fixture')
local P, M = T.protocol, T.manifest
local MIN = 3600

local function fail(message) error('AGRI6-01: ' .. message) end
local function require_ok(condition, message) if not condition then fail(message) end end
local function record(t, name, passed, detail)
  t.checks[#t.checks + 1] = {name = name, passed = passed and true or false, detail = detail}
  if not passed then t.failures[#t.failures + 1] = name end
end
local function names_of(defs) local out = {} for k, v in pairs(defs) do out[v] = k end return out end

local function stand(t, name, x, y, direction)
  local e = t.surface.create_entity{name = name, position = {x, y}, force = t.force, direction = direction, raise_built = false}
  require_ok(e, 'fixture ' .. name)
  t.fixtures[#t.fixtures + 1] = e
  return e
end

local function seed_inventory(t) return t.tower.get_inventory(defines.inventory.agricultural_tower_input) end
local function tower_seeds(t) return seed_inventory(t).get_item_count('yumako-seed') end
local function chest_seeds(t) return t.chest.get_inventory(defines.inventory.chest).get_item_count('yumako-seed') end
local function tower_output(t)
  local inv = t.tower.get_inventory(defines.inventory.agricultural_tower_output)
  return inv and inv.get_item_count('yumako') or 0
end
local function chest_spoilage(t) return t.spoilChest.get_inventory(defines.inventory.chest).get_item_count('spoilage') end
local function tower_spoilage(t)
  local inv = t.tower.get_inventory(defines.inventory.agricultural_tower_output)
  return inv and inv.get_item_count('spoilage') or 0
end
local function input_of(c) return c.get_inventory(defines.inventory.crafter_input) end
local function chamber_fruit_of(c) return input_of(c).get_item_count('yumako') end
local function trash_of(c) return c.get_inventory(defines.inventory.crafter_trash) end
local function chamber_trash(t) local n = 0 for _, c in ipairs(t.chambers) do local inv = trash_of(c); if inv then n = n + inv.get_item_count('spoilage') end end return n end
local function chamber_fruit(t) return chamber_fruit_of(t.chambers[1]) + chamber_fruit_of(t.chambers[2]) end

local function check_inserters(t)
  local names = {'YP1', 'YP2'}
  for k, n in ipairs(M.outputInserters) do
    local o = t.entities[n]
    record(t, 'output inserter #' .. n .. ' takes from the tower and drops into the chamber ' .. names[k], o.pickup_target and o.pickup_target.name == 'agricultural-tower' and o.drop_target and o.drop_target == t.chambers[k], {pickup = o.pickup_target and o.pickup_target.name, drop = o.drop_target and o.drop_target.name, drop_position = o.drop_position})
  end
  local s = t.entities[M.seedInserter]
  record(t, 'the seed inserter takes from the requester chest RQ-S and drops into the tower', s.pickup_target and s.pickup_target.name == 'requester-chest' and s.drop_target and s.drop_target.name == 'agricultural-tower', {pickup = s.pickup_target and s.pickup_target.name, drop = s.drop_target and s.drop_target.name})
  local sp = t.entities[M.spoilInserter]
  record(t, 'the spoilage inserter takes from the tower into the passive provider chest', sp.pickup_target and sp.pickup_target.name == 'agricultural-tower' and sp.drop_target and sp.drop_target.name == 'passive-provider-chest', {pickup = sp.pickup_target and sp.pickup_target.name, drop = sp.drop_target and sp.drop_target.name})
  local fok, f1 = pcall(function() return t.entities[M.spoilInserter].get_filter(1) end)
  local f2ok, f2 = pcall(function() return t.entities[M.outputInserters[1]].get_filter(1) end)
  local f3ok, f3 = pcall(function() return t.entities[M.outputInserters[2]].get_filter(1) end)
  local function fname(f) return f and (f.name or (f.value and f.value.name)) or nil end
  record(t, 'the filters imported from the string: spoilage on the spoilage inserter, yumako on both chamber inserters', fok and f2ok and f3ok and fname(f1) == 'spoilage' and fname(f2) == 'yumako' and fname(f3) == 'yumako', {spoil = fname(f1), a = fname(f2), b = fname(f3)})
  local ok, section = pcall(function()
    local point = t.chest.get_logistic_point(defines.logistic_member_index.logistic_container)
    local sec = point.sections[1]
    local f = sec.filters[1]
    return {count = #point.sections, filters = #sec.filters, name = f.value and f.value.name or f.name, min = f.min}
  end)
  record(t, 'the requester chest RQ-S asks for yumako-seed 30 and nothing else (imported from the string)', ok and section.name == 'yumako-seed' and section.min == 30 and section.filters == 1, ok and section or {error = tostring(section)})
end

script.on_init(function()
  require_ok(script.active_mods.base == T.gameVersion, 'wrong game version')
  for name, version in pairs(T.activeMods) do require_ok(script.active_mods[name] == version, 'mod mismatch: ' .. name) end
  game.map_settings.enemy_expansion.enabled = false
  local surface = game.surfaces.nauvis
  require_ok(surface, 'no nauvis')
  surface.request_to_generate_chunks({M.tower.x, M.tower.y}, 5); surface.force_generate_chunk_requests()
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local tiles = {}
  for x = M.area.x0, M.area.x1 do for y = M.area.y0, M.area.y1 do tiles[#tiles + 1] = {name = (x >= M.soil.x0 and x <= M.soil.x1 and y >= M.soil.y0 and y <= M.soil.y1) and 'natural-yumako-soil' or 'grass-1', position = {x, y}} end end
  surface.set_tiles(tiles, false)
  for _, e in pairs(surface.find_entities()) do e.destroy() end
  local force = game.create_force('agri6-01-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, checks = {}, failures = {}, entities = {}, fixtures = {}, minutes = {}, statusCounts = {}, names = names_of(defines.entity_status)}
  storage.t = t
  record(t, 'the surface is nauvis with pressure 1000 (the tower needs 1000 to 2000)', surface.get_property('pressure') == 1000, {pressure = surface.get_property('pressure')})
  record(t, 'the ground at the tower, at its inserters and at the chamber contact tiles is as in the save: soil up to x 164 and y 59, grass beyond', surface.get_tile(162, 56).name == 'natural-yumako-soil' and surface.get_tile(164, 56).name == 'natural-yumako-soil' and surface.get_tile(162, 58).name == 'natural-yumako-soil' and surface.get_tile(165, 56).name == 'grass-1' and surface.get_tile(162, 60).name == 'grass-1')
  local inventory = game.create_inventory(1)
  inventory[1].set_stack{name = 'blueprint'}
  require_ok(inventory[1].import_stack(T.blueprint) == 0, 'exact blueprint import')
  -- the blueprint centre goes to `position`; find the offset the game applies and shift once so the tower lands on (162.5, 56.5)
  local function paste(px, py)
    return inventory[1].build_blueprint{surface = surface, force = force, position = {px, py}, build_mode = defines.build_mode.forced}
  end
  local ghosts = paste(M.tower.x, M.tower.y)
  local function offset(gs)
    for _, g in pairs(gs) do if g.ghost_name == 'agricultural-tower' then return g.position.x - M.tower.x, g.position.y - M.tower.y end end
    fail('no tower ghost')
  end
  local dx, dy = offset(ghosts)
  if dx ~= 0 or dy ~= 0 then
    for _, g in pairs(ghosts) do g.destroy() end
    ghosts = paste(M.tower.x - dx, M.tower.y - dy)
    dx, dy = offset(ghosts)
  end
  inventory.destroy()
  require_ok(dx == 0 and dy == 0, 'blueprint offset ' .. dx .. ',' .. dy)
  record(t, 'the blueprint makes one ghost for each entity and no tile ghost', #ghosts == #T.entities, {ghosts = #ghosts, entities = #T.entities})
  for _, g in pairs(ghosts) do local gname = g.ghost_name; local _, entity = g.revive{raise_revive = true}; require_ok(entity, 'blueprint revival of ' .. gname) end
  local exact = true
  for _, spec in ipairs(T.entities) do
    local e = surface.find_entity(spec.name, {spec.position.x, spec.position.y})
    require_ok(e, 'missing blueprint entity #' .. spec.entity_number .. ' ' .. spec.name)
    t.entities[spec.entity_number] = e
    if (spec.name == 'bulk-inserter' or spec.name == 'inserter') and e.direction ~= (spec.direction or 0) then
      exact = false; record(t, 'direction changed #' .. spec.entity_number .. ' ' .. spec.name, false, {want = spec.direction or 0, got = e.direction})
    end
  end
  record(t, 'every entity imported at its exact position (and direction where it has one)', exact)
  local found = #surface.find_entities_filtered{force = force}
  record(t, 'no entity beyond the blueprint', found == #T.entities, {found = found, expected = #T.entities})
  t.tower, t.chest, t.sub, t.spoilChest = t.entities[M.tower.number], t.entities[M.chest], t.entities[M.substation], t.entities[M.spoilChest]
  -- fixtures: power, the two chambers of brief 2 (stand-ins), the seed provider chests of brief 2
  local ep = M.externalPole
  t.externalPole = stand(t, 'substation', ep.x, ep.y)
  t.power = stand(t, 'electric-energy-interface', ep.x + 3, ep.y)
  t.power.power_production = P.externalPowerWatts; t.power.electric_buffer_size = P.externalPowerWatts; t.power.energy = P.externalPowerWatts
  local a = t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true)
  local b = t.sub.get_wire_connector(defines.wire_connector_id.pole_copper, true)
  a.connect_to(b)
  require_ok(a.is_connected_to(b), 'external power wire')
  t.chambers = {}
  for k, c in ipairs(M.chambers) do
    local ch = stand(t, 'biochamber', c.x, c.y)
    ch.set_recipe('yumako-processing')
    require_ok(ch.get_recipe() and ch.get_recipe().name == 'yumako-processing', 'chamber recipe ' .. k)
    t.chambers[k] = ch
  end
  t.s = {stand(t, 'passive-provider-chest', M.seedSources[1].x, M.seedSources[1].y), stand(t, 'passive-provider-chest', M.seedSources[2].x, M.seedSources[2].y)}
  t.sNext = 1
  -- bootstrap stock: the tower's three input slots full, RQ-S at its requested count, as in the brief
  seed_inventory(t).insert{name = 'yumako-seed', count = M.seedsTower}
  t.chest.get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = M.seedsChest}
  t.tick0 = game.tick
  t.delivered, t.deliveredBy, t.starved, t.credit, t.seedCredit, t.returned, t.robotTrips, t.credited = 0, {0, 0}, 0, {0, 0}, 0, 0, 0, 0
  t.flight = {} -- seeds on their way from S1/S2 to RQ-S: {arrive = tick, count = n}
  t.mode = 'capacity'
  t.unpowered, t.treeProblems, t.maxTrees, t.minStock = 0, 0, 0, 1e9
  t.minChest = 1e9
  t.seedsSent = 0
  t.sunkSpoilage = 0
  t.foreign = 0
  storage.t = t
end)

local function prod(t)
  local ok, v = pcall(function() return t.force.get_item_production_statistics(t.surface).get_input_count('yumako') end)
  return ok and v or -1
end

-- fruit that spoils inside a chamber's ingredient slot turns into spoilage in the chamber's OUTPUT slots (seen natively: it then blocks the chamber's insertion until
-- it is taken out). Brief 2's seed/spoilage inserter takes it out of the chamber output; this stand-in does the same and counts it.
local function sink_spoilage(t)
  for _, c in ipairs(t.chambers) do
    for _, idx in ipairs({defines.inventory.crafter_output, defines.inventory.crafter_input, defines.inventory.crafter_trash}) do
      local inv = c.get_inventory(idx)
      local n = inv and inv.get_item_count('spoilage') or 0
      if n > 0 then inv.remove{name = 'spoilage', count = n}; t.sunkSpoilage = t.sunkSpoilage + n; if idx == defines.inventory.crafter_output then t.sunkFromOutput = (t.sunkFromOutput or 0) + n end end
    end
  end
end

local function energy(t)
  local counts = t.sub.electric_network_statistics.input_counts
  return {tower = counts['agricultural-tower'] or 0, inserters = (counts['bulk-inserter'] or 0) + (counts['inserter'] or 0)}
end

local function trees(t)
  local all = t.surface.find_entities_filtered{name = 'yumako-tree'}
  local mature = 0
  for _, tree in pairs(all) do if tree.tick_grown and tree.tick_grown <= game.tick then mature = mature + 1 end end
  return #all, mature
end

local function snapshot(t, minute)
  local n, mature = trees(t)
  local row = {minute = minute, mode = t.mode, trees = n, matureTrees = mature, delivered = t.delivered, deliveredYP1 = t.deliveredBy[1], deliveredYP2 = t.deliveredBy[2],
    towerSeeds = tower_seeds(t), chestSeeds = chest_seeds(t), sourceSeeds = t.s[1].get_inventory(defines.inventory.chest).get_item_count('yumako-seed') + t.s[2].get_inventory(defines.inventory.chest).get_item_count('yumako-seed'),
    seedCredit = t.seedCredit, returned = t.returned, credited = t.credited, towerOutput = tower_output(t), chamberFruit = chamber_fruit(t), yp1Fruit = chamber_fruit_of(t.chambers[1]), yp2Fruit = chamber_fruit_of(t.chambers[2]),
    chamberTrash = chamber_trash(t), towerSpoilage = tower_spoilage(t), spoilChest = chest_spoilage(t), sunk = t.sunkSpoilage, starved = t.starved, robotTrips = t.robotTrips, seedsSent = t.seedsSent, produced = prod(t), status = t.statusCounts, energy = energy(t), unpowered = t.unpowered}
  t.statusCounts = {}
  t.maxTrees = math.max(t.maxTrees, n)
  t.minutes[#t.minutes + 1] = row
  return row
end

local function row_at(t, minute) for _, r in ipairs(t.minutes) do if r.minute == minute then return r end end end
local function rate(t, a, b, field) local f, l = row_at(t, a), row_at(t, b); return (l[field] - f[field]) / (b - a) end
local function avg_kw(f, l, seconds)
  local out, total = {}, 0
  for k, v in pairs(l.energy) do out[k] = (v - f.energy[k]) / seconds / 1000; total = total + out[k] end
  out.total = total
  return out
end
local function per_minute(t, from, to, field)
  local out = {}
  for m = from + 1, to do out[#out + 1] = row_at(t, m)[field] - row_at(t, m - 1)[field] end
  return out
end
local function first_at(list, floor) for k, v in ipairs(list) do if v >= floor then return k end end return nil end

-- fruit accounting: what the tower made (the game's production statistic for yumako) against what is accounted for in the world
local function accounted(r) return r.delivered + r.towerOutput + r.chamberFruit + r.towerSpoilage + r.spoilChest + r.sunk end

local function finish(t)
  local report = {schema = 1, blueprintSha256 = T.blueprintSha256, configurationSha256 = T.configurationSha256, gameVersion = T.gameVersion, activeMods = T.activeMods, nativeControlSha256 = T.nativeControlSha256, runnerSha256 = T.runnerSha256, protocol = P, checks = t.checks, failures = t.failures, minutes = t.minutes}
  local ph = P.phases
  local cap, tgt, hb, bb, rec, cut, res, off, on = ph.capacity, ph.target, ph.halfblock, ph.bothblock, ph.recovery, ph.seedcut, ph.reseed, ph.poweroff, ph.poweron
  local capRate = rate(t, cap.measureFrom, cap.to, 'delivered')
  local tgtRate = rate(t, tgt.measureFrom, tgt.to, 'delivered')
  local tgtStarved = (row_at(t, tgt.to).starved - row_at(t, tgt.measureFrom).starved) / ((tgt.to - tgt.measureFrom) * MIN * 2)
  local minStock, minTrees, maxTreesTarget, minMature = 1e9, 1e9, 0, 1e9
  for _, r in ipairs(t.minutes) do
    if r.minute >= tgt.measureFrom and r.minute <= tgt.to then
      minStock = math.min(minStock, r.towerSeeds + r.chestSeeds); minTrees = math.min(minTrees, r.trees); maxTreesTarget = math.max(maxTreesTarget, r.trees); minMature = math.min(minMature, r.matureTrees)
    end
  end
  local f, l = row_at(t, tgt.measureFrom), row_at(t, tgt.to)
  local returnedPerMin = (l.credited - f.credited) / (tgt.to - tgt.measureFrom)
  local harvestsPerMin = tgtRate / M.fruitPerHarvest
  -- half block: YP1 takes nothing, YP2 all
  local h0, h1 = row_at(t, hb.from), row_at(t, hb.to)
  local hbPer = per_minute(t, hb.measureFrom, hb.to, 'deliveredYP2')
  local hbRate = rate(t, hb.measureFrom, hb.to, 'deliveredYP2')
  -- both blocked: fruit added in the last five minutes (the tower is full by then)
  local b0, b1, b5 = row_at(t, bb.from), row_at(t, bb.to), row_at(t, bb.to - 5)
  local bbStatus = {}
  for _, r in ipairs(t.minutes) do if r.minute > bb.to - 5 and r.minute <= bb.to then for k, v in pairs(r.status) do bbStatus[k] = (bbStatus[k] or 0) + v end end end
  local bbAdded = (b1.delivered - b5.delivered) + (b1.towerOutput + b1.chamberFruit) - (b5.towerOutput + b5.chamberFruit)
  -- recovery
  local recMinutes = per_minute(t, rec.from, rec.to, 'delivered')
  local recFirst = first_at(recMinutes, P.targetFloorPerMinute)
  -- seed cut
  local c0, c1 = row_at(t, cut.from), row_at(t, cut.to)
  local cutDelivered = (c1.delivered - c0.delivered) / (cut.to - cut.from)
  local cutHarvested = (c1.delivered - c0.delivered) + (c1.chamberFruit + c1.towerOutput) - (c0.chamberFruit + c0.towerOutput)
  local cutMaxTrees, cutMinTrees, cutMaxSeeds = 0, 1e9, 0
  for _, r in ipairs(t.minutes) do if r.minute >= cut.from and r.minute <= cut.to then cutMaxTrees = math.max(cutMaxTrees, r.trees); cutMinTrees = math.min(cutMinTrees, r.trees); cutMaxSeeds = math.max(cutMaxSeeds, r.towerSeeds + r.chestSeeds) end end
  -- reseed
  local reseedTrees = row_at(t, res.to).trees
  local resRate = rate(t, res.to - 4, res.to, 'delivered')
  local resBelow = 0
  for _, v in ipairs(per_minute(t, res.from, res.to, 'delivered')) do if v < P.targetFloorPerMinute then resBelow = resBelow + 1 end end
  -- power
  local o0, o1 = row_at(t, off.from), row_at(t, off.to)
  local onMinutes = per_minute(t, on.from, on.to, 'delivered')
  local onFirst = first_at(onMinutes, P.targetFloorPerMinute)
  local onRate = rate(t, on.from + 4, on.to, 'delivered')
  -- fruit accounting over the whole run
  local lastRow = row_at(t, ph.longrelease.to)
  local produced, acc = lastRow.produced, accounted(lastRow)
  report.measured = {
    capacity = {fruitPerMinute = capRate, perChamber = {rate(t, cap.measureFrom, cap.to, 'deliveredYP1'), rate(t, cap.measureFrom, cap.to, 'deliveredYP2')}, harvestsPerMinute = capRate / M.fruitPerHarvest, maxTreesStanding = t.maxTrees, treesAtEnd = row_at(t, cap.to).trees, seedsReturnedPerMinute = rate(t, cap.measureFrom, cap.to, 'credited'), window = {cap.measureFrom, cap.to}},
    target = {demandPerMinute = P.targetFruitPerMinute, deliveredPerMinute = tgtRate, perChamber = {rate(t, tgt.measureFrom, tgt.to, 'deliveredYP1'), rate(t, tgt.measureFrom, tgt.to, 'deliveredYP2')}, starvedFraction = tgtStarved, harvestsPerMinute = harvestsPerMin, seedsReturnedPerMinute = returnedPerMin, seedsPlantedPerMinuteNeeded = harvestsPerMin, minSeedStock = minStock, minChestSeeds = t.minChest, seedStockAtStart = f.towerSeeds + f.chestSeeds, seedStockAtEnd = l.towerSeeds + l.chestSeeds, robotTripsPerMinute = (l.robotTrips - f.robotTrips) / (tgt.to - tgt.measureFrom), seedsCarriedPerMinute = (l.seedsSent - f.seedsSent) / (tgt.to - tgt.measureFrom), minTrees = minTrees, maxTrees = maxTreesTarget, minMatureTrees = minMature, window = {tgt.measureFrom, tgt.to}},
    halfblock = {yp1DeliveredWhileBlocked = h1.deliveredYP1 - h0.deliveredYP1, yp2DeliveredPerMinute = hbRate, yp2PerMinute = hbPer, yp1HeldAtEnd = h1.yp1Fruit, towerOutputAtEnd = h1.towerOutput, treesBefore = h0.trees, treesAtEnd = h1.trees, window = {hb.from, hb.to}, measureFrom = hb.measureFrom},
    bothblock = {deliveredWhileBlocked = b1.delivered - b0.delivered, towerOutputAtEnd = b1.towerOutput, yp1HeldAtEnd = b1.yp1Fruit, yp2HeldAtEnd = b1.yp2Fruit, fruitAddedInLastFiveMinutes = bbAdded, statusCountsLastFiveMinutes = bbStatus, treesBefore = b0.trees, treesAtEnd = b1.trees, window = {bb.from, bb.to}},
    recovery = {perMinute = recMinutes, firstMinuteAtDemand = recFirst, window = {rec.from, rec.to}},
    seedcut = {deliveredPerMinute = cutDelivered, treesMax = cutMaxTrees, treesMin = cutMinTrees, treesAtStart = c0.trees, treesAtEnd = c1.trees, fruitHarvested = cutHarvested, treesHarvestedEquivalent = cutHarvested / M.fruitPerHarvest, seedsInStockMax = cutMaxSeeds, seedStockAtEnd = c1.towerSeeds + c1.chestSeeds, window = {cut.from, cut.to}},
    reseed = {treesAtEnd = reseedTrees, deliveredPerMinuteLastFour = resRate, minutesBelowFloor = resBelow, seedStockAtEnd = row_at(t, res.to).towerSeeds + row_at(t, res.to).chestSeeds, window = {res.from, res.to}},
    poweroff = {deliveredWhileOff = o1.delivered - o0.delivered, treesBefore = o0.trees, treesAtEnd = o1.trees, window = {off.from, off.to}},
    poweron = {perMinute = onMinutes, firstMinuteAtDemand = onFirst, deliveredPerMinuteAfterSettle = onRate, treesAtEnd = row_at(t, on.to).trees, window = {on.from, on.to}},
    power = {capacityKW = avg_kw(row_at(t, cap.measureFrom), row_at(t, cap.to), (cap.to - cap.measureFrom) * 60), targetKW = avg_kw(row_at(t, tgt.measureFrom), row_at(t, tgt.to), (tgt.to - tgt.measureFrom) * 60), blockedKW = avg_kw(row_at(t, bb.from + 1), row_at(t, bb.to), (bb.to - bb.from - 1) * 60)},
    accounting = {fruitProducedByTower = produced, fruitAccountedFor = acc, difference = produced - acc, delivered = lastRow.delivered, inTowerOutput = lastRow.towerOutput, inChambers = lastRow.chamberFruit, spoilage = lastRow.towerSpoilage + lastRow.spoilChest + lastRow.sunk},
  }
  record(t, 'target run: the chambers receive at least the floor (66 a minute) of the 68.5 demanded', tgtRate >= P.targetFloorPerMinute, {delivered = tgtRate})
  record(t, 'target run: the consumers are starved for at most the allowed fraction of the time', tgtStarved <= P.starvedMax, {starved = tgtStarved})
  record(t, 'target run: the seeds arrive and the requester chest RQ-S never holds fewer than 20', t.minChest >= P.minSeedStock, {minChest = t.minChest, trips = t.robotTrips, seeds = t.seedsSent})
  record(t, 'target run: the seed stock (tower plus chest) never falls below 20 with seeds returned only as the recipe returns them', minStock >= P.minSeedStock, {min = minStock})
  record(t, 'target run: seeds planted keep up with the seeds returned and the stock does not run down', (l.towerSeeds + l.chestSeeds) >= P.minSeedStock, {start = f.towerSeeds + f.chestSeeds, ['end'] = l.towerSeeds + l.chestSeeds})
  record(t, 'target run: at least the 6.9 trees the target needs stood at every sample', minTrees >= M.treesNeeded, {min = minTrees, needed = M.treesNeeded})
  local y1, y2 = rate(t, tgt.measureFrom, tgt.to, 'deliveredYP1'), rate(t, tgt.measureFrom, tgt.to, 'deliveredYP2')
  record(t, 'target run: both chamber inserters carried fruit (each chamber got at least 30 a minute of the 34.25 asked)', y1 >= 30 and y2 >= 30, {yp1 = y1, yp2 = y2})
  record(t, 'capacity run: the measured ceiling is reported (expected about 150 a minute) and is at least the 100 a minute the allowed maximum needs', capRate >= M.allowedMax, {capacity = capRate})
  record(t, 'YP1 blocked: YP1 takes nothing, the YP2 inserter still moves the fruit (at least the 66 floor a minute) and no tree is lost', (h1.deliveredYP1 - h0.deliveredYP1) == 0 and hbRate >= P.targetFloorPerMinute and h1.trees >= h0.trees - 1, {yp1 = h1.deliveredYP1 - h0.deliveredYP1, yp2PerMinute = hbRate, before = h0.trees, after = h1.trees})
  record(t, 'both blocked: nothing is taken, the tower stalls (its output stays full, no tree lost)', (b1.delivered - b0.delivered) == 0 and b1.towerOutput > 0 and b1.trees >= b0.trees - 1, {towerOutput = b1.towerOutput, yp1 = b1.yp1Fruit, yp2 = b1.yp2Fruit, before = b0.trees, after = b1.trees})
  record(t, 'both blocked: in the last five minutes the tower adds at most one harvest of fruit (it waits, nothing is lost)', bbAdded <= M.fruitPerHarvest, {fruitAdded = bbAdded, status = bbStatus})
  record(t, 'both blocked: recovery to the demand within 6 minutes of release', recFirst ~= nil and recFirst <= 6, {first = recFirst, perMinute = recMinutes})
  record(t, 'seed supply cut: planting stops (stock empty, no tree added) and standing trees survive: the trees gone are exactly the trees harvested, to within one', c1.towerSeeds + c1.chestSeeds <= 1 and cutMaxTrees <= c0.trees + 1 and math.abs((c0.trees - c1.trees) - cutHarvested / M.fruitPerHarvest) <= 1.5, {start = c0.trees, max = cutMaxTrees, min = cutMinTrees, ['end'] = c1.trees, harvestedTreesEquivalent = cutHarvested / M.fruitPerHarvest, seedsAtEnd = c1.towerSeeds + c1.chestSeeds})
  record(t, 'seed supply cut: harvesting continues (fruit is delivered at the demand while trees stand)', cutDelivered >= P.targetFloorPerMinute * 0.5 and cutDelivered > 0, {delivered = cutDelivered})
  record(t, 'seeds back: planting resumes (trees stand again) and over the last four minutes the chambers receive the demand again', resRate >= P.targetFloorPerMinute and reseedTrees > cutMinTrees + 5, {delivered = resRate, treesAtEnd = reseedTrees, treesMinDuringCut = cutMinTrees, minutesBelowFloor = resBelow})
  record(t, 'power cut of 2 minutes: no tree lost', o1.trees >= o0.trees - 1, {before = o0.trees, after = o1.trees, delivered = o1.delivered - o0.delivered})
  record(t, 'power restored: the chambers receive the demand within 6 minutes', onFirst ~= nil and onFirst <= 6 and onRate >= P.targetFloorPerMinute, {first = onFirst, perMinute = onMinutes, rate = onRate})
  record(t, 'every electric entity of the blueprint was powered at every sample outside the power cut', t.unpowered == 0, {unpowered = t.unpowered})
  local lb, lr = ph.longblock, ph.longrelease
  local lb0, lb1, lr1 = row_at(t, lb.from), row_at(t, lb.to), row_at(t, lr.to)
  local lrMinutes = per_minute(t, lr.from, lr.to, 'delivered')
  local lrFirst = first_at(lrMinutes, P.targetFloorPerMinute)
  local firstChest = nil
  for _, r in ipairs(t.minutes) do if r.spoilChest > 0 then firstChest = r.minute; break end end
  report.measured.spoilage = {inChestAtEnd = lr1.spoilChest, inTowerAtEnd = lr1.towerSpoilage, firstMinuteInChest = firstChest, towerOutputAtEndOfLongBlock = lb1.towerOutput, towerSpoilageAtEndOfLongBlock = lb1.towerSpoilage, chestAtEndOfLongBlock = lb1.spoilChest, spoiledInChambersAndRemoved = lr1.sunk, spoilageFoundInChamberOutput = t.sunkFromOutput or 0, firstMinuteInChamber = (function() for _, r in ipairs(t.minutes) do if r.sunk > 0 then return r.minute end end return nil end)(), spoiledInChambersAtEndOfLongBlock = lb1.sunk}
  report.measured.longblock = {minutes = lb.to - lb.from, deliveredWhileBlocked = lb1.delivered - lb0.delivered, treesBefore = lb0.trees, treesAtEnd = lb1.trees, releasePerMinute = lrMinutes, firstMinuteAtDemand = lrFirst, treesAtReleaseEnd = lr1.trees, window = {lb.from, lb.to}, releaseWindow = {lr.from, lr.to}}
  record(t, 'long block (66 minutes, longer than the fruit lives): the stack that spoils in the tower leaves by the spoilage inserter into the passive provider chest and the tower is not jammed', lr1.spoilChest > 0 and lr1.towerSpoilage <= 1 and lrFirst ~= nil and lrFirst <= 6, {chest = lr1.spoilChest, tower = lr1.towerSpoilage, firstMinuteAtDemand = lrFirst, inChambers = lr1.sunk})
  record(t, 'long block: no tree lost while blocked', lb1.trees >= lb0.trees - 1, {before = lb0.trees, after = lb1.trees})
  record(t, 'no tree stands off the natural soil', t.treeProblems == 0, {problems = t.treeProblems})
  record(t, 'the chambers received only yumako and its spoilage', t.foreign == 0, {foreign = t.foreign, names = t.foreignNames})
  record(t, 'no fruit lost: every fruit the tower made is in a chamber, in the tower output, delivered or spoilage (difference within one harvest, 50)', produced >= 0 and math.abs(produced - acc) <= M.fruitPerHarvest, {produced = produced, accounted = acc})
  report.failures = t.failures; report.checks = t.checks
  report.passed = #t.failures == 0
  helpers.write_file('agri6-01/native-report.json', helpers.table_to_json(report), false)
  log('AGRI6-01-DONE ' .. tostring(report.passed))
end

-- per-chamber demand (fruit a minute) by phase; nil means unlimited
local function demand(mode, k)
  if mode == 'capacity' then return nil end
  if mode == 'bothblock' or mode == 'longblock' then return 0 end
  if mode == 'halfblock' then return k == 1 and 0 or P.targetFruitPerMinute end
  return P.targetFruitPerMinute / 2
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.t
  if not t or t.done then return end
  local tick = event.tick - t.tick0
  local ph = P.phases
  local minute = tick / MIN
  local mode = 'capacity'
  for _, name in ipairs({'target', 'halfblock', 'bothblock', 'recovery', 'seedcut', 'reseed', 'poweroff', 'poweron', 'longblock', 'longrelease'}) do if minute >= ph[name].from then mode = name end end
  if tick % MIN == 0 and tick > 0 then -- the sample belongs to the minute that has just ended, before any phase change of this tick
    snapshot(t, tick / MIN)
    if tick / MIN >= ph.longrelease.to then t.done = true; finish(t); return end
  end
  if mode ~= t.mode then
    t.mode = mode
    t.credit = {0, 0}
    if mode == 'seedcut' then -- stock gone: RQ-S, the tower's input, the provider chests and the robots' load emptied, nothing returns
      seed_inventory(t).clear(); t.chest.get_inventory(defines.inventory.chest).clear(); t.flight = {}
      t.s[1].get_inventory(defines.inventory.chest).clear(); t.s[2].get_inventory(defines.inventory.chest).clear(); t.seedCredit = 0
    elseif mode == 'reseed' then -- the network brings a fresh bootstrap stock again
      t.chest.get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = M.seedsChest}
    elseif mode == 'poweroff' then
      t.power.power_production = 0; t.power.energy = 0
    elseif mode == 'poweron' then
      t.power.power_production = P.externalPowerWatts; t.power.energy = P.externalPowerWatts
    end
  end
  -- robots: seeds that were returned sit in S1 or S2; every second a bot takes up to 3 of them to RQ-S when RQ-S holds fewer than the request (stock plus load)
  if mode ~= 'seedcut' and tick % 60 == 0 then
    local inflight = 0
    for _, fl in ipairs(t.flight) do inflight = inflight + fl.count end
    local want = M.seedsChest - chest_seeds(t) - inflight
    for k = 1, 2 do
      if want > 0 then
        local inv = t.s[k].get_inventory(defines.inventory.chest)
        local take = math.min(3, want, inv.get_item_count('yumako-seed'))
        if take > 0 then
          inv.remove{name = 'yumako-seed', count = take}
          local trip = (k == 1 and M.tripSeconds.S1 or M.tripSeconds.S2)
          t.flight[#t.flight + 1] = {arrive = tick + math.floor(trip * 60 / 2), count = take} -- half the trip (one way, plus the pick-up handling) before the seeds land
          want = want - take; t.robotTrips = t.robotTrips + 1; t.seedsSent = t.seedsSent + take
        end
      end
    end
  end
  for k = #t.flight, 1, -1 do
    local fl = t.flight[k]
    if tick >= fl.arrive then t.chest.get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = fl.count}; table.remove(t.flight, k) end
  end
  -- the consumers: each chamber's ingredient slot is drained at its demand
  local got = 0
  sink_spoilage(t)
  for k = 1, 2 do
    local inv = input_of(t.chambers[k])
    local d = demand(mode, k)
    if d == nil then
      local c = inv.get_item_count('yumako')
      if c > 0 then inv.remove{name = 'yumako', count = c}; got = got + c; t.deliveredBy[k] = t.deliveredBy[k] + c; if mode ~= 'seedcut' then t.seedCredit = t.seedCredit + c * M.seedChancePerFruitWithChamber; t.credited = t.credited + c * M.seedChancePerFruitWithChamber end end
    elseif d > 0 then
      t.credit[k] = t.credit[k] + d / MIN
      while t.credit[k] >= 1 do
        if inv.get_item_count('yumako') < 1 then t.starved = t.starved + 1; break end
        inv.remove{name = 'yumako', count = 1}; got = got + 1; t.deliveredBy[k] = t.deliveredBy[k] + 1; t.credit[k] = t.credit[k] - 1
        if mode ~= 'seedcut' then t.seedCredit = t.seedCredit + M.seedChancePerFruitWithChamber; t.credited = t.credited + M.seedChancePerFruitWithChamber end
      end
      if t.credit[k] > 3 then t.credit[k] = 3 end
    end
  end
  if got > 0 then t.delivered = t.delivered + got end
  -- a returned seed lands in S1 or S2 (the chamber's seed output into its provider chest, brief 2)
  while t.seedCredit >= 1 and mode ~= 'seedcut' do
    t.s[t.sNext].get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = 1}
    t.sNext = 3 - t.sNext; t.seedCredit = t.seedCredit - 1; t.returned = t.returned + 1
  end
  if tick == 120 then check_inserters(t) end
  if tick % 60 == 0 then
    local s = t.names[t.tower.status] or tostring(t.tower.status)
    t.statusCounts[s] = (t.statusCounts[s] or 0) + 1
    if tick > 600 and mode ~= 'poweroff' and not (mode == 'poweron' and tick - ph.poweron.from * MIN < 300) then
      for _, num in ipairs(M.electric) do local st = t.entities[num].status; if st == defines.entity_status.no_power or st == defines.entity_status.low_power then t.unpowered = t.unpowered + 1 end end
    end
    if mode ~= 'seedcut' and tick > ph.target.measureFrom * MIN then
      t.minStock = math.min(t.minStock, tower_seeds(t) + chest_seeds(t))
      if minute < ph.target.to then t.minChest = math.min(t.minChest, chest_seeds(t)) end
    end
  end
  if tick % 600 == 0 then
    for _, c in ipairs(t.chambers) do for _, item in pairs(input_of(c).get_contents()) do if item.name ~= 'yumako' and item.name ~= 'spoilage' then t.foreign = t.foreign + 1; t.foreignNames = t.foreignNames or {}; t.foreignNames[item.name] = (t.foreignNames[item.name] or 0) + 1 end end end
    for _, tree in pairs(t.surface.find_entities_filtered{name = 'yumako-tree'}) do
      if t.surface.get_tile(tree.position.x, tree.position.y).name ~= 'natural-yumako-soil' then t.treeProblems = t.treeProblems + 1 end
    end
  end
end)
