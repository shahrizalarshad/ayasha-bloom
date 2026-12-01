# `arch` — building elements for THE SHOP (`lib/arch.js`)

World files: `import { arch } from './lib/index.js'; const { M } = arch;`. Test sheets: `test-arch.js` (three buildings), `test-arch-kit.js` (every part).
Every builder is `arch.name(opts = {}) → THREE.Group`, takes `{ parent, x, y, z, ry, s }`, sets `userData.size = { w, h, d }` and `userData.anchors`. Metres, y up, front / outside = +z. No builder creates lights. Nothing is added at import time.

## 1. Materials `M` (cached `MeshStandardMaterial`s that tile in real metres)

| walls | floors | roofs / other |
| --- | --- | --- |
| `M.plaster(color = '#efe9df')` | `M.floorWood(variant = 'oak', { along: 'z' \| 'x' })` variants `oak walnut light dark teak ply` or a hex | `M.roofTile(color = '#a5492f')` |
| `M.brick(color = '#a65a3e')` | `M.floorTile(color = '#e4dfd5', size = .6)` | `M.zinc(color = '#b3b8bc')` corrugated sheet |
| `M.timber(color = '#8a5f3c', { dir: 'v' \| 'h', board: .14 })` | `M.terrazzo(color = '#e2ddd3')` | `M.attap(color = '#8a7452')` thatch |
| `M.concrete(color = '#b7b4ae')` | `M.polishedConcrete(color = '#a9a7a2')` | `M.ceilingTile(color = '#f1efea')` 0.6 m grid |
| `M.corrugated(color = '#2f6f8f', { pitch: .28 })` container steel | `M.marble(color = '#f0ede8')` | `M.fabric(color = PLUM, stripe = null)` |
| `M.paintedPanel(color = '#e8e4dc')` 1.2 × 2.4 sheets | `M.carpet(color = '#7c6a72')`, `M.deckBoards(color = '#96694a', { along })` | `M.glass({ tint = '#cfe6ea', opacity = .2 })`, `M.frameMetal(color = '#2b2b2e')`, `M.steel()`, `M.paint(color, rough = .6, metal = 0)` |

- The textures repeat correctly on everything built by `arch` (its geometry has UVs in metres) and on `arch.mbox(...)`.
- On an ordinary 0..1-UV surface (core `box`, `panel`, a plane) use a fitted copy: `arch.tileTo(M.brick(), wMetres, hMetres)`, or pass `{ w, h }` as the last argument: `M.plaster('#fff', { w: 4, h: 3 })`.
- `arch.mbox(w, h, d, material, x, y, z, parent)` = core `box` with metre UVs; `material` may be an array `[+x, −x, top, bottom, +z, −z]`.
- Materials are shared and cached: never change one in place; `.clone()` first. Glass is transparent, `depthWrite: false`, and never casts a shadow.

## 2. Walls, rooms, floors, ceilings

