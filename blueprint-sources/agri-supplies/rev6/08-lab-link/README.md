# Lab link (revision 6) · agricultural packs from the pack line to the labs by robots

**Qualified** in Factorio 2.1.25 Space Age for the exact string in `blueprint.txt` (SHA-256 `7ab0789157efca0a95bd4929ca51d49c3d8739382c575d5805cfc305ef53159c`): the native protocol passed in all 4 scenarios (steady delivery with batteries, eight robots, labs blocked and released, one roboport removed). Report: `native-report.json`.

The minimum chest setup that sends **60 agricultural science packs a minute** from the pack line's three passive provider chests PK_A, PK_B, PK_C to the 15 labs by logistic robots over the existing logistic network. **Three requester chests, requesting N 30, W 30, E 60 agricultural science packs (120 in all)**; no lab, no robot, no roboport, no inserter and no belt are part of the blueprint. The user said the labs and robots are not part of this work, so this is exactly the chests and their requests. Revision 6 rules: crates for every hand-off, robots unlimited with storage 2 (payload 3) and speed 4 (8.25 tiles a second), target 60 packs a minute. The previous revision is kept in `blueprint-sources/agri-supplies/08-lab-link/`.

## What the blueprint is

| Chest | Group | Blueprint tile | World tile | Request |
| --- | --- | --- | --- | ---: |
| N | north lab group | (7,0) | (81.5,181.5) | 30 |
| W | west lab group | (0,7) | (74.5,188.5) | 30 |
| E | centre lab pair (existing requester) | (7,7) | (81.5,188.5) | 60 |

Footprint **8 x 8 tiles** (the box that holds the three chests; the chests are the only entities). Paste it so that the chest E (south-east, blueprint tile (7,7)) lands on the existing requester chest at (81.5,188.5) between labs (78.5,188.5) and (84.5,188.5): pasting an identical chest over it sets its request. The other two then stand at (74.5,188.5) (west group) and (81.5,181.5) (north group). **Those two tiles are the brief's approximate figures: the user marks the real free tiles**, and each chest must touch a lab-feeding inserter of the user's own layout (none is in the blueprint). If a tile is not free, move the chest to the free tile next to its inserter and keep its request.

## Request amounts

A request is two minutes of the target (60 a minute x 2 = 120): **E 60 (the existing requester, the centre lab pair), N 30, W 30; 120 in all**. **Open number: the labs' real consumption a minute.** It was not read from the save; the amounts follow the pack line's 60 a minute target. If the 15 labs use less, nothing is wasted (the chests simply stay full) but the packs back up in PK_A/B/C and the pack line's alarm (brief 7) fires; if one group uses more than its share, raise that chest's request. The packs spoil in 60 minutes (the largest request is far inside that).

## Ports

| Port | Item | Kind | Where | At target | Measured, steady |
| --- | --- | --- | --- | ---: | ---: |
| IN-1 | agricultural-science-pack | logistic network | passive provider chest PK_A (183.5,87.5) (pack line, briefs 6 and 7; tile assumed) | 20.0/min | 20.0/min |
| IN-2 | agricultural-science-pack | logistic network | passive provider chest PK_B (191.5,87.5) (pack line, briefs 6 and 7; tile assumed) | 20.0/min | 20.0/min |
| IN-3 | agricultural-science-pack | logistic network | passive provider chest PK_C (187.5,92.5) (pack line, briefs 6 and 7; tile assumed) | 20.0/min | 20.0/min |

| Port | Item | Kind | Where | Request | Share of target |
| --- | --- | --- | --- | ---: | ---: |
| OUT-1 | agricultural-science-pack | requester chest N | blueprint tile (7,0), world (81.5,181.5) | 30 | 15.0/min |
| OUT-2 | agricultural-science-pack | requester chest W | blueprint tile (0,7), world (74.5,188.5) | 30 | 15.0/min |
| OUT-3 | agricultural-science-pack | requester chest E | blueprint tile (7,7), world (81.5,188.5) (the existing requester) | 60 | 30.0/min |

The inputs are not tiles of this blueprint: the packs arrive from the pack line's provider chests (brief 7 sets their final tiles; the ones above are assumed beside the pack chambers P_A (181.5,84.5), P_B (189.5,84.5), P_C (185.5,89.5), all at y <= 92.5, and only their distance to the labs matters here). The outputs are the three chests: the labs' own inserters take from them. There is no power connection, no belt and no pipe.

