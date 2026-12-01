# `town` — ready-made surrounding buildings and backdrops (`lib/town.js`)

World files: `import { town } from './lib/index.js'` then `town.shoplotRow({ ... })`.
Everything here is scenery AROUND the world's own shop (which is built with `arch`). Neighbouring shops (shoplots and mall shops)
have a real but simple room behind the glass: floor, luminous ceiling, shelf-lined walls and a few pieces of furniture that match
the trade (gondola shelves and cashier, cafe counter and tables, laundry machines, clothes racks and mannequins, barber chairs).
They are meant to be looked INTO from outside, not entered. Upper windows are painted glass (reflection, curtains, blinds).

Common to every builder
- `name(opts = {}) → THREE.Group`, placement keys `{ parent = scene, x, y, z, ry, s }`, metres, **street facade faces +z**.
- `lit: false | true` — windows, signs and lamps glow (emissive only, no real lights are created) for dusk / night scenes.
- `group.userData.size = { w, h, d }`, `group.userData.anchors` (local coordinates) as listed below.
- Each building is merged per material: the number in brackets is its mesh count (= draw calls, ×2 with a shadow pass).
- Deterministic (`rnd()`): which windows are lit / curtained depends on build order.

## 1. Shoplots

### `shoplot(opts)` [≈30 meshes, 3k triangles] — one Malaysian shop-office unit
| option | default | notes |
| --- | --- | --- |
| `w`, `d` | `6.1`, `18` | unit width, total depth |
| `storeys` | `2` | 2 or 3 (ground 3.8 m + 3.3 m per upper floor; 2 storeys ≈ 8.0 m to parapet top, 3 ≈ 11.3 m) |
| `color`, `trim` | `'#e8dcc0'`, `'#f6f2e8'` | wall plaster, columns / bands |
| `sign` | `SHOP_SIGNS[0]` | `{ text, sub, bg, fg, interior }` or `false` (blank band). Band is 1.15 m high above the walkway |
| `shutter` | `'open'` | `'open' | 'half' | 'closed'` roller shutter (`shutterColor = '#9aa4ab'`) |
| `glass` | `true` | `true` = glazed shopfront with double door and BUKA/OPEN plate; `false` = open-front shop with cartons |
| `interior` | from sign | what is inside: `'goods' 'machines' 'cafe' 'fashion' 'books' 'optik' 'gifts' 'clinic' 'tailor' 'barber'` (wall cards + furniture) |
| `roomDepth` | `5.5` | depth of the visible shop room behind the shopfront line (clamped so 2 m of solid building stays at the back; a closed shutter has no room) |
| `aircon` | `true` | compressors on the upper facade |
| `kakiLima` | `true` | covered five-foot way, 2.2 m deep, with columns and beam |
| `roof` | `'flat'` | `'flat'` (parapet, water tank) or `'pitched'` (tiled, `roofColor = '#a5492f'`) |
| `groundH`, `upperH` | `3.8`, `3.3` | storey heights |
| `lit` | `false` | |

Origin = centre of the footprint. Column faces / signboard are at `z = +d/2`; the shopfront glass line is 2.2 m behind it.
Anchors: `front [0,0,d/2]`, `shopfront [0,0,d/2-2.2]`, `walkway [0,0,d/2-1.1]`, `sign [0, 4.0, d/2+.13]`.

### `shoplotRow(opts)` — terrace row with an optional gap for YOUR shop
| option | default | notes |
| --- | --- | --- |
| `units` | `5` | a number, or an array of per-unit `shoplot` option bags (`[{}, { storeys: 3 }, { sign: {...}, w: 7 }]`) |
| `gapFor` | `null` | `{ w, at }`: leave a gap `w` metres wide before unit index `at` (default: the middle; `at: 0` / `at: units.length` put it at an end) |
| `unitW`, `d`, `storeys`, `roof`, `kakiLima`, `lit` | `6.1, 18, 2, 'flat', true, false` | defaults for all units |
| `signOffset` | `0` | shifts the built-in rotation of colours / signs / shutter states (use different values for two rows) |

**With `gapFor` the gap is centred on the row's local x = 0** (so place the row at your shop's x; your shop front should sit at
row-local `z = +d/2`). Without a gap the whole row is centred on x = 0.
`userData.units` = the unit groups, `userData.size = { w (units + gap), h (tallest unit), d }`.
Anchors (row-local): `front [0,0,d/2]`, `left [xMin,0,0]`, `right [xMax,0,0]`, and with a gap `gap { x: 0, z: 0, w, d }` (centre of the plot).

