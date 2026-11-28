# Vulcanus turbo belts · turbo transport belt, turbo underground belt and turbo splitter · caps in one combinator

**Qualified natively** in Factorio 2.1.25 Space Age on a Vulcanus surface, for the exact string in `blueprint.txt` (SHA-256 `efbaa4e6cc6c2ace3b499f66238ce2bd8f5e333d4baf9cc5f6f7e4fc1bf3971c`): 256 checks, 3 game hours, all passed (`native-report.json`).

## What you have to supply (inputs)

Everything else is made inside: tungsten plate (from tungsten ore and molten iron), the molten iron (from lava and calcite), gears (cast from molten iron), copper cable, electronic and advanced circuits, processing units, the whole yellow, red and blue belt tier. **Lava is the only liquid on a pipe; lubricant and sulfuric acid come as barrels on belts** and are emptied inside (two barrel-emptying assembling machines 3; the empty barrels leave on a belt).

| Port | Item | Kind | Needed at the target (7 / 1 / 1 a minute): the panel figure | Drawn in the native test window | Entrance tile (column, row) | Your pipe or belt ends at |
| --- | --- | --- | ---: | ---: | --- | --- |
| IN-1 | `lava` | pipe | 2,326.7 /min | 2,066.7 /min | (0, 11) west edge | (-1, 11) |
| IN-2 | `tungsten-ore` | belt | 186.7 /min | 150.8 /min | (56, 3) north edge | (56, 2) |
| IN-3 | `calcite` | belt | 4.7 /min | 4.1 /min | (58, 3) north edge | (58, 2) |
| IN-4 | `plastic-bar` | belt | 28 /min | 23.3 /min | (60, 3) north edge | (60, 2) |
| IN-5 | `copper-plate` | belt | 152.5 /min | 131.6 /min | (62, 3) north edge | (62, 2) |
| IN-6 | `iron-plate` | belt | 99.8 /min | 88.3 /min | (64, 3) north edge | (64, 2) |
| IN-7 | `lubricant-barrel` | belt of barrels | 9.6 barrels/min | 8.3 barrels/min | (66, 3) north edge | (66, 2) |
| IN-8 | `sulfuric-acid-barrel` | belt of barrels | 0.2 barrels/min | 0.2 barrels/min | (68, 3) north edge | (68, 2) |

Tiles are (column, row) counted from the top-left tile of the footprint; a negative column is outside it. The same tiles in blueprint coordinates (x east, y south, north negative) are in `ports.json`. The "drawn" column is what the machines consumed over the 30-minute target window (production statistics); it can be below the panel figure because part of the products taken then came from stock the chests had built up during the warm-up. The panel figure is the arithmetic of the recipes at the target and is what each entrance must be able to deliver.

- **Lava** by pipe at the west edge: the open end of the pipe at (column 0, row 11); connect to it from the west at (-1, 11). The lava foundry can take 7,500 a minute; the target needs about 2,326.7.
- **Barrels:** one barrel holds 50 fluid. Lubricant is 480 a minute at the target (9.6 barrels); sulfuric acid is 10 a minute (0.2 barrels, one barrel every five minutes). Put lubricant barrels and sulfuric acid barrels on **their own belts**, never mixed. The lubricant pipe network inside holds about 4,000 when it first fills, so the first minutes take more barrels than the table.
- **Belts** end at the tile beyond the entrance; each entrance has three free tiles beyond it. Use normal-quality items. The entrances stand two tiles apart so each has its panel beside it.
- **Tungsten ore, calcite, plastic, copper plate, iron plate** are plain items; nothing in the chain wants a stone, brick, steel or tungsten plate from you.

| Exit | Item | Kind | Made at the target | Seen in the native test | Exit tile (column, row) | Your belt starts at |
| --- | --- | --- | ---: | ---: | --- | --- |
| OUT-STONE | `stone` | belt, flows away | 69.8/min | 62.7/min | (0, 12) west edge | (-1, 12) |
| OUT-BARRELS | `barrel` | belt, flows away | 9.8/min | 8.4/min | (53, 3) north edge | (53, 2) |

The two exits are belts that must be taken away: stone is the by-product of every lava craft (10 stone for 250 molten iron), and the barrels come back empty. If an exit belt stops, the machine behind it stops (stone: the lava foundry, so everything downstream; barrels: that barrel emptier). Nothing is harmed and it carries on when the belt moves again.

