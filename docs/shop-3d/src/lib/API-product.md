# `product` — brick flowers, bouquets, flower boxes, kit boxes, the four order-flow stations

World files: `import { product } from './lib/index.js'` then `product.bouquet({ ... })`.
Every builder is `name(opts = {}) → THREE.Group`, takes the placement keys `{ parent = scene, x, y, z, ry, s }`, works with no arguments, and sets `userData.size = { w, h, d }` and `userData.anchors`. Metres, y up, front = +z. All randomness is seeded (`rnd()`), geometry and textures are cached and shared, so repeated calls are cheap.

Test sheet: `node render.cjs test-product [shot …]` (shots: `sheet bouquets bouquets2 hero heads kit tags tagclose stock assembly assemblyTop wrap wrapTop ready wallStock wallReady`).

## Constants
- `BOUQUETS` = `['thumbelina-bouquet', 'wild-flower-bouquet', 'rose-bouquet', 'pink-bouquet', 'flower-bouquet']`
- `BOXES` = `['wild-flower-box', 'petite-flower-box']`
- `PRODUCTS` = kit-box order (index = `product` option): `0 thumbelina-bouquet, 1 wild-flower-bouquet, 2 wild-flower-box, 3 rose-bouquet, 4 pink-bouquet, 5 flower-bouquet, 6 petite-flower-box`
- `FLOWER_TYPES` = `['rose', 'gerbera', 'cornflower', 'daisy', 'blossom', 'pom', 'tulip', 'lavender', 'babys', 'bell', 'leaf', 'blade', 'fern', 'euc']`

Variant names may be shortened to a prefix: `'rose'`, `'pink'`, `'wild'`, `'thumb'`, `'flower'`, `'petite'`.

## Products

### `bouquet(opts)` — the hero product (hand-held)
| option | default | meaning |
| --- | --- | --- |
| `variant` | `'thumbelina-bouquet'` | one of `BOUQUETS`. Palette / wrap / flower mix follow the real photos: thumbelina = cream wrap, pink bow, small mixed flowers · wild-flower = hot-pink wrap, white tulle, organza skirt, gerberas + lavender + tulips + cornflowers · rose = black wrap, white tulle, red and pink roses, baby's breath · pink = pink wrap, pink / burgundy / peach · flower = black + navy wrap, navy bow, peach and purple |
| `stage` | `'wrapped'` | `'loose'` = bare stems tied with twine, no paper (an assembled bouquet before wrapping) |
| `detail` | `1` | `0` far (1 draw call, ~5k tris) · `1` normal (4 calls, ~15–20k tris) · `2` hero close-up (4 calls, ~27k tris) |
| `look` | random 0–2 | one of three flower arrangements; pass it for a repeatable look |
| `stand` | `false` | `true` adds a ceramic holder; the ORIGIN then becomes the centre of the holder's base (use on shelves and tables) |

- Size: about 0.40 wide × 0.38 deep × 0.50 tall (`loose`: 0.30 wide).
- **Origin = the grip** (hand-held contract): the wrapped handle runs from y = −0.10 to +0.05, flowers reach about y = +0.40. Front (bow, open face of the wrap) = +z. With `stand: true` the group is 0.52 tall from its base.
- Anchors: `grip [0, y0, 0]`, `base` (bottom of the handle), `top`, `tag [.07, y0 + .05, .07]` (where an order tag can hang). `y0` = 0, or 0.112 with `stand: true`. `userData.variant` = full variant name.

```js
product.bouquet({ variant: 'rose', stand: true, x: 1.2, y: 0.92, z: 0.1 });       // standing on a table top
const held = product.bouquet({ variant: 'pink', detail: 2 });                       // then give `held` to people.person({ held })
```

### `flowerBox(opts)` — round hat box with flowers (hand-held, carried from below)
`variant = 'wild-flower-box'` (box Ø 0.22 × 0.20, about 0.47 tall with flowers) | `'petite-flower-box'` (Ø 0.17 × 0.16, about 0.43 tall) · `detail = 1` (0 / 1 / 2: 2 / 5 / 5 draw calls, ~6k / 14k / 24k tris) · `look` · `color` (box colour override, default blush pink).
Origin = centre of the bottom face. The box has a printed `AYASHA BLOOMS` band, a tulle collar and a satin bow on the +z side. `size` also carries `boxR`, `boxH`. Anchors: `grip [0, 0, 0]`, `top`, `tag`.

### `flowerStem(opts)` — one brick flower on a stem
`type = 'rose'` (see `FLOWER_TYPES`) · `color = '#c8102e'` · `color2` (centre / second colour) · `len = .28` (stem length) · `detail = 1`. Origin = bottom of the stem, upright. 1 draw call. Anchors: `grip [0, len × .3, 0]`, `head [0, len, 0]`. Rotate the returned group to lay it on a table.

### `bouquetStand(opts)` — ceramic holder
`color = '#f4f1ec'`. Ø 0.124 × 0.061. Origin = centre of base. `anchors.item = [0, .112, 0]` is where a bouquet's grip origin goes (that is what `bouquet({ stand: true })` does for you).