```js
const row = town.shoplotRow({ z: -9, units: [{}, {}, { storeys: 3 }, {}, { roof: 'pitched' }], gapFor: { at: 2, w: 12.2 } });
// the gap spans x −6.1…+6.1, z −18…0 in world space; the neighbours' column line is at world z = 0
```

### `SHOP_SIGNS` — 10 generic sign presets
`KEDAI RUNCIT MAJU JAYA`, `DOBI LAYAN DIRI 24 JAM`, `KLINIK SEJAHTERA`, `KOPITIAM PAK LONG`, `FARMASI SIHAT`, `KEDAI JAHIT MAWAR`,
`ALAT TULIS & FOTOSTAT`, `BUTIK SERI ANGGUN`, `KEDAI GUNTING RAMBUT`, `RESTORAN SELERA KAMPUNG`. Use `sign: town.SHOP_SIGNS[3]`.
Each preset carries a matching `interior`. For your own sign pass `{ text, sub, bg, fg, interior }` (defaults: no `sub`, navy `bg` `'#1d3557'`, white `fg`, `interior: 'goods'`).

## 2. Houses

### `terraceHouse(opts)` [≈19 meshes] — Malaysian link house with front yard
`{ w = 6.7, d = 12, storeys = 2 (or 1), color = '#efe5d2', trim = '#fbf8f1', roof = '#a5492f' (tile colour), porch = true,
gate = true, car = false, carColor = '#8c2f39', yard = 5.5, aircon = true, mirror = false, lit = false }`
Tiled gable roof (ridge along x), car porch canopy on two columns, balcony with railing, sliding door with grille, boundary walls,
sliding bar gate, gate lamp, letter box. `car: true` parks a plain compact car (simple boxy stand-in) in the porch; for a car near
the camera leave `car: false` and park a `vehicles.*` car on `anchors.porch`.
Footprint depth = `d + yard` (17.5 m): house body at the back, **gate line at `z = +size.d/2`**. Height ≈ 8.9 m (2 storeys).
Anchors: `front [0,0,size.d/2]` (gate line), `houseFront [0,0,z of the facade]`, `door`, `porch` (where the car stands).

### `terraceRow(opts)`
`{ n = 4, units = null (array of per-house option bags), unitW = 6.7, d = 12, storeys = 2, gapFor = null ({ w, at }),
colors = [4 wall colours], roof = '#a5492f', lit = false }` — houses are mirrored alternately; gap rules and anchors exactly as
`shoplotRow` (`gap.d` = 17.5).

```js
town.terraceRow({ x: 40, z: -30, n: 5, units: [{}, { car: true }, {}, { car: true, carColor: '#d8d8d4' }, {}] });
```

### `kampungHouse(opts)` [≈9 meshes] — timber village house on stilts
`{ w = 8, d = 7, color = '#9c6b45' (boards), trim = '#efe3c2', roof = 'zinc' | 'tile', roofColor = null, stilt = 1.5,
wallH = 2.8, lit = false }` — steep gable roof with overhang and barge boards, shuttered windows, front verandah (anjung) with
its own small gable, railings and stairs. Painted variants look good: `color: '#7d9a80'`, `'#6f86a0'`, `'#c9b17a'`.
Origin = centre of the MAIN BODY (w × d); verandah + stairs project about 4.6 m beyond `z = +d/2`. Height ≈ 7.1 m.
Anchors: `front [0,0,z at the foot of the stairs]`, `verandah [0, 1.35, z]`, `door [0, 1.5, d/2]`, `floor` = 1.5 (number).

## 3. Mall interior

### `mallShell(opts)` [≈185 meshes, 19k triangles] — concourse around a gap for YOUR shop
| option | default | notes |
| --- | --- | --- |
| `w`, `h` | `46`, `6.5` | overall width, ceiling height |
| `shopGap` | `{ w: 16, d: 12 }` | your shop's plot, on the −z side, facing +z |
| `d` | `shopGap.d + 11 + oppDepth` (= `26`) | overall depth = gap + concourse + opposite shops. Leave it unset to keep an 11 m concourse for any gap depth |
| `shopH` | `4.6` | clear height of your shop opening; a plaster bulkhead fills from there up to `h` |
| `island` | `'planter'` | middle of the concourse: `'planter'` (two low hedge planters with benches left and right, the axis in front of your shop stays clear), `'void'` (floor opening with glass balustrade, lower level visible), `'none'` |
| `lit` | `true` | emissive ceiling lights, coves, shop windows |
| `light` | `false` | `true` adds 3 real PointLights (no shadows) under the ceiling |
| `floorColor`, `accent` | `'#efe9df'`, `'#5b5148'` | floor tile and border bands |
| `oppDepth` | `3` | depth of the shop shells across the concourse |

