# `env` — outdoors: ground and roads, vegetation, street and garden furniture, backdrops, small animals

`import { env } from './lib/index.js'` · every builder is `env.name(opts = {}) → THREE.Group`, understands `{ parent, x, y, z, ry, s }`, works with no arguments, and sets `userData.size = { w, h, d }` and `userData.anchors`. Metres, y up, front = +z, origin = footprint centre on the ground. Test scenes: `node render.cjs test-env [street roadedge park parkeye kampung kampungeye species shrubs crown furniture furnA furnB]` (every builder on a sheet) and `node render.cjs review-env [aerial street forecourt park parking kampung night]` (one street + park + kampung scene written only from this document: copy from `review-env.js`).

**Runs (`from` / `to`)**: `kerb`, `sidewalk`, `drain`, `hedge` take `from: [x, z]`, `to: [x, z]` (parent coordinates, NOT `[x, y, z]`) or just `length` (centred, along x). "Right-hand side" = on your right when walking from → to (for a run heading +x that is +z).

## 1. Ground kit

Layer heights: base `ground` top y = 0 · `road` / `parking` asphalt 0.02 · paint 0.026 · `patch` 0.024 · `path` 0.03 · `lawn` top 0.05 · `sidewalk` top 0.15. For a second `ground()` on top of the base one pass `y: .015` (and usually `soft`). Make the base ground reach the backdrop: `w` and `d` of about 2.5 × the `hills` radius (640 for the default hills), otherwise a strip of sky shows under the hills from high cameras.