### `kitBox(opts)` — retail kit box printed with the real product photo and logo
| option | default | meaning |
| --- | --- | --- |
| `product` | `0` | index 0–6 or name (see `PRODUCTS`) |
| `size` | `'M'` | `'S'` 0.30 × 0.21 × 0.07 · `'M'` 0.38 × 0.26 × 0.09 · `'L'` 0.46 × 0.31 × 0.11 |
| `flat` | `false` | lying on its back, printed front facing up, top of the print toward −z |
| `open` | `false` | lying open: tray with five bags of coloured brick parts, the printed lid propped up behind it (footprint about 0.38 × 0.40) |

Default pose: standing upright, printed front toward +z, origin = centre of the bottom face (also the hand-held origin). 1 draw call, 12 triangles, one shared material per product (front: photo, real wordmark, name, `SET JAMBANGAN BATA` / `SET KOTAK BUNGA BATA`, piece count, age badge; back, sides and ends are printed too). Anchors: `grip`, `top`. `userData.product` = name.

### `kitStack(opts)` — pile of flat M boxes
`n = 4` · `product` (index / name; mixed when omitted) · `jitter = .05` (radians). Instanced: at most 7 draw calls whatever `n`. Size 0.38 × (n × 0.09) × 0.26. `anchors.top`.

## Hand-over items

### `orderTag(opts)`
`no = 'AB-1042'` · `name = 'Farah'` · `method = 'PICKUP'` (plum, header `AMBIL · PICKUP`) | `'HANTAR'` (gold, header `HANTAR · DELIVERY`) · `time = '3:00 PM'` · `lean = 0` (radians, leans back; use about .25 when standing on a shelf) · `string = false` (twine loop).
Card 0.10 × 0.062 m in the x–y plane, printed on both sides, text toward +z. Origin = centre of the bottom edge. `anchors.grip = [0, .062, 0]`. Readable from about 0.6 m.

### `paperBag(opts)` (hand-held)
`size = 'M'` (`'S'` 0.20 × 0.25 × 0.10 · `'M'` 0.26 × 0.32 × 0.12 · `'L'` 0.32 × 0.40 × 0.14, w × h × d) · `color = '#fbf5ee'` (try `'#c9a273'` kraft, `PLUM`; dark colours switch to the light logo automatically) · `fill = true` (blush tissue paper peeking out) · `stand = false`.
**Origin = top of the handle loop** (the bag hangs below it); with `stand: true` the origin is the centre of the bag's base, for shelves and counters. Real logo badge and wordmark on front and back. Anchors: `grip`, `base`.

### `tableSign(opts)` — small acrylic sign holder
`text = 'SIAP'` · `sub = 'Ready'` · `w = .3` · `h = .16` · `bg = PLUM`. Origin = centre of its base, leans back slightly, text toward +z.

## Stations
All four follow the station contract: the unit faces +z (public side); put its back (−z) against a wall for the bays, leave about 0.9 m free behind the two benches for the worker. Signs are Malay first with a small English line; `sign: false` removes them, `signText` / `signSub` change the wording.

### `stockBay(opts)` — STOK KIT shelving
`w = 1.2, d = .5, h = 2.2, levels = 5, fill = .9` (0–1) · `sign = true, signText = 'STOK KIT', signSub = 'Kit stock'` · `metal = '#3a444f'` (uprights) · `beam` (defaults to `metal`) · `board = '#d7b889'` (timber shelves) · `products = [0…6]` (which kits to mix).
Boltless steel bay with cross bracing, full of kit boxes (upright facing the front in rows, flat stacks, spines out). About 14 draw calls; dozens of boxes, all instanced (at most 7 draw calls for the boxes). `size` adds `innerW, innerD, boxes` (count).
Anchors: `levels [y…]` (top of each board), `worker` and `customer` `{ x: 0, z: d/2 + .55, ry: π }` (standing in front, facing the shelf), `top` (a middle shelf height), `sign`.

### `stockWall(opts)`
`bays = 4, gap = 0, signs = 'one'` (one wide header across the run) | `'each'`, plus every `stockBay` option. Runs along x, origin = floor centre of the run (default 4.8 m wide). 4 bays ≈ 53 draw calls, under 5k triangles. `userData.bays` = the bay groups. Anchors: `bays [x…]`, `levels`, `worker`, `customer`.

### `assemblyBench(opts)` — PASANG, Shah's bench
`w = 2.4, d = .9, h = .92` · `wood = '#c79e6d'` · `metal = '#3a3f46'` · `sign = true, signText = 'PASANG', signSub = 'Assembly'` · `stool = true` · `light = false` (`true` puts a real SpotLight, no shadows, in the task lamp; the bulb is emissive either way) · `detail = 1` (detail of the flowers on it).
Timber top on a steel frame with a lower shelf. On it: cutting mat with loose parts and three flower stems, three sorting trays of coloured brick parts (instanced), a jar of finished stems, a loose `rose` bouquet in a holder, an open kit box with part bags, the instruction booklet (`ARAHAN PEMASANGAN`), a parts tin, a task lamp; kit boxes stacked on the lower shelf; a stool behind; a table sign and an apron sign on the public side. About 35 draw calls, 25k tris.
Anchors: `worker { x, z: −d/2 − .32, ry: 0 }`, `customer { x: 0, z: d/2 + .65, ry: π }`, `top` (= h), `stool` = `seat` `[x, .68, z]`, `free [x, h, z]` (an empty spot on the top), `lamp [x, y, z]`. `size.h` includes the lamp; `size.topH` = h.