## Robot arithmetic (from the pinned bot and technologies)

- Robot speed 8.25 tiles a second (base 0.05 a tick, +175% from worker-robots-speed-1..4); payload **3** (1 + storage 1..2).
- The brief's figure, 160 tiles block to labs: round trip 38.8 s flying + 4 s handling = **42.8 s**, 4.2 packs a minute per robot, 14.3 robots for 60 a minute: **15 planned**.
- On the real tiles (provider chests to the three requesters, weighted by the requests): 138.4 to 154.6 tiles, mean 145.4; trip 39.3 s, **4.6 packs a minute per robot**, 14 robots at least, 15 planned (capacity 69 a minute; about 13.1 in flight at the target). Robots are unlimited in this design: the count is the record, not a limit.
- A round trip costs 1.57 MJ against a 1.5 MJ battery: a robot must top up on the way, or it slows to 20% speed when empty.

## Roboport coverage

The test rebuilds 18 roboports of the save at their real positions ((173,68), (173,36), (205,10), (176,-24), (126,-24), (92,-3), (56,-3), (7,47), (7,97), (57,146), (95,189), (127,189), (159,189), (189,155), (176,126), (190,189), (63,189), (106,140)): the nine on or beside the line and the nine of the loop that joins the block's roboport (173,68) to the lab roboports in the real network (roboports 50 tiles apart touch; the link runs 14 hops round the north-west). The straight line has about 40 of its 154 tiles outside their areas. No roboport is added.

## Native evidence (exact string, protocol in `native-report.json`)

Surface: a flat synthetic surface with the real roboports at their real positions (one network), the existing requester chest, the three provider chests, the research of the manifest closure only (speed 1..4, storage 1..2), and **only the robots under test** (no other robot exists). The pack line is a feed of packs into the provider chests (an equal third each); the labs are a sink taking packs out of the three chests in proportion to their requests; **delivered = taken by the sink**.

| Test | Result |
| --- | --- |
| (a) 15 robots, 60 a minute for 30 minutes | delivered **60.0 a minute** (floor 58); provider level drift 0 packs (levels {"atStart":12,"atMeasureStart":12,"atEnd":12}); lowest chest level at a minute mark 0 (the sink takes packs as they arrive, so the chests hold packs only between draws; they fill to their request only when the labs stop, test (c)); 7.5 robots loaded on average |
| (b) 8 robots only | delivered **33.6 a minute** (brief: ~34; the arithmetic above: 36.7 on the real tiles) = **4.2 per robot**, so 15 robots are the measured minimum for 60 a minute; 4.1 loaded on average |
| (c) labs blocked 10 minutes (requesters full) | delivered 0.0 while blocked; provider chests grew by 543; pack count exact (fed 1197 = provider 555 + chests 122 + in robots 0 + taken 520); after release 63.3 a minute (the 15-robot capacity with a backlog), back to 95% in 60 s |
| (d) roboport (176,126) removed | 60.0 a minute before, 59.7 after (from minute 5), back to 95% in 60 s; 1 network after; lowest robot energy goes from 141,455 J to 59,602 J |
| (e) batteries | lowest robot energy 141,455 J of 1,500,000; lowest while loaded 141,455 J; samples at zero 0; charging seen while loaded 10148 samples, of which mid-route (more than 40 tiles from every provider and chest) 9298; while empty 3298 |

## Open numbers

- The labs' real consumption a minute (sets the request amounts; 60 + 30 + 30 assumes 60 a minute).
- Which tiles at the labs are free for the west and north chests (the user marks them).
- Final tiles of PK_A, PK_B, PK_C (brief 7); the test uses the assumed ones above.
- Whether roboports charge robots in the middle of a route in the real save: the native test shows what the game does with the same roboport positions; the real robots' other tasks are not simulated.
- Energy use per tile at speed 4 in the real game: the test reports the lowest battery seen.

## Reproduce

From `factorio-command-center/`:

```
node scripts/agri-supplies/rev6/08-lab-link/generate.mjs     # writes this folder (byte-identical on re-run; keeps the committed string)
node scripts/agri-supplies/rev6/08-lab-link/audit.mjs        # static audit (17 checks)
node scripts/agri-supplies/rev6/08-lab-link/native.mjs       # native protocol, 4 scenarios (needs the installed game)
node --test tests/agri-rev6-08-lab-link.test.mjs
```

The native runner needs the installed Factorio 2.1.25 (Steam, macOS) and runs in a private profile; it never touches the player's saves.