## What it makes (outputs)

Three passive provider chests on the north edge, one labelled panel each. Each product **stops at its cap**; the caps live in **one constant combinator** (panel `CAPS: edit this constant combinator (turbo-transport-belt 100, turbo-underground-belt 50, turbo-splitter 50)`).

| Port | Product | Chest | Cap (items) | Target rate | Panel |
| --- | --- | --- | ---: | ---: | --- |
| OUT-1 | `turbo-transport-belt` | passive provider chest at (49, 5) | **100** (1 stack) | 7/min | `OUT: turbo-transport-belt, cap 100` |
| OUT-2 | `turbo-underground-belt` | passive provider chest at (50, 5) | **50** (1 stack) | 1/min | `OUT: turbo-underground-belt, cap 50` |
| OUT-3 | `turbo-splitter` | passive provider chest at (51, 5) | **50** (1 stack) | 1/min | `OUT: turbo-splitter, cap 50` |

- **Edit the caps** in the constant combinator at (51, 3) (column, row): one signal per product, the number is the cap. The native test edits it mid-run and every chest settles exactly on the new number. Each chest is also limited to 10 slots (1000 belts, 500 undergrounds or splitters) as a ceiling: a cap above that is clipped by the chest, not by the combinator.
- **How a cap works.** The three chests are wired (red) to one arithmetic combinator that multiplies every signal by -1. Its output and the constant combinator share one green wire, so the net carries cap minus stock for each product. The collector arm of each chest is enabled only while its own product reads more than 0 there. A full chest therefore stops its collector; the product waits on the ring (at most 3 of it), its foundry fills and stops, and the whole chain behind it stops: the express maker, the fast maker, the ring caps, the entrance arms. No decider is needed. The stock is read from the chest itself, so taking items out starts production again within seconds.
- Passive provider chests give their items to a logistic network; without one they are plain chests you take from by hand.

## Rates: what this is sized for and why not 10 / 5 / 5

Target: **7 turbo transport belt, 1 turbo underground belt, 1 turbo splitter a minute.** The request's default was 10 / 5 / 5. At that rate the chain would need **600 tungsten ore a minute and 7 `tungsten-plate` machines, 2 `casting-iron-gear-wheel` machines, 3 `electronic-circuit` machines, 6 `copper-cable` machines, 6 `advanced-circuit` machines, 2 `processing-unit` machines**, about 41 machines instead of 23, because:

- every turbo item costs tungsten plate (5, 20 and 15), and a foundry makes 36 plates a minute with its built-in 50% productivity;
- every turbo splitter needs 14 advanced circuits (10 for the express splitter and 2 for each of its 2 processing units) and an assembling machine 3 makes 12.5 a minute, so each 1 splitter a minute takes 1.1 advanced circuit machines;
- copper cable for 83 electronic circuits and 14 advanced circuits a minute is one assembling machine 3 at 102%: the splitter rate is capped near 1 a minute by that one machine.

The design is the smallest that makes these rates with one machine per recipe (two advanced circuit machines, two tungsten plate foundries). It can make **more than the target for a while** (the chests and every machine buffer fill first), and at capacity it prefers splitters, then undergrounds, then belts.