| function | options (defaults) | notes |
| --- | --- | --- |
| `ground` | `w = 200, d = 200, kind = 'grass', color, soft = 0` | kinds: `'grass' 'asphalt' 'paving' 'concrete' 'gravel' 'sand' 'earth' 'tiles' 'timber'`. Non-tiling shader (two scales + large patchy noise). `color` tints (multiplies). `soft: 0` = hard-edged rectangle (base ground, paved yards). `soft: n` (metres, try 2–3) = rounded rectangle whose outer band fades out along a wobbly line: use it for every earth / sand / gravel area lying on grass (`env.ground({ kind: 'earth', w: 26, d: 20, y: .015, soft: 2.5 })`). A soft ground is transparent at the rim, so it must lie on another ground. |
| `groundMat(kind, color)` | — | returns the same material for your own meshes (uv in metres ÷ tile: grass / asphalt / concrete / sand / earth 3 m, paving / gravel 2 m, tiles 1.2 m). |
| `road` | `length = 80, lanes = 2, laneW = 3.25, along = 'x' \| 'z', markings = true, shoulder = .4, kerbs = false \| true \| 'bw' \| 'yb' \| 'rw', centre = 'dashed' \| 'solid' \| 'double', color` | total width = lanes × 3.25 + 0.8 (2 lanes = 7.3 m). Edge lines, dashed centre line, tyre wear. `anchors.edge` = half width, `anchors.width`, `anchors.lanes` = lane-centre offsets across the road. |
| `kerb` | `from, to, length = 20, h = .15, w = .15, painted = false \| 'bw' \| 'yb' \| 'rw'` | centre line of the kerb stone. Black/white, yellow/black, red/white 1 m segments. |
| `sidewalk` | `from, to, length = 20, w = 2, kind = 'pavers' \| 'concrete' \| 'tiles', h = .15, kerb = 0 \| 1 \| -1 \| 2, painted` | raised slab, centre line given. `kerb: 1` kerb stones on the right-hand side, `-1` left, `2` both (inside `w`). `anchors.top = h`: things standing on it need `y: .15`. |
| `drain` | `from, to, length = 20, w = .6, depth = .6, rim = .15, wall = .1, covers = true, coverEvery = 5, coverLen = 1.2, water = true` | open monsoon drain (longkang), outer width 0.8 m, rim top at y = 0.15 (flush with a sidewalk). A depth mask cuts the channel into the ground below, so no hole is needed. |
| `parking` | `bays = 6, angle = 90 \| 60, w = 2.5, d = 5, surface = true, stops = true, sign = true, color` | row along x; cars drive in from +z, nose toward −z (wheel stops at −z). `anchors.bays = [{ x, z, ry }]` (local; `ry` already faces the car into the bay, also for 60°). size = bays × 2.5 by 5 at 90°; at 60° the bays are 2.89 apart along x and the row is 5.58 deep (read `userData.size`). The row centre is the origin: put it at `z = −(road edge + size.d / 2)` and leave that stretch of road without kerb. |
| `crossing` | `length = 6.5, w = 3, along = 'x', stripe = .5` | zebra + two stop lines, laid over a road. `length` = road width to cross; `along` = direction of the ROAD. |
| `path` | `points = [[x, z], …], w = 1.4, kind = 'gravel' \| 'pavers' \| 'stepping' \| 'timber', edge = true` | smooth curve through local points. On a lawn pass `y: .05` AND list the path in the lawn's `clear` (see `lawn`), or grass grows through it. `'stepping'` = irregular stone slabs, `'timber'` = boardwalk 9 cm high. |
| `lawn` | `w = 8, d = 6` or `points = [[x, z], …]` (closed, smoothed), `tufts = true \| false \| number, h = .05, corner = .6, smoothEdge = true, edge = true, clear = [], color` | raised turf with a thin soil edge (`edge: false` removes it) and instanced grass cards 5–10 cm tall that make it read as real grass at eye level (about 34 per m², max 14,000 = 84k triangles, 1 draw call; `tufts: false` or a number for far lawns). `clear` keeps the grass off things laid on the lawn: `{ points, w }` for a path (the same `points` and `w` you give `path`, in the lawn's local coordinates) or `{ x, z, r }` for a disc (pond, fountain, flower bed, paved pad). `anchors.top`, `anchors.poly`. |
| `grassTufts` | `w = 4, d = 4` or `r` (disc) or `points = [[x, z], …]` (polygon), `n = 300, h = .22` | loose, taller tufts of blades for verges, fence feet, pole bases, pond banks. 1 draw call, 18 triangles per tuft. |
| `patch` | `kind = 'earth' \| 'sand' \| 'leaves' \| 'gravel' \| 'dry' \| 'moss' \| 'puddle' \| 'oil', w = 3, d = 2.2` | soft-edged irregular decal, randomly rotated. Use several to break up flat ground. |

```js
const rd = env.road({ length: 70 }), E = rd.userData.anchors.edge;                 // E = 3.65
env.sidewalk({ from: [-35, E + 1.3], to: [35, E + 1.3], w: 2.6, kerb: -1 });       // kerb toward the road
env.drain({ from: [-35, E + 3.0], to: [35, E + 3.0] });
const pk = env.parking({ bays: 8, x: 2, z: -E - 2.5 });                            // opposite side, entered from the road
pk.userData.anchors.bays.forEach((b, i) => i % 3 || vehicles.car({ parent: pk, ...b }));
const P = [[-16, 83], [-8, 81], [-1, 83.5], [6, 81.5], [15, 84]];                    // park: lawn with a path and a pond
env.lawn({ points: [[-13, 71], [12, 70], [15, 82], [9, 89], [-10, 88], [-15, 80]], clear: [{ points: P, w: 1.6 }, { x: 4.5, z: 76.5, r: 2.9 }] });
env.path({ points: P, w: 1.6, kind: 'gravel', y: .05 }); env.pond({ x: 4.5, z: 76.5 });
```

## 2. Vegetation (instanced leaf cards, 3–6 draw calls per plant, alpha-tested shadows)

| function | options (defaults) | notes |
| --- | --- | --- |
| `tree` | `kind = 'rain' \| 'angsana' \| 'mango' \| 'frangipani' \| 'flame' \| 'ketapang', h, leafColor` | default h: rain 14 (very wide umbrella crown, about 1.5 × h across), angsana 13 (street tree, crown about 0.9 × h), mango 8 (dense), frangipani 4.5 (bare forks, white flowers), flame 9 (flat crown, red blossom, about 1.5 × h wide), ketapang 12 (tiered). `h` = total height; everything scales with it. `size.w` = crown diameter, `anchors.crown = [x, y, z]`, `anchors.crownR`. |
| `palm` | `kind = 'coconut' \| 'royal' \| 'areca' \| 'fan', h, lean, leanDir = 0 (radians), fronds, coconuts = true, stems = 6 (areca)` | `h` = trunk height to the crown base: coconut 9 (lean .18 = curve as a fraction of h), royal 11 (straight, green crown shaft), areca 4.2 (clump of thin stems), fan 5.5. Coconut fronds are 4.8 m long (crown about 9 m across, 3.8 m above `h`). `fronds` = number of fronds (coconut 26, royal 18, fan 26). `anchors.top` = crown base. |
| `banana` | `h = 3.4, stems = 4` | clump with torn leaves, about 3.6 m wide. |
| `bamboo` | `n = 14, h = 7, r = .55, color` | clump of `n` culms. |
| `shrub` | `kind = 'hibiscus' \| 'ixora' \| 'bougainvillea' \| 'croton' \| 'boxwood', h, w, color, flowers = true, flowerDensity = 1` | default h × w: hibiscus 1.6 × 1.5 (red flowers), ixora 0.85 × 1.1 (orange clusters), bougainvillea 1.9 × 2.3 (magenta mass), croton 1.15 × 0.95 (yellow / red leaves), boxwood 0.8 × 0.85 (clipped ball). `color` = flower colour. |
| `hedge` | `from, to, length = 6, h = 1.1, w = .7, flowers = false \| true \| colour, kind = 'boxwood'` | clipped box hedge. |
| `flowerBed` | `w = 3, d = 1.2, colors = [4 colours], edge = 'brick' \| 'stone' \| 'none', density = 1, h = .1` | soil, edging, small plants with flowers banded by colour along x. |
| `pottedPlant` | `kind = 'palm' \| 'ficus' \| 'frangipani' \| 'banana' \| any shrub kind, pot = 'terracotta' \| 'glazed' \| 'concrete' \| 'white' \| 'black' \| css colour, potH = .55, potR = .32, h, color` | large outdoor pot. `anchors.rim`. |
| `planterBox` | `w = 1.6, d = .5, h = .6, material = 'timber' \| 'concrete' \| 'white' \| 'dark', plants = 'boxwood' \| 'flowers' \| 'grass' \| shrub kind, colors` | `anchors.top`. |
| `vine` | `w = 3, h = 2.2, flat = false, flowers = false \| true \| colour, density = 1` | vertical sheet at z = 0 facing +z, origin bottom centre (put it 3 cm in front of a wall / fence). `flat: true` = horizontal `w × h` mat with hanging strands for a pergola top (set `y`). |
| `treeLine` | `radius = 90, arc = [0, 2π], n = 70, h = [9, 17], depth = 14, palms = .15, under = true, color = '#47733a'` | ring / arc of low-detail trees around the group origin to close the horizon: overlapping shaded crowns with a leafy fringe, undergrowth bushes (`under: false` removes them), some coconut palms. About 6 draw calls, about 170k triangles for `n = 70`. Angles: 0 = +x, π/2 = +z. Keep `radius` outside everything you build and at least 60 m from any camera; `n` of about 0.85 × radius gives a closed wall of green. |
| `hills` | `radius = 260, arc = [0, 2π], height = 38, layers = 3, color = '#55786a', haze = '#b7ccd6'` | unlit hazy silhouettes, ignore fog. Needs camera `far` ≥ 320 (default 400 is fine). Recolour for dusk / night (`color: '#2b3550', haze: '#55607a'`). |

```js
env.tree({ kind: 'angsana', x: -13, z: 9, h: 11 });
env.palm({ kind: 'coconut', x: -9, z: -5, h: 10, lean: .22, leanDir: .5 });
env.hills({}); env.treeLine({ radius: 150, n: 110 });
```

## 3. Street and garden furniture

| function | options (defaults) | size (w × h × d), anchors, notes |
| --- | --- | --- |
| `lampPost` | `style = 'street' \| 'park' \| 'heritage', on = false, light = false, h, arm = 1.8, color, intensity, lightColor` | street: 9 m galvanised column, arm and LED head reach toward +z (use `ry` so +z points over the road). park: 4 m post-top lantern. heritage: 3.6 m cast-iron lantern. `on` = emissive only. `light: true` adds ONE real light without shadows (street: spot 320 cd, others: point 45), also in `userData.light`. `anchors.lamp`. |
| `powerPole` | `h = 9.5, material = 'concrete' \| 'timber', arms = 2, transformer = false, lamp = false, on = false, light = false, intensity = 220, lightColor` | cables run along local x, cross-arms along z, lamp arm toward +z. `anchors.wires = [[x, y, z] × 6]` (4 when `arms: 1`), `anchors.lamp`. |
| `powerLines` | `points = [[x, z], …], h = 9.5, poles = true, sag = .9, arms = 2, lamps = false, on = false, side = 1, material, transformer = index` | the easy way: a pole at every point, turned to follow the run, joined by sagging cables. `lamps: true` gives every pole a street lamp on the right-hand side of the run (`side: -1` = left; `on` lights them). `userData.poles` = pole groups, `anchors.poles = [[x, 0, z]]`, `anchors.perches = [{ x, y, z, ry }]` = the lowest point of the first top wire in every span (for `birds({ line: true })`). |
| `roadSign` | `kind = 'parking' \| 'stop' \| 'speed' \| 'noentry' \| 'noparking' \| 'warning' \| 'giveway' \| 'pedestrian' \| 'oneway' \| 'text', text, h = 2.1, size = .6` | faces +z. `'stop'` reads BERHENTI; `'speed'` shows `text` (default 30); `'warning'` a yellow diamond with `text` (default !); `'text'` a white board, lines split by `\|` (default `'ZON AMBIL\|PICKUP'`). |
| `streetSign` | `text = 'JALAN BUNGA RAYA 2', sub, color = '#1f6b46', h = 2.5, w = 1.05` | two-sided name blade that sticks out toward +x; read it from ±z. |
| `bollard` | `style = 'steel' \| 'concrete' \| 'striped' \| 'heritage', h, color` | heights 0.9 / 0.7 / 1.0 / 0.95. |
| `bench` | `style = 'park' \| 'modern' \| 'concrete', w = 1.6, wood, color` | park: 1.6 × 0.87 × 0.62 with backrest; modern / concrete: backless, 0.45 high. Sitters face +z. `anchors.seats = [[x, .455, z], …]` (one per 0.55 m), `anchors.seat`. |
| `picnicTable` | `w = 1.8, wood` | 1.8 × 0.76 × 1.66, A-frame with two fixed benches. `anchors.seats` (4) + `anchors.seatRy` (matching facing angles), `anchors.top = .76`. |
| `parasol` | `color = '#f3ead8', stripe = null, r = 1.5, h = 2.5, open = true, base = true, sides = 8, tilt = 0, pole = 'wood' \| 'steel'` | canopy rim clearance ≈ h − 0.3 r − 0.16 (1.89 m by default). `stripe` = colour of alternate panels. `open: false` = furled. |
| `cafeSet` | `chairs = 2, parasol = false, color = '#2f4a3c', top = 'wood' \| 'marble' \| 'metal', wood (timber tint), r = .35, parasolColor, parasolStripe, parasolR = 1.35` | round bistro table (top 0.75) + metal chairs. `anchors.seats = [[x, .465, z], …]`, `anchors.seatRy`, `anchors.top`, `anchors.table`. Footprint Ø 1.8. |
| `stringLights` | `points = [[x, y, z], …], sag = .35, on = true, spacing = .45, color = '#ffd9a0', colors = null, light = false, intensity = 14, lightColor = '#ffd9a0', bulb = .034` | festoon bulbs on a sagging wire between the points (local). `colors: [...]` = multi-colour. 3 draw calls. `light: true` adds one point light at the centre. |
| `bin` | `style = 'wheelie' \| 'park' \| 'recycle', color, wood` | wheelie 0.61 × 1.02 × 0.8 (green); park slatted Ø 0.56 × 0.85; recycle = three labelled units KERTAS / KACA / TIN & PLASTIK, 1.64 × 1.09 × 0.52, labels on +z. |
| `mailbox` | `style = 'post' \| 'pillar', color = '#b3302a', number` | house letter box on a post (1.22 high, slot on +z, optional house number) or a generic public pillar box (1.26 high, SURAT / MAIL). |
| `fireHydrant` | `color = '#c8281e', cap` | 0.42 × 0.82. Yellow is also common: `color: '#e2b21e'`. |
| `trafficCone` | `h = .7, color` | |
| `bicycleRack` | `n = 4, gap = .65, h = .8, color` | hoops in a row along x; `anchors.slots = [{ x, z, ry }]` for bicycles (parallel to z). |
| `clothesline` | `w = 4, h = 1.85, lines = 3, clothes = 8, colors` | two T-posts `w` apart along x, towels / shirts / sarongs with pegs. |
| `gardenTap` | `hose = true, h = .75, hoseColor` | concrete post, brass tap on +z, coiled hose beside it. `anchors.tap`. |
| `flagPole` | `h = 7, flag = false \| true \| colour, color` | plain pennant only (`true` = brand plum). |
| `pond` | `w = 5, d = 3.5, rim = 'stone' \| 'none', lilies = true, reeds = true, color` | irregular reflective water at y = 0.06, stone rim, lily pads, reeds. Sits on the ground (not sunk). `anchors.poly`. |
| `fountain` | `r = 1.6, jets = true, stone = '#d9d3c6'` | round basin (wall 0.48 high) with a raised bowl, 1.8 high with jets. |
| `rockery` | `w = 2.4, d = 1.6, n = 8, plants = true` | group of rocks with tufts and a croton. |
| `paddy` | `w = 30, d = 20, rows = .32, stage = 'green' \| 'gold'` | rice field patch for a kampung backdrop: water, planted rows (max about 7,000 plants), earth bunds. |

```js
env.lampPost({ style: 'street', x: 0, z: 4.1, ry: Math.PI, on: true });             // arm over a road that lies on the −z side
env.powerLines({ points: [[-30, 7.9], [-2, 7.9], [26, 7.9]], transformer: 1 });
const b = env.bench({ x: -6, z: 80, ry: .25 });                                      // people.person({ pose: 'sit', parent: b, x: sx, z: sz, seatH: sy })
env.stringLights({ points: [[-5, 3.7, 8], [1, 3.9, 8.4], [7, 3.7, 8]] });
```

## 4. Small animals (heads toward +z)

| function | options (defaults) | notes |
| --- | --- | --- |
| `cat` | `color = 'orange' \| 'black' \| 'white' \| 'grey' \| 'tabby' \| 'calico' \| 'cream' \| css colour, pose = 'sit' \| 'walk' \| 'lie'` | sit 0.44 high, walk 0.38 high × 0.7 long, lie 0.17 high. About 20 draw calls. |
| `chicken` | `kind = 'hen' \| 'rooster', pose = 'stand' \| 'peck', color` | hen 0.43 high, rooster 0.52 with comb and sickle tail. About 18 draw calls. |
| `birds` | `n = 5, kind = 'sparrow' \| 'pigeon' \| 'myna' \| 'dove', w = 1.6, d = 1, line = false` | whole flock in 5 draw calls. Scattered on the ground over `w × d`; `line: true` = perched in a row along local x at y = 0: on a power line use `env.birds({ line: true, parent: lines, ...lines.userData.anchors.perches[0] })`, on a roof edge set `y` yourself. `anchors.birds`. |

## Pitfalls / tips

- `from` / `to` / `points` of the ground kit and `powerLines` are `[x, z]` pairs; only `stringLights` points are `[x, y, z]`.
- Objects standing on a `sidewalk` need `y: .15`; on a `lawn` `y: .05`. Nothing is lifted automatically.
- A `lawn` grows grass cards over its whole area: everything laid flat on it (`path`, `pond`, `fountain`, `flowerBed`, a paved pad) must be listed in its `clear` option.
- `road({ kerbs })` runs the kerb along the whole length on both sides. Where a parking row, a side road or a driveway joins, leave `kerbs` off and place `kerb({ from, to })` pieces yourself (kerb centre line = road edge + 0.075).
- The `drain` hides (depth-masks) whatever ground lies under its channel, including a `sidewalk` slab: do not run a sidewalk across it, put it beside it.
- `ground()` is a hard-edged rectangle unless you pass `soft`. Use `soft: 2–3` for any earth, sand or gravel area on grass, then overlap `patch()`es and `grassTufts()`.
- `hills` are unlit: at dusk or night pass darker colours, or they glow on the horizon.
- `treeLine` and `hills` are rings around their own origin: create them once at the scene centre. For a street closed by buildings use `arc` to cover only the open directions.
- Real lights are expensive: use `on: true` (emissive) everywhere and `light: true` on at most 2–4 fittings near the camera. Night scenes: `on: true` for `lampPost`, `powerPole({ lamp: true })`, `stringLights`.
- A `rain` or `flame` tree is 15–20 m across. Use `h` (not `s`) to size trees and palms; `angsana` at `h: 10–12` is the usual street tree, `frangipani` and potted plants suit shop fronts.
- Everything random comes from the seeded `rnd()`: adding or removing one env call changes the look of the plants created after it.
- Leaf cards are alpha-tested and double-sided; they cast proper shadows but are not suited to extreme close-ups (closer than about 1.5 m).
- Signage text is canvas-drawn with the brand fonts; only generic signs exist (no third-party brands).
- Rough cost: tree 4–5 draw calls and 10–30k triangles, palm 4–6 draw calls and about 20k triangles, shrub 3–4, bench about 25, cafeSet about 12, lawn 3 (plus up to 84k triangles of grass cards), street lamp 6, treeLine 6 (about 2.8k triangles per tree). The whole review scene (street + park + kampung) is about 1,400 draw calls and 1.3M triangles.