### `arch.wall({ from = [-3, 0], to = [3, 0], h = 3.6, t = .2, outer, inner, openings = [], base = 0, below = .15, skirting = true, cornice = false, flip, trimColor = '#f3f0ea', threshold })`
Straight wall between two `[x, z]` points (in the group's local frame). **Outer face = right-hand side when walking from → to** (`flip: true` swaps). `base` = floor level; the wall also runs `below` under it so it meets lower ground. Skirting and cornice are on the inner face. `outer` / `inner` default to plaster.
`userData`: `frame` (group at `from`: +x along the wall, +z outward), `len`, `openings` (one group per opening, `userData.at / type`, doors also `userData.leaves`), `anchors.mid`.

**Openings** `{ type, at | c, w, h, sill, ...}`: `at` = distance from `from` to the opening CENTRE (default: middle), or `c` = offset from the wall centre.

| type | default w × h, sill | extra options |
| --- | --- | --- |
| `'open'` | 1.2 × 2.2, 0 | `trim: true \| '#hex'` slim lining frame |
| `'door'` | 0.9 × 2.1, 0 | `leaf: 'timber' \| 'glass' \| 'panel'`, `open` 0..1 (1 = 90°), `swing: 'in' \| 'out'` (in = toward the inner side), `hinge: 'left' \| 'right'`, `double` (auto when w > 1.35), `color`, `frame` |
| `'window'` | 1.2 × 1.2, 0.9 | `style: 'fixed' \| 'casement' \| 'louvre' \| 'shutters'`, `open` 0..1 (shutters default .85), `frame`, `cols`, `rows`, `glass: { tint, opacity }`; shutters (timber, Malay house): `color`, `glazed`, `balustrade` (m; default .8 carved kekisi when sill < .3) |
| `'glass'` | 3 × 2.6, 0 | fixed floor glazing: `bays`, `transom`, `frame`, `glass` |
| `'shopfront'` | 6 × 3.2, 0 | all `shopfront()` options except `sign` |
| `'shutter'` | 3 × 3, 0 | roller shutter: `open` 0..1, `color` |

### `arch.room({ w = 12, d = 10, h = 3.6, t = .2, outer, inner, floor, ceiling = 'plain', walls = {}, below = .15, skirting = true, cornice = false })`
Rectangular shell centred on the origin; **w × d are OUTER sizes**, front wall on +z. `walls: { front | back | left | right: { outer, inner, openings, h, skirting, cornice } | false }`. `floor`: a material (default `M.floorTile()`) or `false`. `ceiling`: `'plain' | 'grid' | 'exposed' | 'timber'`, or `{ type, color, material, y }`, or `false`; its underside is at `h − .06`.
Opening `at` runs **left → right as seen from OUTSIDE that wall**: front from the −x corner, back from the +x corner, right wall from the front, left wall from the back. Side walls sit between the front and back walls, so their length is `d − 2t`.
`userData.parts = { front, back, left, right, floor, ceiling }`, `userData.inner = { w, d, h }`, anchors `centre front back left right top`.

```js
const shop = arch.room({ w: 16, d: 12, h: 4, outer: M.plaster('#ece5d8'), floor: M.terrazzo(), ceiling: 'exposed',
  walls: { front: { openings: [{ type: 'shopfront', w: 12, h: 3.4, door: 'double', doorOpen: .8 }] },
           left: { outer: M.brick(), openings: [{ type: 'window', at: 3, w: 1.8, h: 1.5, style: 'casement' }] },
           back: { openings: [{ type: 'door', at: 2, leaf: 'panel' }] } } });
const roof = arch.flatRoof({ y: 4, w: 16, d: 12 });
// cut-away shot: finish({ top: { ..., hide: [roof, shop.userData.parts.ceiling] } })
```

### `arch.floor({ w = 6, d = 5, t = .15, material, edge })` — slab, TOP at the group's y. · `arch.ceiling({ w = 6, d = 5, y = 3.4, type = 'plain', color, material })` — `y` = underside height. `grid` = 0.6 m suspended tiles; `exposed` = painted soffit, beams along z, two round ducts and conduits along x (hangs .78 below `y`); `timber` = boards on joists (hangs .25). `userData.drop` = that hang.
### `arch.beam({ from, to, y = 3.2, w = .25, h = .4, material })` (`y` = underside) · `arch.column({ shape = 'square' | 'round', w = .35, h = 3.6, base = true, material })`

## 3. Shopfront and standalone openings (no wall around them; outside = +z; origin on the floor at the centre)

### `arch.shopfront({ w = 6, h = 3.4, door = 'double' | 'single' | 'sliding' | 'none', doorOpen = 0, doorAt = 0, doorW, doorH = 2.4, transom = true, bays, base = .12, frame = '#2b2b2e', baseColor, glass, swing = 'in', sign })`
Slim metal frames, kerb under the glazing, glass doors with long pull handles (sliding doors hang from a head track, no handles), transom lights above `doorH` when h > 2.95. `doorAt` = x offset of the door centre; `doorW` defaults 1.9 (double, sliding) or 1.0 (single); `bays` = panes per side zone (default about one per 1.5 m). `sign: true | { h = .9, depth = .16, color = '#2f2a2d', material }` adds a plain fascia board ABOVE h.
`userData.leaves` (door pivot groups), `anchors.door = [x, 0, 0]`, `anchors.doorW`, `anchors.sign` = centre of the fascia's front face, `userData.signSize = { w, h }`.

```js
const sf = arch.shopfront({ z: 6, w: 8, h: 3.4, door: 'sliding', doorOpen: 1, sign: { h: 1 } });
const [sx, sy, sz] = sf.userData.anchors.sign; brandSign(5, .8, sx, sy, sz + .05, 0, sf, { glow: .6 });
```

- `arch.door({ w = .9, h = 2.1, t = .12, ...door options })` · `arch.window({ w = 1.2, h = 1.2, sill = .9, t = .12, ...window options })` (origin on the FLOOR under the window)
- `arch.rollerShutter({ w = 3, h = 3, open = 0, color = '#b9bcc0' })` — slatted curtain, guides, 0.34 m head box above `h`.
- `arch.awning({ w = 4, depth = 1.2, style = 'fabric' | 'striped' | 'metal' | 'glass', drop, color, stripe = '#f6efe4', frame })` — **origin = centre of its top back edge ON THE WALL** (give `y` = fixing height, `z` = wall face); projects +z and falls by `drop` (.45 fabric, .3 metal, .1 glass). Fabric has a 0.2 m valance. Glass needs 0.75 m of wall above it for the tie rods; metal needs 0.7 m below for the brackets.
- `arch.canopy({ w = 4, d = 3, h = 2.7, pitch = 6, overhang = .25, color, material, fascia })` — free-standing sheet roof on steel posts, low edge on +z.

## 4. Roofs — origin = centre of the building footprint AT WALL-TOP HEIGHT (`y` = wall height). `w × d` = building footprint.

| function | options (defaults) | notes |
| --- | --- | --- |
| `gableRoof` | `w 8, d 6, pitch 25, overhang .5, ridgeAlong 'x' \| 'z', material M.roofTile(), fascia, soffit, gutter true, gable (material \| false), wallT .2` | closes its own gable triangles with `gable` (give it the wall material) |
| `hipRoof` | `w 8, d 6, pitch 25, overhang .5, material, fascia, soffit, gutter true` | four slopes, ridge along the longer side |
| `monoRoof` | `w 6, d 4, pitch 8, overhang .4, backOverhang (= overhang), material M.zinc(), infill (material \| false), gutter true` | LOW edge on +z; `infill` closes the wedge above the walls |
| `flatRoof` | `w 8, d 6, parapet .6, t .22, pt .15, wall (parapet material), top, coping, soffit, overhang 0` | parapet continues the wall face; `parapet: 0` gives a slab with `overhang`; `anchors.top` = deck surface |
| `malayRoof` | `w 9, d 7, pitch 40, skirtPitch (pitch / 2), overhang .9, gableOver .55, ridgeAlong 'x', material M.zinc('#7d4033'), wood '#5e3d29', trim '#efe4cf', gable` | steep upper slopes + shallow skirts, tebar layar sunburst gables, papan cantik carved fascia, crossed barge boards (silang gunting). Try `material: M.attap()` |

All set `userData.rise` (ridge height above wall top) and `anchors.ridge`. Eaves hang `overhang · tan(pitch)` below wall top (malayRoof: `overhang · tan(skirtPitch)` ≈ .33, plus a .25 carved board).

## 5. Timber house and outdoor structure

- `arch.stilts({ w = 9, d = 7, h = 1.6, spacing = 2.5, post = .2, floorT = .15, color })` — posts on concrete footings, bearers, joists; `h` = FINISHED FLOOR height. Put the house on it with `arch.room({ y: h, below: .15, ... })`. `userData.posts = [[x, z]…]`.
- `arch.stairs({ w = 1.2, rise = 1.6, run = .27, steps, style = 'timber' | 'concrete' | 'steel', railing = true | false | 'steel', color, tread })` — **origin = bottom front edge centre on the ground; climbs toward −z** and meets the upper floor edge at `z = −userData.size.d` (= (steps − 1) · run; steps default `round(rise / .17)`). To land on an edge at z = Z place it at `z: Z + (steps − 1) * .27`. Anchors `top`, `bottom`.
- `arch.railing({ from, to, h = 1, style = 'timber' | 'steel' | 'glass' | 'carved', color, posts = true })` — stands on the group's y.
- `arch.deck({ w = 4, d = 3, h = .45, color, material, railing: null | style, sides = ['left', 'right', 'back'], railH = 1 })` — top at y = h; a solid plinth when h ≤ .3, else posts on pads. Mezzanine recipe: `deck({ h: 2.7, railing: 'steel', sides: ['front'] })` + `stairs({ rise: 2.7, style: 'steel' })`.
- `arch.pergola({ w = 4, d = 3, h = 2.6, slats = 12, post = .12, color })`
- `arch.verandah({ w = 4, d = 2.4, h = 1.2, roofH = 2.3, pitch = 12, overhang = .5, stairsAt = 'front' | null, stairW = 1.2, railing = 'carved' | style | null, color, trim, material })` — anjung: raised porch, mono roof (low edge +z), carved railing, front stairs. **Its back edge (z = −d/2) goes against the house wall**: `z: houseFrontZ + d / 2`, `h` = house floor height. Roof top at the wall is `h + roofH + d·tan(pitch) + .1`; keep that under the house eave (house wall ≥ 3.3 m with the defaults). Anchors `floor`, `door`, `stairsBottom`; `userData.parts = { roof, stairs }`.
- `arch.fence({ from, to, h = 1.2, style = 'picket' | 'steel' | 'mesh' | 'wall' | 'bamboo', color, posts = true, wallH })` (`'wall'` = low masonry wall with piers and a steel grille above `wallH`)
- `arch.gate({ w = 3.6, h = 1.5, style = 'steel' | 'wall' | 'picket' | 'mesh' | 'bamboo', open = 0, leaves = 2, color })` — between two piers (masonry for steel / wall); swings toward −z; `userData.leaves`.

```js
arch.stilts({ w: 12, d: 9, h: 1.6 });
const house = arch.room({ y: 1.6, w: 12, d: 9, h: 3.3, t: .12, outer: M.timber('#7a5234'), inner: M.timber('#b58a5c'), floor: M.floorWood('teak', { along: 'x' }), ceiling: 'timber', skirting: false,
  walls: { front: { openings: [{ type: 'window', at: 2, w: 1.1, h: 1.9, sill: .1, style: 'shutters' }, { type: 'door', w: 1.5, leaf: 'timber', open: .7 }] } } });
const roof = arch.malayRoof({ y: 1.6 + 3.3, w: 12, d: 9 });
arch.verandah({ z: 4.5 + 1.2, w: 4.4, d: 2.4, h: 1.6 });
```

## 6. Shipping container

### `arch.container({ len = 6.06, h = 2.59, wid = 2.44, color = '#2f6f8f', inner, lining, cut = {}, doors = 'closed' | 'open' | 'none', doorOpen = 1.25, floor = true, roof = true, floorMaterial })`
ISO shell, outer size exactly `len × h × wid`: **long axis = x, long "front" side on +z, cargo doors on the +x end, origin at the ground centre. Inside floor is at y = 0.17**, clear height 2.37, inside 5.86 × 2.29 (20 ft). Corner posts, castings, rails, corrugated sides, plywood floor, doors with locking bars (`doorOpen` × 90°; up to 3 folds them back along the sides). `len: 12.19` for 40 ft, `h: 2.9` high cube.
`cut`: `front` / `back` = arrays of `{ at | c, w, h = 2.1 (max 2.3), sill = 0, glazed, type, frame }`: `at` from the −x end on the front, from the +x (door) end on the back; plain hole by default, `glazed: true` = framed fixed glass, or any wall opening `type` (`'door'`, `'window'`, `'shopfront'`…). `left: true` removes the whole −x end wall (or give an array); `right: true` removes the door end (then no doors).
`userData.parts = { front, back, left, right, doors, floor, roof }`, `userData.inner`, `userData.floorY`, anchors `floor`, `doors`, `top`.

```js
const a = arch.container({ color: '#8e2f55', doors: 'open', cut: { front: [{ at: 2.2, w: 3.2, glazed: true }], back: [{ c: 0, w: 5.2, h: 2.3 }] } });
const b = arch.container({ z: -2.44, color: '#d9d2c4', cut: { front: [{ c: 0, w: 5.2, h: 2.3 }] } });   // joined side by side; stack with y: 2.59
arch.deck({ z: 1.22 + 1.6, w: 6.4, d: 3.2, h: .17 }); arch.pergola({ z: 1.22 + 1.6, w: 6, d: 3, h: 2.7 });
```

## 7. Small extras
- `arch.downpipe({ h = 3.6, r = .045, color })` — origin on the ground at the wall face, pipe on +z.
- `arch.airconCompressor()` — generic 0.82 × 0.56 × 0.3 condenser on a wall bracket; origin on the wall at the bottom centre of the unit, projects +z.

## Pitfalls / tips
1. **Floor level**: `room` puts its floor finish 1 cm above the room's y so it never z-fights with a ground plane at y = 0. A bare `arch.floor()` has its top exactly at its y: place it at `y ≥ .01` over ground. For a raised shop use `room({ y: .15 })` (walls reach the ground thanks to `below`) plus a step: `stairs({ rise: .15, w: 2, style: 'concrete', railing: false })`.
2. **Cut-away views**: keep the roof group and `room.userData.parts.ceiling` and pass them to a shot's `hide`. For a container hide `userData.parts.roof`.
3. Roofs, awnings, verandahs, stilts and downpipes are separate groups that you position yourself: roof `y` = wall height (+ floor height on stilts), awning `z` = wall outer face.
4. Outer / inner: for a free `wall`, check which side is outer (right-hand side of from → to). Skirting, cornice and the door swing 'in' are on the inner side.
5. Do not pass `sign` to a `'shopfront'` opening inside a wall (the wall above the opening is the fascia; put `brandSign` on it).
6. Arch materials on core `box()` are stretched unless you use `tileTo` / `{ w, h }` / `arch.mbox`.
7. `arch.window` is a function name: always call it as `arch.window(...)`, never destructure it into a variable called `window`.
8. Wall thickness: masonry .2, timber house .12–.15, container panels are built in. A closed room is dark unless the world adds interior lights (`fx`), because walls and roofs cast real shadows; glass does not.
9. Cost guide (draw calls, measured): empty room ≈ 35, room with 8 openings ≈ 150, shopfront ≈ 9, container ≈ 50 plus its openings, malayRoof ≈ 34, flatRoof ≈ 31, gableRoof ≈ 17, verandah ≈ 28, stairs ≈ 4, a fence or railing run 1–3 (balusters, pickets, slats and louvres are instanced). Triangles are low everywhere (a whole shop shell is under 25 k).
10. Not in this module: mezzanine (use the recipe above), skylight, bifold doors, glass-block wall, planter wall. Text and logos go on with core `panel` / `brandSign`.