| Recipe | Machine | Machines | Crafts a minute at the target | Most they can do | Load |
| --- | --- | ---: | ---: | ---: | ---: |
| `turbo-transport-belt` | foundry | 1 | 7 | 480 | 1% |
| `tungsten-plate` | foundry | 2 | 46.7 | 48 | 97% |
| `molten-iron-from-lava` | foundry | 1 | 4.7 | 15 | 31% |
| `express-transport-belt` | assembling machine 3 | 1 | 7 | 150 | 5% |
| `casting-iron-gear-wheel` | foundry | 1 | 127.8 | 240 | 53% |
| `fast-transport-belt` | assembling machine 3 | 1 | 7 | 150 | 5% |
| `transport-belt` | assembling machine 3 | 1 | 6.8 | 150 | 5% |
| `turbo-underground-belt` | foundry | 1 | 0.5 | 120 | 0% |
| `express-underground-belt` | assembling machine 3 | 1 | 0.5 | 37.5 | 1% |
| `fast-underground-belt` | assembling machine 3 | 1 | 0.5 | 37.5 | 1% |
| `underground-belt` | assembling machine 3 | 1 | 0.5 | 75 | 1% |
| `turbo-splitter` | foundry | 1 | 1 | 120 | 1% |
| `express-splitter` | assembling machine 3 | 1 | 1 | 37.5 | 3% |
| `fast-splitter` | assembling machine 3 | 1 | 1 | 37.5 | 3% |
| `splitter` | assembling machine 3 | 1 | 1 | 75 | 1% |
| `electronic-circuit` | assembling machine 3 | 1 | 83 | 150 | 55% |
| `copper-cable` | assembling machine 3 | 1 | 152.5 | 150 | 102% |
| `advanced-circuit` | assembling machine 3 | 2 | 14 | 25 | 56% |
| `processing-unit` | assembling machine 3 | 1 | 2 | 7.5 | 27% |

Foundry recipes that allow productivity (tungsten plate, molten iron, gear casting) make 50% more than the recipe says; the figures above and the panel figures include it.

## Size and machines

**71 × 16 = 1136 tiles** (selection envelope of every entity; the outside supply, pipes and belts are not counted), **345 entities**: 1 arithmetic combinator, 16 assembling machine 3, 11 bulk inserter, 1 constant combinator, 15 display panel, 48 fast inserter, 167 fast transport belt, 7 foundry, 3 passive provider chest, 71 pipe, 5 substation.

- **7 foundries:** 1 lava foundry (molten iron), 1 gear foundry, 2 tungsten plate foundries, 3 turbo foundries (belt, underground, splitter).
- **16 assembling machines 3:** fast and express makers for each of the three chains (6), belt, underground, splitter, cable, electronic circuit, 2 advanced circuit, processing unit, 2 barrel emptiers. The turbo recipes are foundry-only (category `metallurgy`); everything else could be an assembling machine 2 at a lower speed, assembling machines 3 are used for the rates.
- One arm per ingredient flow: every machine has one ring input arm (filtered to its ingredients) and one ring output arm; the three one-to-one hand-offs (fast to express to turbo, three times) and the cable into the circuit machine are direct arms. 59 arms: 48 fast, 11 bulk (hand size pinned to 1 and 2).
- No modules, beacons, quality or robots inside. Fixed recipes everywhere.

```text
     0         1         2         3         4         5         6         7
     01234567890123456789012345678901234567890123456789012345678901234567890
  0  ........=======================================........................
  1  ........=..FFFFF.##...=..FFFFF....##=..FFFFF..=....##..................
  2  ........=..FFFFF.##...=..FFFFF....##=..FFFFF..=....##..................
  3  ...AAA.AAA.TspFF.AAA.AAA.TugFF.AAA.AAA.TblFF.AAAn.!c.^!.v!v!v!v!v!v!v!.
  4  ##.FspiEspiFFFFF.FugiEugiFFFFF.FbliEbliFFFFF.UbLn!!!.^..v.v.v.v.v.v.v..
  5  ##!AAA.AAA.FFFFF.AAA.AAA.FFFFF.AAA.AAA.FFFFF.AAA.PPP.^..v.v.v.v.v.v.v..
  6  ...i...i...i...i.i...i...i...i.i...i...i...i.i.i.iii.i..b.i.i.b.b.i.i..
  7  .>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>v
  8  .^<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<
  9  ....i.....b...b.b...i.b...i.i.i.i.i.i.i.i.i.i.i.i.i.i.i.b.i.i.i##......
 10  !...FFFFF.FFFFF.FFFFF.FFFFF.AAA.AAA.AAA.AAA.AAA.AAA.AAAbAAA.AAA##......
 11  ====FFFFF.FFFFF.FFFFF.FFFFF.UbA=PUA.SAA.UAA.AC1.AC2.ECAbCAB.BAA........
 12  <<<bLFFFF.GFFFF.W1FFF.W2FFF.AAA.AAA.AAA.AAA.AAA.AAA.AAA.AAA.AAA........
 13  !...FFFFF=FFFFF.FFFFF.FFFFF............................................
 14  ....FFFFF=FFFFF.FFFFF.FFFFF............................................
 15  .........=================.............................................
```