Layout with defaults (local z): your plot `z = −13…−1` (front line `z = −1`), concourse `z = −1…+10`, opposite shop fronts at
`z = +10`. In general: `frontZ = −d/2 + shopGap.d`. Neighbour shops stand on both sides of the gap and at both ends. **The floor
only covers the concourse and the gap is open to the sky: lay your own floor, walls, ceiling and fascia in the gap.** The floor's top
surface is exactly y = 0, so do not put another ground plane under the mall (z-fighting).
`userData.parts = { floor, ceiling, bulkhead, opposite, sides, neighbours, voidRail, columns, signs }` (Groups). For a cut-away
view from above: `hide: [P.ceiling, P.bulkhead]`; for a view from the +z side also hide `P.opposite`.
Anchors: `shop { x, z (centre of the plot), w, d, frontZ, clearH }`, `concourse { z0, z1, zc }`, `view [0, 1.6, z]` (a camera
position on the far side of the concourse, looking toward −z at the shop).
Fascia names used: `KEDAI BUKU`, `OPTIK`, `JAM & HADIAH`, `KAFE`, `FESYEN`, `ALAT TULIS`, `KASUT & BEG`, `TELEFON & GAJET`, `BUTIK`, `PASARAYA`, `MEDAN SELERA`.

```js
const mall = town.mallShell({ shopGap: { w: 18, d: 14 } }), A = mall.userData.anchors, P = mall.userData.parts;
// build the shop centred on (A.shop.x, A.shop.z), front at z = A.shop.frontZ, max height A.shop.clearH (anchors are mall-local:
// add the mall's own x / z if you moved it)
finish({ hero: { pos: [2, 1.65, A.view[2]], look: [0, 2.4, A.shop.frontZ], fov: 66 },
         top: { pos: [0, 40, 28], look: [0, 0, -4], fov: 42, hide: [P.ceiling, P.bulkhead] } });
```

### `mallShopfront(opts)` [≈13–20 meshes] — one neighbouring mall shop (used by `mallShell`, usable alone)
`{ w = 8, h = 6.5, shopH = 3.6, fasciaH = 1.0, depth = 3, roomDepth = 4.8 (clamped to depth − .2), name = 'KEDAI BUKU',
kind = 'books' (interior, see shoplot), lit = true, fascia = '#2b2b30', fg = '#ffffff', stone = '#e9e4da', entrance = 2.4 }`.
Glazed front with an open entrance, window plinths with stock or mannequins, floating fascia letters (they glow when `lit`).
Furniture inside appears when `depth` ≥ 3.6 (in `mallShell`: the shops beside your gap; the shallow ones across the concourse
only have window displays). Origin = centre of the FRONT line on the floor; the body extends `depth` toward −z. Anchor `entrance [0,0,0]`.

## 4. Skyline and far backdrops

### `skyline(opts)` [≈22 meshes in total]
`{ radius = 120, arc = [-70, 70] (degrees, 0 = straight behind, i.e. −z), count = 18, style = 'city' | 'suburb', lit = false,
haze = .55 (0–.8, blend toward hazeColor), hazeColor = '#c6d6e6' (day) / '#1b2540' (lit) }`
Blocks 20–90 m tall (`'suburb'`: 14–44 m) on an arc at 0.85–1.3 × radius around the group origin. They do not cast shadows.
Facades are painted (balconies with laundry and air-cons, ribbon windows, curtain wall) with corner piers and fins for relief.
With `lit` the blocks become dark hazy silhouettes with scattered lit windows.
Set `hazeColor` to your sky's horizon colour. For a full ring use `arc: [-180, 180], count: 40`.

### `apartmentBlock({ floors = 12, w = 32, d = 14, color = '#f1e7d6', style = 'apt' | 'punch' | 'strip', lit, haze = 0, hazeColor })` [7]
### `officeTower({ floors = 20, w = 24, d = 24, color = '#e6f0f5', lit, haze = 0, hazeColor })` [6] — glass tower on a 9.6 m podium, mast on top
Floor height 3.2 m. Painted facades: meant for 40 m and further. Anchor (apartment): `entrance`.

