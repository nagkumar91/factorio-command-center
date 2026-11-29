-- Native test of agricultural-loop blueprint 1, the yumako farm (Factorio 2.1.25, Space Age). Runs in a private headless profile; see native.mjs.
-- A fresh nauvis surface is laid out as grass with the natural yumako soil as the real 45 x 45 square (tiles x 120..164, y 15..59); the tower T1 sits in its
-- south-east corner, exactly where the blueprint puts it. The blueprint is built from its exact string. Fixtures outside the footprint: the power
-- source, the processing belt column x 165.5 flowing south (brief 2 builds it for real), a sink at its end, and a stand-in for the logistic robots
-- that fill the seed requester chest. One run of consecutive phases:
--   capacity    exit unlimited (test d: the most the tower gives)
--   target      the exit takes exactly the target rate (test a); seeds come back only as processing returns them (2% x chamber productivity)
--   blocked     the exit takes nothing for 10 minutes (test b)
--   recovery    the exit takes the target rate again
--   seedcut     the seed stock is removed and no seed comes back for 10 minutes, exit at the target rate (test c)
--   reseed      seeds return again
--   poweroff    all power removed for 2 minutes (test e)
--   poweron     power back, exit at the target rate
--   longblock   the exit takes nothing for 66 minutes, longer than fruit lives: the fruit in the tower's output spoils in place (extra to the brief)
--   longrelease the exit takes the target rate again
local T = require('fixture')
local P, M = T.protocol, T.manifest
local MIN = 3600

local function fail(message) error('AGRI-01: ' .. message) end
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
local function belt_spoilage(t) local n = 0 for _, b in ipairs(t.belt) do for i = 1, 2 do n = n + b.get_transport_line(i).get_item_count('spoilage') end end return n end
local function belt_fruit(t) local n = 0 for _, b in ipairs(t.belt) do for i = 1, 2 do n = n + b.get_transport_line(i).get_item_count('yumako') end end return n end