Rows and columns count from the top-left tile of the footprint. Machine keys: **F** fast maker, **E** express maker, **T** turbo foundry (sp splitter, ug underground, bl belt); **L** lava foundry, **G** gear foundry, **W1 W2** tungsten plate foundries; **UbL** lubricant and **UbA** sulfuric acid barrel emptier, **PU** processing unit, **S U B** splitter, underground belt and transport belt makers, **AC1 AC2** advanced circuit, **EC** electronic circuit, **CAB** copper cable. `i` fast arm, `b` bulk arm, `=` pipe, `#` substation, `!` panel, `P` chest, `c` constant combinator, `n` arithmetic combinator, `^ > v <` belt (the ring is the two rows in the middle).

## How it works

- **One ring.** 140 fast belt tiles form one closed clockwise loop two rows tall (row 0 east, row 1 west). Every machine reaches it with an arm: the north band (the three chains) from row 0, the south band (lava, gears, tungsten plate, circuits) from row 1. Nothing is split, side-loaded or sent underground.
- **Caps on the ring.** One belt reads the whole ring. Every arm that adds an item to the ring works only while the ring holds fewer than that item's cap (`manifest.ringCaps`: iron-plate 36, copper-plate 56, plastic-bar 10, tungsten-ore 64, calcite 4, lubricant-barrel 6, sulfuric-acid-barrel 3, iron-gear-wheel 40, tungsten-plate 30, transport-belt 10, underground-belt 6, splitter 4, copper-cable 14, electronic-circuit 24, advanced-circuit 12, processing-unit 4, turbo-transport-belt 3, turbo-underground-belt 3, turbo-splitter 3, barrel 6). Raw items come in through seven entrance arms the same way, so a stopped chain stops its own supply.
- **Chains.** Fast maker, express maker and turbo foundry stand side by side and hand over directly (one arm in each gap); the express maker and the turbo foundry stand under the lubricant pipe row. The chain order west to east (splitter, underground, belt) is a priority: items arrive on the ring from the west, so the first chain takes first.
- **Lava.** Lava comes in at the west edge into the lava foundry (500 lava and 1 calcite give 250 molten iron and 10 stone; 50% more with the foundry's productivity). Molten iron runs along the south pipe row to the gear foundry and the two tungsten plate foundries (4 tungsten ore and 10 molten iron give 1 plate). Stone leaves straight from the lava foundry to its own belt.
- **Barrels.** Barrels ride the ring to their emptier (an assembling machine 3 running `empty-lubricant-barrel` or `empty-sulfuric-acid-barrel`: 1 barrel gives 50 fluid and the empty barrel back), the fluid goes into the lubricant network (north pipe row, every express maker and every turbo foundry) or straight into the processing unit machine (acid), and the empty barrel rides the ring to the barrel exit.
- **Fluid rules.** Four separate pipe networks (lava, molten iron, lubricant, sulfuric acid), one fluid each. A recipe with one fluid ingredient uses both foundry input ports as one box, so the turbo foundries and the tungsten and gear foundries put pipe on both, and a port the recipe does not use faces nothing. No machine has two same-kind ports on two fluids.
- **Power.** Connect an outside pole to the entry substation at the north-west corner (panel `POWER: connect this substation`); 5 substations in one copper chain power everything and relay the ring's circuit net.

## Measured natively

Protocol (`scripts/vulcanus-turbo/native.mjs`, one headless game on a Vulcanus surface from a fresh import of this exact string, only the 56 technologies in `manifest.technologyClosure` researched; every entrance offered more than it can take, power from an outside energy interface, an outside lava pipe):

| Phase | What is done | Result |
| --- | --- | --- |
| target | 25 minutes of warm-up, then 30 minutes in which each product is taken out at exactly its target rate (7 turbo transport belt, 1 turbo underground belt, 1 turbo splitter a minute) | delivered per minute: **6.93** turbo transport belt, **1** turbo underground belt, **1** turbo splitter; every five-minute slice delivered every product |
| capacity | 15 minutes with every chest emptied every second | most that is made when everything is taken: 2.8 turbo transport belt, 4.47 turbo underground belt, 1.47 turbo splitter a minute (the splitter chain has the first call on plates, then the underground chain, then the belt chain) |
| fill | 80 minutes with nothing taken out | every chest reached **exactly** its cap (100 turbo transport belt, 50 turbo underground belt, 50 turbo splitter); first full after 22.7 min / 15.6 min / 60.2 min |
| hold | 10 minutes, nothing taken out | every chest still exactly at its cap; the three turbo foundries made nothing in the last five minutes |
| recap | chests emptied, the one constant combinator edited to 10 / 5 / 5, 20 minutes | every chest reached exactly the new cap (10 / 5 / 5) |

What the machines drew over the 30 target minutes (production statistics; the entrances have to deliver at least this):

| Port | Item | Per minute |
| --- | --- | ---: |
| IN-1 | `lava` | 2,066.7  |
| IN-2 | `tungsten-ore` | 150.8  |
| IN-3 | `calcite` | 4.1  |
| IN-4 | `plastic-bar` | 23.3  |
| IN-5 | `copper-plate` | 131.6  |
| IN-6 | `iron-plate` | 88.3  |
| IN-7 | `lubricant-barrel` | 8.3 barrels |
| IN-8 | `sulfuric-acid-barrel` | 0.2 barrels |
| OUT-STONE (out) | `stone` | 62.7 |
| OUT-BARRELS (out) | `barrel` | 8.4 |

Checks that held in the run: every entity imported at its exact position and direction, every recipe read back from the game and equal to the pinned data, every arm's pickup and drop where the audit says, hand sizes, the number of fluid ports of every machine that stand on a pipe (matches the static fluid analysis, which is derived from the native probe table), every ring feeder and every collector on the right circuit network, chest bars, the caps combinator reading its defaults. Every ten seconds: no foreign item in a chest, no foreign fluid in any pipe or machine box. Ring: never more than 339 items (bound 408), every item within its cap plus one hand per arm that adds it, nothing undeclared on it.

### What the test does not cover

- **Robots.** Taking products out of the chests is done by script. A logistic network that empties a chest faster than the capacity row simply gets less of the last product in the priority order.
- **Piecemeal construction, placed turned or mirrored, an input outage, one input withheld.** Not run. The blueprint has no part that depends on build order, but this is not tested.
- **Other research states.** Only the research needed to build and run it was done; the bulk inserter capacity bonus was the one the bulk inserter technology gives (1).
- **Quality, modules, beacons.** None are used.

## Static audit

50 checks, all pass (`static-audit.json`), recomputed from the decoded string: recipes against the pinned dump, every arm's pickup and drop, every ingredient delivered, every ring item produced and consumed, the ring a closed loop, every cap condition against the manifest, circuit nets, the caps wiring, the four fluid networks and the unused ports, power, labels, machine load at the target, footprint.

## Technology

Turbo transport belt (`turbo-transport-belt`, which needs tungsten steel and lubricant research), fluid handling (barrel emptying), bulk inserter, foundry, assembling machine 3, substation, logistic chests. The complete list in research order (56) is `technologyClosure` in the manifest; the native test researches exactly that.

## Provenance

The ring, its caps and the one-reader idea come from the express belt mall and the foundry mall in this repository; the lava, molten iron and tungsten plate part follows the Vulcanus circuit family's lava foundry rules. The chain layout, the barrel emptiers, the stone belt, the caps combinator (a negating combinator beside one constant combinator) and the priority order are new. The fluid-port table is derived from the circuit family's native probe (`derive-fluid-slots.mjs`) and checked in the game by every native run. No comparison with other designs is claimed.

## Reproduce

From the `factorio-command-center` folder:

```sh
node scripts/vulcanus-turbo/generate.mjs     # rewrites this folder; byte-identical on a re-run
node scripts/vulcanus-turbo/native.mjs       # the native protocol (about a minute of real time); writes native-report.json when it passes
node --test tests/vulcanus-turbo.test.mjs
```

The generator and the tests need only the pinned `prototypes.json` and `fluid-slots.json` (from the installed 2.1.25 game by `pin-prototypes.mjs` and `derive-fluid-slots.mjs`). The native run needs the Steam install of Factorio 2.1.25 with Space Age and runs it headless in a private profile under `.cache/vulcanus-turbo/`; it never opens the player's saves. After a full run, run the generator again so this page states the new result.