### `wrapStation(opts)` — BALUT, Aisyah's table
`w = 2.2, d = .9, h = .92` · `wood = '#e7d9c4'` · `metal = '#b9a27c'` (brass-coloured frame) · `sign = true, signText = 'BALUT', signSub = 'Wrapping'` · `variant = 'pink-bouquet'` (the bouquet being wrapped; also sets one paper roll and one ribbon colour) · `detail = 1`.
On it: a rack with three paper rolls at the left end (a sheet pulled onto the table), a loose bouquet lying on a paper square and tulle mid-wrap, a finished bouquet in a holder, cut sheets, scissors, tape dispenser, tags and a pen, five ribbon spools on a dowel at the right; spare rolls and two paper bags on the lower shelf. About 19 draw calls, 34k tris.
Anchors: `worker { x, z: −d/2 − .32, ry: 0 }`, `customer`, `top`, `free [x, h, z]`, `finished [x, h, z]` (the finished bouquet), `rack [x, y, z]`. `size.topH` = h.

### `readyBay(opts)` — SIAP shelf
`w = 1.2, d = .45, h = 2.2, levels = 4, fill = .8` · `sign = true, signText = 'SIAP', signSub = 'Ready for pickup'` · `wood = '#c9a47a'` (side panels) · `board = '#f6f2ec'` (shelves) · `back = '#f3dfe3'` (back panel) · `lit = true` (emissive LED strip under each shelf, no real light) · `detail = 1` (of the bouquets) · `tags = true`.
Three slots per level: wrapped bouquets in holders, flower boxes and paper bags, each with a leaning order tag (numbers run on from AB-1042, about one in three is `HANTAR`). Items are scaled down a little when the shelf spacing is tight. About 65 draw calls and 150k tris at `detail: 1` (`detail: 0`: roughly a third of that).
`userData.items` = the item groups; `size` adds `innerW, innerD, clear` (free height per level). Anchors: `levels`, `worker` `{ x: 0, z: d/2 + .55, ry: π }`, `customer` `{ x: 0, z: d/2 + .7, ry: π }`, `top`, `sign`.

### `readyWall(opts)`
`bays = 3, gap = 0, signs = 'one' | 'each'`, plus every `readyBay` option. Default 3.6 m wide, about 163 draw calls, 330k tris. Same `userData.bays` and anchors as `stockWall`.

## Usage from a world file
```js
const stock = product.stockWall({ bays: 5, x: -6, z: -8.75 });                      // back against a wall at z = −9
const bench = product.assemblyBench({ x: -2, z: -3 });
const wrap  = product.wrapStation({ x: 2, z: -3, variant: 'wild' });
const ready = product.readyWall({ bays: 3, x: 6, z: -8.77 });
const a = bench.userData.anchors.worker;                                             // local to the bench
people.person({ pose: 'work', tableH: bench.userData.anchors.top, x: -2 + a.x, z: -3 + a.z, ry: a.ry });
product.kitBox({ product: 'rose', x: 0, y: 1.05, z: 4, ry: .3 });                    // on a 1.05 m counter
product.orderTag({ no: 'AB-1050', name: 'Aina', method: 'HANTAR', lean: .25, x: .25, y: 1.05, z: 4.1 });
```
(The `people` call is only an illustration of using the anchors; see API-people.md for its real options.)

## Pitfalls / tips
- Anchors are LOCAL to the group. For a rotated station apply its `ry` before adding its position (or parent a helper to the group).
- A bare `bouquet()` has its origin at the grip, so on a table it would sink 0.10 m into the top: use `stand: true` for anything that stands, bare only for hand-held or lying bouquets.
- `paperBag()` hangs BELOW its origin. Use `stand: true` on surfaces.
- Tulle and the organza skirt are transparent (no depth write). They look right in front of opaque things; avoid putting them directly behind glass with heavy post effects.
- Use `detail: 0` for bouquets and ready bays more than about 8 m from the camera, `detail: 2` only for the one or two hero bouquets near the camera.
- The kit print needs `ASSETS.products`; if a photo is missing the box shows a blush panel instead.
- Station colours: pass `wood` / `metal` / `board` / `back` to match a world's interior. Signs are always plum with cream text unless you pass `sign: false` and add your own.
- `stockBay` deeper than 0.44 m (`d ≥ .44`) is needed for the spines-out boxes; shallower bays only get front-facing rows and flat stacks.
- Bays have no back panel on the stock side (open steel shelving): put them against a wall.
- The order-tag counter is global, so tag numbers depend on build order (deterministic for a given world file).
- Nothing here creates a shadow-casting light. `assemblyBench({ light: true })` is the only real light.