### `mosque({ color = '#f4f0e6', dome = '#c9a03a', trim = '#2f7d6a', minarets = 1 | 2, w = 16, d = 16, lit })` [7]
Prayer hall 7 m high, onion dome with finial (top ≈ 15 m), four corner domes, arched windows, portico, minaret 21 m.
Anchors: `entrance`, `door`. Scale with `s` for a smaller surau-like building.

### `waterTank({ h = 22, r = 5, color = '#dcd9d0' })` [4] — elevated mushroom-type concrete tank (no `lit`, no anchors)
### `billboard({ text = ['RUANG IKLAN', 'UNTUK DISEWA'], sub = 'Advertising space available', w = 9, h = 4.5, poleH = 8, bg = '#f4f1e8', fg = '#1d3557', lit })` [5]
`text` = one string or an array of lines (short lines print bigger); `text: null` = blank face; `sub: null` = no small line.
The face looks toward +z. Anchor `face [0, poleH + h/2, .25]`.
### `busStop({ w = 4.2, d = 1.7, color = '#2f6f8f', sign = true, lit })` [10]
Shelter with bench, glass back, poster panel (`JAGA KEBERSIHAN`), `HENTIAN BAS` pole sign. Open side faces +z (the road).
Anchors: `seat`, `seats` (3 × `[x, .48, z]`, people face +z), `wait [x, 0, z]`.

## 5. Small local structures
### `gerai({ w = 3, d = 2.2, color = '#2f7d6a', text = 'GERAI MAK TEH', sub = 'Nasi Lemak · Kuih · Air Balang', stools = true, lit })` [17]
Roadside stall: zinc roof on timber posts, counter 0.9 m, glass food case, drink dispensers, gas cylinder, banner. Customers stand at +z.
Anchors: `worker { x: 0, z: 0, ry: 0 }`, `customer { x: 0, z: d/2 + .7, ry: π }`, `top` = 0.9.
### `wakaf({ w = 3, color = '#8a5d3b', roof = '#7a4a34' })` [4] — timber pavilion, raised floor 0.55 m, two-tier roof, 5 m tall; entrance on +z
Anchors: `floor [0, .55, 0]`, `seat [0, .55, -w/4]` (people sit on the floor), `front`.
### `parkPavilion({ w = 6, d = 4, color = '#3d4a52', roof = '#b9c0c4' })` [5] — steel shelter with a picnic table
Anchors: `seats` (4 × `[x, .47, z]`), `seat`, `top` = 0.78.
### `guardHouse({ w = 2.6, d = 2.6, color = '#e9e3d6', trim = '#33414a', boom = true, boomLen = 4.5, lit })` [19]
Guard post with `PONDOK PENGAWAL / SECURITY` sign and a striped boom arm reaching toward +x (lowered). Anchors: `guard { x, z, ry }` (inside), `door`, `boomEnd`.

## Pitfalls / tips
- Row gaps are centred on the row's x = 0; the neighbours' facade line is at row-local `z = +d/2`. Put the row at
  `z = yourFrontZ − d/2` so your shop front lines up with the neighbours' columns (or 2.2 m back to line up with their glass).
- `terraceHouse` / `terraceRow`: `size.d` includes the 5.5 m front yard; the gate line (not the house wall) is at `+size.d/2`.
- `kampungHouse` is not centred in z: keep about 5 m free in front (+z) for the verandah and stairs.
- Skyline: 90 m towers at radius 120 fill a lot of sky. For a calmer backdrop use `radius: 180–260` (stay inside the camera
  `far`, 400 m by default from the camera) or `style: 'suburb'`. Add scene fog or `haze: .7` to push them back further.
- `mallShell` with `island: 'void'`: a camera at `anchors.view` looks across the balustrade (rail top 1.12 m), which hides the
  shop floor. For a clear hero shot keep the default `'planter'` (or `'none'`), or raise the camera above 2.5 m.
- `mallShell` is an interior: light it yourself (`light: true`, or your own lights / environment) and do not put a sun over it.
- Glass in shopfronts and bus stops is transparent (`depthWrite: false`). Shop rooms are simple (painted shelf walls + blocky
  furniture): convincing from the street or the concourse (4 m and further), not for a camera inside the neighbour's shop.
- `wakaf`, `parkPavilion` and `waterTank` have no `lit` option (nothing in them glows).
- `lit: true` only changes materials. Add your own real lights (e.g. one warm light under a kaki lima) for light spilling out.
- Do not scale buildings non-uniformly; use the `w`, `d`, `storeys`, `floors` options instead.
- Signs are textures on the +z face; mirroring a building with a negative scale would mirror its text (`terraceHouse({ mirror })`
  is safe: it carries no text).
