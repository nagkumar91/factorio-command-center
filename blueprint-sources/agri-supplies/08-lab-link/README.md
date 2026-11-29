# Lab link · agricultural packs from the pack line to the labs by robots

**Qualified** in Factorio 2.1.25 Space Age for the exact string in `blueprint.txt` (SHA-256 `6383d69e8497088dad5923aa0b1019d26352c4ab025fac3be764f187e26e7abb`): the native protocol passed in all 4 scenarios (steady delivery with batteries, five robots, labs blocked and released, one roboport removed). Report: `native-report.json`.

The minimum chest setup that sends **60 agricultural science packs a minute** from the pack line's passive provider chest at (196.5,86.5) to the 15 labs, by 10 of the existing logistic robots over the existing logistic network. **Three requester chests, each requesting 40 agricultural science packs**; no new lab, robot, roboport or inserter. The user said to spend nothing more on labs or robots, so this is exactly the chests and their requests.

## What the blueprint is

| Chest | Group | Blueprint tile | World tile | Request |
| --- | --- | --- | --- | ---: |
| N | north lab group | (7,0) | (81.5,181.5) | 40 |
| W | west lab group | (0,7) | (74.5,188.5) | 40 |
| E | centre lab pair (existing requester) | (7,7) | (81.5,188.5) | 40 |

Footprint **8 x 8 tiles** (the box that holds the three chests; the chests are the only entities). Paste it so that the chest E (south-east, blueprint tile (7,7)) lands on the existing requester chest at (81.5,188.5) between labs (78.5,188.5) and (84.5,188.5): pasting an identical chest over it sets its request. The other two then stand at (74.5,188.5) (west group) and (81.5,181.5) (north group). **Those two tiles are the brief's approximate figures: the user marks the real free tiles**, and each chest must touch a lab-feeding inserter of the user's own layout (none is in the blueprint). If a tile is not free, move the chest to the free tile next to its inserter and keep its request.

## Request amounts

A request is two minutes of the target (60 a minute x 2 = 120), shared by the three chests: **40 each, 120 in all**. At 60 a minute the three groups use about 20 a minute each, so each chest asks for about two minutes of its group. **Open number: the labs' real consumption.** It was not read from the save; the amount follows the pack line's 60 a minute target. If the 15 labs use less, nothing is wasted (the chests simply stay full); if one group uses more than a third, raise that chest's request. A chest holds 40 packs of a stack of 200; the packs spoil in 60 minutes (the request is far inside that).

## Ports

| Port | Item | Kind | Where | At target | Measured, steady |
| --- | --- | --- | --- | ---: | ---: |
| IN-1 | agricultural-science-pack | logistic network | passive provider chest (196.5,86.5) (pack line, brief 7) | 60/min | 60.0/min |

| Port | Item | Kind | Where | Request | Share of target |
| --- | --- | --- | --- | ---: | ---: |
| OUT-1 | agricultural-science-pack | requester chest N | blueprint tile (7,0), world (81.5,181.5) | 40 | 20/min |
| OUT-2 | agricultural-science-pack | requester chest W | blueprint tile (0,7), world (74.5,188.5) | 40 | 20/min |
| OUT-3 | agricultural-science-pack | requester chest E | blueprint tile (7,7), world (81.5,188.5) (the existing requester) | 40 | 20/min |

The input is not a tile: the packs arrive from the provider chest at (196.5,86.5) through the logistic network (brief 7 puts the packs there). The outputs are the three chests: the labs' own inserters take from them. There is no power connection, no belt and no pipe.

## Robot arithmetic (from the pinned bot and technologies)

- Robot speed 12.15 tiles a second (base 0.05 a tick, +305% from worker-robots-speed-1..6); payload **4** (1 + storage 1..3).
- Provider to chest E: 153.7 tiles straight; the round trip of 307 tiles takes 25.3 s flying plus 4 s of handling = **29.3 s**: 2.0 trips and **8.2 packs a minute per robot**.
- 60 a minute is 15 trips a minute: **8 robots at least, 10 planned** (capacity 82 a minute; about 7.3 in flight at the target). These 10 are taken from the existing 230; **how many of the 230 are free is an open number** (the save does not say which are busy).
- A round trip costs 1.63 MJ against a 1.5 MJ battery: a robot must top up on the way, or it slows to 20% speed when empty.

## Roboport coverage

The test rebuilds 18 roboports of the save at their real positions ((173,68), (173,36), (205,10), (176,-24), (126,-24), (92,-3), (56,-3), (7,47), (7,97), (57,146), (95,189), (127,189), (159,189), (189,155), (176,126), (190,189), (63,189), (106,140)): the nine on or beside the line and the nine of the loop that joins the block's roboport (173,68) to the lab roboports in the real network (roboports 50 tiles apart touch; the link runs 14 hops round the north-west). The straight line has about 40 of its 154 tiles outside their areas. No roboport is added.

## Native evidence (exact string, protocol in `native-report.json`)

Surface: a flat synthetic surface with the real roboports at their real positions (one network), the existing requester chest, the pack line's provider chest, the research of the manifest closure only, and **only the robots under test** (no other robot exists). The pack line is a feed of packs into the provider chest; the labs are a sink taking packs out of the three chests; **delivered = taken by the sink**.

| Test | Result |
| --- | --- |
| (a) 10 robots, 60 a minute for 30 minutes | delivered **60.0 a minute** (floor 58); provider level drift 0 packs (levels {"atStart":12,"atMeasureStart":12,"atEnd":12}); lowest chest level at a minute mark 0 (the sink takes packs as they arrive, so the chests hold packs only between draws; they fill to their request only when the labs stop, test (c)); 4.3 robots loaded on average |
| (b) 5 robots only | delivered **36.0 a minute** (brief: ~40; the arithmetic above: 41.0) = **7.2 per robot**, so 9 robots are the measured minimum for 60 a minute; 2.6 loaded on average |
| (c) labs blocked 10 minutes | delivered 0.0 while blocked; provider grew by 496; pack count exact (fed 1200 = provider 508 + chests 120 + in robots 0 + taken 572); after release 72.4 a minute (the 10-robot capacity with a backlog), back to 95% in 60 s |
| (d) roboport (176,126) removed | 60.0 a minute before, 60.0 after (from minute 5), back to 95% in 60 s; 1 network after; lowest robot energy falls from 156,311 J to 53,072 J (the margin without that roboport) |
| (e) batteries | lowest robot energy 156,311 J of 1,500,000; lowest while loaded 156,311 J; samples at zero 0; charging seen while loaded 7650 samples, of which mid-route (more than 40 tiles from the provider and every chest) 7650; while empty 2730 |

## Open numbers

- The labs' real consumption a minute (sets the request amounts; 40 each assumes 60 a minute).
- Which tiles at the labs are free for the west and north chests (the user marks them).
- How many of the 230 robots are free (10 are planned).
- Whether roboports charge robots in the middle of a route in the real save: the native test shows what the game does with the same roboport positions; the real robots' other tasks are not simulated.

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/08-lab-link/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/08-lab-link/audit.mjs        # static audit (17 checks)
node scripts/agri-supplies/08-lab-link/native.mjs       # native protocol, 4 scenarios (needs the installed game)
node --test tests/agri-08-lab-link.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, macOS) and runs in a private profile; it never touches the player's saves.