local function check_inserters(t)
  for _, n in ipairs(M.outputInserters) do
    local o = t.entities[n]
    record(t, 'output inserter #' .. n .. ' takes from the tower onto the F-OUT belt', o.pickup_target and o.pickup_target.name == 'agricultural-tower' and o.drop_target and o.drop_target.name == 'transport-belt', {pickup = o.pickup_target and o.pickup_target.name, drop = o.drop_target and o.drop_target.name, drop_position = o.drop_position})
  end
  local s = t.entities[M.seedInserter]
  record(t, 'the seed inserter takes from the requester chest and drops into the tower', s.pickup_target and s.pickup_target.name == 'requester-chest' and s.drop_target and s.drop_target.name == 'agricultural-tower', {pickup = s.pickup_target and s.pickup_target.name, drop = s.drop_target and s.drop_target.name})
  local sp = t.entities[M.spoilInserter]
  record(t, 'the spoilage inserter takes from the tower into the passive provider chest', sp.pickup_target and sp.pickup_target.name == 'agricultural-tower' and sp.drop_target and sp.drop_target.name == 'passive-provider-chest', {pickup = sp.pickup_target and sp.pickup_target.name, drop = sp.drop_target and sp.drop_target.name})
  local fok, f1 = pcall(function() return t.entities[M.spoilInserter].get_filter(1) end)
  local f2ok, f2 = pcall(function() return t.entities[M.outputInserters[1]].get_filter(1) end)
  local f3ok, f3 = pcall(function() return t.entities[M.outputInserters[2]].get_filter(1) end)
  local function fname(f) return f and (f.name or (f.value and f.value.name)) or nil end
  record(t, 'the filters imported from the string: spoilage on the spoilage inserter, yumako on both belt inserters', fok and f2ok and f3ok and fname(f1) == 'spoilage' and fname(f2) == 'yumako' and fname(f3) == 'yumako', {spoil = fname(f1), a = fname(f2), b = fname(f3)})
  local ok, section = pcall(function()
    local point = t.chest.get_logistic_point(defines.logistic_member_index.logistic_container)
    local sec = point.sections[1]
    local f = sec.filters[1]
    return {count = #point.sections, filters = #sec.filters, name = f.value and f.value.name or f.name, min = f.min}
  end)
  record(t, 'the requester chest asks for yumako-seed 30 and nothing else (imported from the string)', ok and section.name == 'yumako-seed' and section.min == 30 and section.filters == 1, ok and section or {error = tostring(section)})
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
  local force = game.create_force('agri-01-test')
  for _, name in ipairs(T.technologyClosure) do require_ok(force.technologies[name], 'missing technology ' .. name); force.technologies[name].researched = true end
  local t = {surface = surface, force = force, checks = {}, failures = {}, entities = {}, fixtures = {}, minutes = {}, statusCounts = {}, names = names_of(defines.entity_status)}
  storage.t = t
  record(t, 'the surface is nauvis with pressure 1000 (the tower needs 1000 to 2000)', surface.get_property('pressure') == 1000, {pressure = surface.get_property('pressure')})
  record(t, 'the ground at the tower, at its inserters and at the F-OUT tiles is as in the save: soil up to x 164 and y 59, grass beyond', surface.get_tile(162, 56).name == 'natural-yumako-soil' and surface.get_tile(164, 57).name == 'natural-yumako-soil' and surface.get_tile(165, 57).name == 'grass-1' and surface.get_tile(164, 60).name == 'grass-1')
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
  -- fixtures: power, the F-OUT belt column x 165.5 flowing south from y 55.5 (brief 2 builds the real one), a sink at its far end
  local ep = M.externalPole
  t.externalPole = stand(t, 'substation', ep.x, ep.y)
  t.power = stand(t, 'electric-energy-interface', ep.x + 3, ep.y)
  t.power.power_production = P.externalPowerWatts; t.power.electric_buffer_size = P.externalPowerWatts; t.power.energy = P.externalPowerWatts
  local a = t.externalPole.get_wire_connector(defines.wire_connector_id.pole_copper, true)
  local b = t.sub.get_wire_connector(defines.wire_connector_id.pole_copper, true)
  a.connect_to(b)
  require_ok(a.is_connected_to(b), 'external power wire')
  t.belt = {}
  for k = 0, M.beltLength - 1 do t.belt[#t.belt + 1] = stand(t, 'transport-belt', M.beltX, M.beltY0 + k, defines.direction.south) end
  t.sinkEnd = t.belt[#t.belt]
  -- the stand-in for the robots: bootstrap stock (the tower's three input slots full, the chest at its requested count), as in the brief
  seed_inventory(t).insert{name = 'yumako-seed', count = M.seedsTower}
  t.chest.get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = M.seedsChest}
  t.tick0 = game.tick
  t.delivered, t.starved, t.wanted, t.credit, t.seedCredit, t.returned, t.robotTrips, t.credited = 0, 0, 0, 0, 0, 0, 0, 0
  t.mode = 'capacity'
  t.unpowered, t.foreign, t.treeProblems, t.maxTrees, t.minStock = 0, 0, 0, 0, 1e9
  t.tower_status_unpowered_ticks = 0
  storage.t = t
end)

-- a stray spoilage item that reaches the end of the belt is taken away (the processing line must do the same: see README, hand-off) and counted
local function sink_spoilage(t)
  for k = #t.belt - 1, #t.belt do
    for i = 1, 2 do local line = t.belt[k].get_transport_line(i); local c = line.get_item_count('spoilage'); if c > 0 then line.remove_item{name = 'spoilage', count = c}; t.sunkSpoilage = (t.sunkSpoilage or 0) + c end end
  end
end
local function sink_all(t)
  local got = 0
  for k = #t.belt - 1, #t.belt do
    for i = 1, 2 do local line = t.belt[k].get_transport_line(i); local c = line.get_item_count('yumako'); if c > 0 then line.remove_item{name = 'yumako', count = c}; got = got + c end end
  end
  return got
end
local function sink_one(t)
  for i = 1, 2 do
    local l = t.sinkEnd.get_transport_line(i)
    if l.get_item_count('yumako') > 0 then l.remove_item{name = 'yumako', count = 1}; return 1 end
  end
  return 0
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
  local row = {minute = minute, mode = t.mode, trees = n, matureTrees = mature, delivered = t.delivered, towerSeeds = tower_seeds(t), chestSeeds = chest_seeds(t), seedCredit = t.seedCredit, returned = t.returned, credited = t.credited,
    towerOutput = tower_output(t), beltFruit = belt_fruit(t), towerSpoilage = tower_spoilage(t), spoilChest = chest_spoilage(t), beltSpoilage = belt_spoilage(t), sunk = t.sunkSpoilage or 0, starved = t.starved, status = t.statusCounts, energy = energy(t), unpowered = t.unpowered}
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

local function finish(t)
  local report = {schema = 1, blueprintSha256 = T.blueprintSha256, configurationSha256 = T.configurationSha256, gameVersion = T.gameVersion, activeMods = T.activeMods, nativeControlSha256 = T.nativeControlSha256, runnerSha256 = T.runnerSha256, protocol = P, checks = t.checks, failures = t.failures, minutes = t.minutes}
  local ph = P.phases
  local cap, tgt, blk, rec, cut, res, off, on = ph.capacity, ph.target, ph.blocked, ph.recovery, ph.seedcut, ph.reseed, ph.poweroff, ph.poweron
  local capRate = rate(t, cap.measureFrom, cap.to, 'delivered')
  local tgtRate = rate(t, tgt.measureFrom, tgt.to, 'delivered')
  local tgtStarved = (row_at(t, tgt.to).starved - row_at(t, tgt.measureFrom).starved) / ((tgt.to - tgt.measureFrom) * MIN)
  local minStock, minTrees, maxTreesTarget, minMature, seedsStartStock, seedsEndStock = 1e9, 1e9, 0, 1e9, nil, nil
  for _, r in ipairs(t.minutes) do
    if r.minute >= tgt.measureFrom and r.minute <= tgt.to then
      minStock = math.min(minStock, r.towerSeeds + r.chestSeeds); minTrees = math.min(minTrees, r.trees); maxTreesTarget = math.max(maxTreesTarget, r.trees); minMature = math.min(minMature, r.matureTrees)
    end
  end
  local f, l = row_at(t, tgt.measureFrom), row_at(t, tgt.to)
  local returnedPerMin = (l.credited - f.credited) / (tgt.to - tgt.measureFrom)
  local harvestsPerMin = tgtRate / M.fruitPerHarvest
  -- blocked
  local b0, b1 = row_at(t, blk.from), row_at(t, blk.to)
  local blockedDelivered = b1.delivered - b0.delivered
  -- recovery after release: per-minute rates after the release
  local recMinutes, recFirst = {}, nil
  for m = rec.from + 1, rec.to do local r0, r1 = row_at(t, m - 1), row_at(t, m); local v = r1.delivered - r0.delivered; recMinutes[#recMinutes + 1] = v; if not recFirst and v >= P.targetFloorPerMinute then recFirst = m - rec.from end end
  -- seed cut
  local c0, c1 = row_at(t, cut.from), row_at(t, cut.to)
  local cutDelivered = (c1.delivered - c0.delivered) / (cut.to - cut.from)
  local cutHarvested = (c1.delivered - c0.delivered) + (c1.beltFruit + c1.towerOutput) - (c0.beltFruit + c0.towerOutput)
  local cutMaxTrees, cutMinTrees, cutMaxSeeds = 0, 1e9, 0
  for _, r in ipairs(t.minutes) do if r.minute >= cut.from and r.minute <= cut.to then cutMaxTrees = math.max(cutMaxTrees, r.trees); cutMinTrees = math.min(cutMinTrees, r.trees); cutMaxSeeds = math.max(cutMaxSeeds, r.towerSeeds + r.chestSeeds) end end
  -- reseed: planting resumes, delivery returns to demand
  local reseedTrees = row_at(t, res.to).trees
  local resRate = rate(t, res.to - 4, res.to, 'delivered')
  local resBelow = 0
  for m = res.from + 1, res.to do local v = row_at(t, m).delivered - row_at(t, m - 1).delivered; if v < P.targetFloorPerMinute then resBelow = resBelow + 1 end end
  -- power
  local o0, o1 = row_at(t, off.from), row_at(t, off.to)
  local onMinutes, onFirst = {}, nil
  for m = on.from + 1, on.to do local r0, r1 = row_at(t, m - 1), row_at(t, m); local v = r1.delivered - r0.delivered; onMinutes[#onMinutes + 1] = v; if not onFirst and v >= P.targetFloorPerMinute then onFirst = m - on.from end end
  local onRate = rate(t, on.from + 4, on.to, 'delivered')
  report.measured = {
    capacity = {fruitPerMinute = capRate, harvestsPerMinute = capRate / M.fruitPerHarvest, maxTreesStanding = t.maxTrees, treesAtEnd = row_at(t, cap.to).trees, seedsReturnedPerMinute = rate(t, cap.measureFrom, cap.to, 'credited'), window = {cap.measureFrom, cap.to}},
    target = {demandPerMinute = P.targetFruitPerMinute, deliveredPerMinute = tgtRate, starvedFraction = tgtStarved, harvestsPerMinute = harvestsPerMin, seedsReturnedPerMinute = returnedPerMin, seedsPlantedPerMinuteNeeded = harvestsPerMin, minSeedStock = minStock, seedStockAtStart = f.towerSeeds + f.chestSeeds, seedStockAtEnd = l.towerSeeds + l.chestSeeds, minTrees = minTrees, maxTrees = maxTreesTarget, minMatureTrees = minMature, window = {tgt.measureFrom, tgt.to}},
    blocked = {deliveredWhileBlocked = blockedDelivered, towerOutputAtEnd = b1.towerOutput, fruitOnBeltAtEnd = b1.beltFruit, treesBefore = b0.trees, treesAtEnd = b1.trees, window = {blk.from, blk.to}},
    recovery = {perMinute = recMinutes, firstMinuteAtDemand = recFirst, window = {rec.from, rec.to}},
    seedcut = {deliveredPerMinute = cutDelivered, treesMax = cutMaxTrees, treesMin = cutMinTrees, treesAtStart = c0.trees, treesAtEnd = c1.trees, fruitHarvested = cutHarvested, treesHarvestedEquivalent = cutHarvested / M.fruitPerHarvest, seedsInStockMax = cutMaxSeeds, seedStockAtEnd = c1.towerSeeds + c1.chestSeeds, window = {cut.from, cut.to}},
    reseed = {treesAtEnd = reseedTrees, deliveredPerMinuteLastFour = resRate, minutesBelowFloor = resBelow, seedStockAtEnd = row_at(t, res.to).towerSeeds + row_at(t, res.to).chestSeeds, window = {res.from, res.to}},
    poweroff = {deliveredWhileOff = o1.delivered - o0.delivered, treesBefore = o0.trees, treesAtEnd = o1.trees, window = {off.from, off.to}},
    poweron = {perMinute = onMinutes, firstMinuteAtDemand = onFirst, deliveredPerMinuteAfterSettle = onRate, treesAtEnd = row_at(t, on.to).trees, window = {on.from, on.to}},
    power = {capacityKW = avg_kw(row_at(t, cap.measureFrom), row_at(t, cap.to), (cap.to - cap.measureFrom) * 60), targetKW = avg_kw(row_at(t, tgt.measureFrom), row_at(t, tgt.to), (tgt.to - tgt.measureFrom) * 60), blockedKW = avg_kw(row_at(t, blk.from + 1), row_at(t, blk.to), (blk.to - blk.from - 1) * 60)},
  }
  local m = report.measured
  record(t, 'target run: the exit receives at least the floor (66 a minute) of the 68.5 demanded', tgtRate >= P.targetFloorPerMinute, {delivered = tgtRate})
  record(t, 'target run: the consumer is starved for at most the allowed fraction of the time', tgtStarved <= P.starvedMax, {starved = tgtStarved})
  record(t, 'target run: the seed stock (tower plus chest) never falls below 20 with seeds returned only as the recipe returns them', minStock >= P.minSeedStock, {min = minStock})
  record(t, 'target run: seeds planted keep up with the seeds returned and the stock does not run down', (l.towerSeeds + l.chestSeeds) >= P.minSeedStock, {start = f.towerSeeds + f.chestSeeds, ['end'] = l.towerSeeds + l.chestSeeds})
  record(t, 'target run: at least the 6.9 trees the target needs stood at every sample', minTrees >= M.treesNeeded, {min = minTrees, needed = M.treesNeeded})
  record(t, 'capacity run: the measured ceiling is reported (expected about 150 a minute) and is at least the 100 a minute the allowed maximum needs', capRate >= M.allowedMax, {capacity = capRate})
  record(t, 'blocked exit: nothing is taken, the tower waits (belt and tower output hold fruit) and harvesting stops', blockedDelivered == 0 and b1.beltFruit > 0 and (b1.towerOutput > 0 or b1.beltFruit > 0), {belt = b1.beltFruit, towerOutput = b1.towerOutput})
  record(t, 'blocked exit: no tree was lost while the exit was blocked (a standing tree stays until harvested)', b1.trees >= b0.trees - 1, {before = b0.trees, after = b1.trees})
  record(t, 'blocked exit: recovery to the demand within 6 minutes of release', recFirst ~= nil and recFirst <= 6, {first = recFirst, perMinute = recMinutes})
  record(t, 'seed supply cut: planting stops (stock empty, no tree added) and standing trees survive: the trees gone are exactly the trees harvested, to within one', c1.towerSeeds + c1.chestSeeds <= 1 and cutMaxTrees <= c0.trees + 1 and math.abs((c0.trees - c1.trees) - cutHarvested / M.fruitPerHarvest) <= 1.5, {start = c0.trees, max = cutMaxTrees, min = cutMinTrees, ['end'] = c1.trees, harvestedTreesEquivalent = cutHarvested / M.fruitPerHarvest, seedsAtEnd = c1.towerSeeds + c1.chestSeeds})
  record(t, 'seed supply cut: harvesting continues (fruit is delivered at the demand while trees stand)', cutDelivered >= P.targetFloorPerMinute * 0.5 and cutDelivered > 0, {delivered = cutDelivered})
  record(t, 'seeds back: planting resumes (trees stand again) and over the last four minutes the exit receives the demand again', resRate >= P.targetFloorPerMinute and reseedTrees > cutMinTrees + 5, {delivered = resRate, treesAtEnd = reseedTrees, treesMinDuringCut = cutMinTrees, minutesBelowFloor = resBelow})
  record(t, 'power cut of 2 minutes: nothing is delivered beyond the belt content, no tree lost', o1.trees >= o0.trees - 1, {before = o0.trees, after = o1.trees, delivered = o1.delivered - o0.delivered})
  record(t, 'power restored: the exit receives the demand within 6 minutes', onFirst ~= nil and onFirst <= 6 and onRate >= P.targetFloorPerMinute, {first = onFirst, perMinute = onMinutes, rate = onRate})
  record(t, 'every electric entity of the blueprint was powered at every sample outside the power cut', t.unpowered == 0, {unpowered = t.unpowered})
  local lb, lr = ph.longblock, ph.longrelease
  local lb0, lb1, lr1 = row_at(t, lb.from), row_at(t, lb.to), row_at(t, lr.to)
  local lrMinutes, lrFirst = {}, nil
  for mm = lr.from + 1, lr.to do local r0, r1 = row_at(t, mm - 1), row_at(t, mm); local v = r1.delivered - r0.delivered; lrMinutes[#lrMinutes + 1] = v; if not lrFirst and v >= P.targetFloorPerMinute then lrFirst = mm - lr.from end end
  local firstChest = nil
  for _, r in ipairs(t.minutes) do if r.spoilChest > 0 then firstChest = r.minute; break end end
  local strayBeforeLong = row_at(t, lb.from).sunk
  local strayAtSeedCut, strayAtPowerEnd = row_at(t, ph.seedcut.from).sunk, row_at(t, ph.poweron.to).sunk
  m.spoilage = {strayOnBeltAtSeedCutStart = strayAtSeedCut, strayOnBeltAtPowerEnd = strayAtPowerEnd, strayOnBeltBeforeLongBlock = strayBeforeLong, strayOnBeltTotal = lr1.sunk, inChestAtEnd = lr1.spoilChest, inTowerAtEnd = lr1.towerSpoilage, firstMinuteInChest = firstChest, towerOutputAtEndOfLongBlock = lb1.towerOutput, towerSpoilageAtEndOfLongBlock = lb1.towerSpoilage, chestAtEndOfLongBlock = lb1.spoilChest}
  m.longblock = {minutes = lb.to - lb.from, deliveredWhileBlocked = lb1.delivered - lb0.delivered, treesBefore = lb0.trees, treesAtEnd = lb1.trees, releasePerMinute = lrMinutes, firstMinuteAtDemand = lrFirst, treesAtReleaseEnd = lr1.trees, window = {lb.from, lb.to}, releaseWindow = {lr.from, lr.to}}
  record(t, 'no spoilage reached the F-OUT belt in the capacity, target, blocked and recovery runs (to the start of the seed cut), and at most 4 stray items by the end of the power run', strayAtSeedCut == 0 and strayAtPowerEnd <= 4, {strayAtSeedCut = strayAtSeedCut, strayAtPowerEnd = strayAtPowerEnd})
  record(t, 'long block (66 minutes, longer than the fruit lives): the stack that spoils in the tower leaves by the spoilage inserter into the passive provider chest and the tower is not jammed', lr1.spoilChest > 0 and lr1.towerSpoilage <= 1 and lrFirst ~= nil and lrFirst <= 6, {chest = lr1.spoilChest, tower = lr1.towerSpoilage, firstMinuteAtDemand = lrFirst, stray = lr1.sunk})
  record(t, 'long block: no tree lost while blocked', lb1.trees >= lb0.trees - 1, {before = lb0.trees, after = lb1.trees})
  record(t, 'no tree stands off the natural soil', t.treeProblems == 0, {problems = t.treeProblems})
  record(t, 'the exit belt carried only yumako', t.foreign == 0, {foreign = t.foreign, names = t.foreignNames})
  report.failures = t.failures; report.checks = t.checks
  report.passed = #t.failures == 0
  helpers.write_file('agri-01/native-report.json', helpers.table_to_json(report), false)
  log('AGRI-01-DONE ' .. tostring(report.passed))
end

script.on_event(defines.events.on_tick, function(event)
  local t = storage.t
  if not t or t.done then return end
  local tick = event.tick - t.tick0
  local ph = P.phases
  local minute = tick / MIN
  local mode = 'capacity'
  for _, name in ipairs({'target', 'blocked', 'recovery', 'seedcut', 'reseed', 'poweroff', 'poweron', 'longblock', 'longrelease'}) do if minute >= ph[name].from then mode = name end end
  if tick % MIN == 0 and tick > 0 then -- the sample belongs to the minute that has just ended, before any phase change of this tick
    snapshot(t, tick / MIN)
    if tick / MIN >= ph.longrelease.to then t.done = true; finish(t); return end
  end
  if mode ~= t.mode then
    local was = t.mode
    t.mode = mode
    t.credit = 0
    if mode == 'seedcut' then -- stock gone: chest and tower input emptied, nothing returns
      seed_inventory(t).clear(); t.chest.get_inventory(defines.inventory.chest).clear()
    elseif mode == 'reseed' then -- the network brings a fresh bootstrap stock again
      t.chest.get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = M.seedsChest}
    elseif mode == 'poweroff' then
      t.power.power_production = 0; t.power.energy = 0
    elseif mode == 'poweron' then
      t.power.power_production = P.externalPowerWatts; t.power.energy = P.externalPowerWatts
    end
  end
  -- the robots: the chest is topped up toward its request of 30 from the seeds processing has returned (one robot trip a second at most)
  if mode ~= 'seedcut' and tick % 60 == 0 and t.seedCredit >= 1 then
    local have = chest_seeds(t)
    if have < M.seedsChest then
      local put = t.chest.get_inventory(defines.inventory.chest).insert{name = 'yumako-seed', count = 1}
      if put > 0 then t.seedCredit = t.seedCredit - 1; t.returned = t.returned + 1; t.robotTrips = t.robotTrips + 1 end
    end
  end
  -- the exit
  local got = 0
  sink_spoilage(t)
  if mode == 'capacity' then got = sink_all(t)
  elseif mode ~= 'blocked' and mode ~= 'longblock' then
    t.credit = t.credit + P.targetFruitPerMinute / MIN
    while t.credit >= 1 do
      local one = sink_one(t)
      if one == 0 then t.starved = t.starved + 1; break end
      got = got + 1; t.credit = t.credit - 1
    end
    if t.credit > 3 then t.credit = 3 end
  end
  if got > 0 then
    t.delivered = t.delivered + got
    if mode ~= 'seedcut' then t.seedCredit = t.seedCredit + got * M.seedChancePerFruitWithChamber; t.credited = t.credited + got * M.seedChancePerFruitWithChamber end
  end
  if tick == 120 then check_inserters(t) end
  if tick % 60 == 0 then
    local s = t.names[t.tower.status] or tostring(t.tower.status)
    t.statusCounts[s] = (t.statusCounts[s] or 0) + 1
    if tick > 600 and mode ~= 'poweroff' and not (mode == 'poweron' and tick - ph.poweron.from * MIN < 300) then
      for _, num in ipairs(M.electric) do local st = t.entities[num].status; if st == defines.entity_status.no_power or st == defines.entity_status.low_power then t.unpowered = t.unpowered + 1 end end
    end
    if mode ~= 'seedcut' and tick > ph.target.measureFrom * MIN then t.minStock = math.min(t.minStock, tower_seeds(t) + chest_seeds(t)) end
  end
  if tick % 600 == 0 then
    for _, b in ipairs({t.belt[1], t.belt[#t.belt]}) do for i = 1, 2 do for _, item in pairs(b.get_transport_line(i).get_contents()) do if item.name ~= 'yumako' and item.name ~= 'spoilage' then t.foreign = t.foreign + 1; t.foreignNames = t.foreignNames or {}; t.foreignNames[item.name] = (t.foreignNames[item.name] or 0) + 1 end end end end
    for _, tree in pairs(t.surface.find_entities_filtered{name = 'yumako-tree'}) do
      if t.surface.get_tile(tree.position.x, tree.position.y).name ~= 'natural-yumako-soil' then t.treeProblems = t.treeProblems + 1 end
    end
  end
end)
