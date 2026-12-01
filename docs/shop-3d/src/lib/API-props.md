# `props` — interior furniture, fixtures, signage, decor, light fittings, indoor plants

World files: `import { props } from './lib/index.js'` → `props.counter({ x: 2, z: -3, ry: Math.PI })`. Test sheets: `node render.cjs test-props` (`out/test-props-*.png`); a furnished 12 × 9 m shop built only from this document: `node render.cjs review-props` (`out/review-props-*.png`, red balls = anchors).

## Rules for every builder
- `name(opts = {}) → THREE.Group`; placement keys `{ parent = scene, x, y, z, ry, s }`. Metres, y up, **front = +z**, back (−z) goes to the wall.
- **Origin** = floor centre of the footprint, EXCEPT: *wall items* (origin on the wall surface, back at z = 0, object extends to +z: turn with `ry` so +z points into the room) and *ceiling items* (origin at the ceiling attachment point, object hangs down: pass `y: ceilingHeight`). Each entry says which.
- `group.userData.size = { w, h, d }`, `group.userData.anchors = {…}` in LOCAL coordinates (add the object's own x / y / z, and rotate by its `ry`).
- Colours are css strings. Named defaults: `props.COLORS = { OAK '#c9a27a', WALNUT '#7a5234', BRASS '#c9a24b', STEEL '#c9c9cd', BLACK '#1d1d20', WHITE '#f3efe8' }`. Wood options (`top`, `wood`, `shelf`, `blade`, `legs`, `frame` on timber pieces) take a colour (a grain texture is added) or a ready `THREE.Material`.
- Light fittings are emissive only. `light: true` adds ONE shadowless `PointLight` (`intensity`, `range = 9`), returned in `userData.light`; `anchors.light` = lamp position. Use a few per room, not on every fitting.
- Everything is deterministic and cached (shared geometries / materials / textures); typical cost 5–40 draw calls per piece (a furnished 12 × 9 m shop with about 90 pieces: 1,400 draw calls and 0.7 M triangles per frame including the shadow pass, of which the flower wall is 0.55 M; one reflecting mirror in view adds about 30 % more draw calls).
- Automatic contrast: a colour counts as *dark* when its relative luminance is below 0.27 (plum, walnut, charcoal → cream logo / lettering, gold accent); oak, brass, steel, cream, white count as *light* (plum logo, dark-gold accent).

## Service and order flow
| function | options (defaults) | size / origin / anchors |
| --- | --- | --- |
| `counter` | `w 2.4, d .7, h 1.05, front PLUM, top OAK, logo true` (real wordmark on the front), `pos true` (POS screen facing the worker, card terminal, receipt printer), `sign true, signText 'AMBIL DI SINI', signSub 'PICKUP'` (0.40 × 0.17 m plate on the worktop), `trim BRASS, drawers true` (worker side: 3 drawers in the left bay + cash drawer under the POS; `false` = open shelves) | floor. Public side +z, worker side −z; size.h = h + 0.4 with the POS. `anchors.worker { x, z, ry: 0 }` (0.38 m behind), `customer { x, z, ry: π }` (0.55 m in front), `top` = h, `pickup [x, h, z]` (free worktop spot behind the sign plate), `handover [x, h, .1]` (free spot between sign plate and card terminal) |
| `orderBoard` | `w 2.4, h 1.3, frame STEEL, orders = demoOrders()` | wall, origin = board centre. Columns BARU / PASANG / BALUT / SIAP / DIHANTAR, max 4 cards per column. Readable from about 6 m. Typical `y: 1.9–2.05`. `anchors.centre` |
| `orderScreen` | `w 1.2` (16:9), `orders, title 'PESANAN HARI INI', glow .9` | wall, origin = screen centre. Shows up to 7 open orders (stage < 4) |
| `demoOrders()` | none | NOT a builder: returns `[{ no: 'AB-1048', name, item, type: 'PICKUP' or 'HANTAR', stage: 0–4, time: '3:00 PM' }]` (12 rows). Pass your own array as `orders` to board and screen so they agree |
| `hangingSign` | `text 'KAUNTER', sub 'Counter', w 1.4, h .42, drop .6, bg PLUM, color CREAM, accent GOLD, hang 'rod' or 'chain', twoSided true, metal BRASS, serif false` | ceiling. Board bottom at `y − drop − h`. `anchors.board`, `anchors.bottom`. Keep the bottom ≥ 2.3 m above the floor |
| `wallSign` | `text 'SIAP', sub 'Ready for pickup', w 1.2, h .36, bg, color, accent, serif, glow 0` | wall, origin = sign centre |
| `aFrameSign` | `text 'BUKA · OPEN'` (split at `·` into two lines), `sub 'Jambangan bata\nBrick bouquets', w .6, h 1.0, bg PLUM, frame WALNUT` | floor, 0.6 × 1.0 × 0.43, logo + text on both faces |
| `queuePosts` | `n 3, gap 1.4, metal BRASS, rope PLUM, h .95` | floor, row along x, centred |

Sign texts: Malay first, English as `sub`: `STOK KIT / Kit stock`, `PASANG / Assembly`, `BALUT / Wrapping`, `SIAP / Ready for pickup`, `KAUNTER / Counter`. Light boards (`bg: CREAM, color: PLUM`) get a darker gold accent automatically.

## Display
| function | options (defaults) | size / origin / anchors |
| --- | --- | --- |
| `displayTable` | `shape 'rect' or 'round', w 1.4 (round: 1.0 = diameter), d .8, h .78, top OAK, legs 'wood' or 'metal', frame (leg colour), shelf false` | floor. `anchors.top` = h, `spots [[x, h, z] × 3]`, `shelf` (y or null) |
| `plinth` | `w .45, d = w, h .9, color WHITE, set 1, 2 or 3, base '#3a3336'` | floor. `set: 2` = h and 0.68 h (about 1.0 × 0.6 m); `set: 3` = cluster of heights h, 0.72 h, 0.46 h (about 1.0 × 1.0 m). The cluster is centred on the origin. `anchors.tops [[x, y, z]…]` (centre of each top), `top` = the tallest |
| `wallShelf` | `w 1.2, levels 3, gap .38, d .26, t .035, wood OAK, bracket 'hidden' or 'metal', led false, metal BLACK` | wall, origin = centre of the LOWEST board. `anchors.levels [y…]` (top surfaces, relative to the origin), `depth`. Put items at local z = d / 2 |
| `gondola` | `w 1.2, h 1.45, d .9, levels 3, color WHITE, shelf OAK, cap true` | floor, double-sided. `anchors.levels [y…]` (level 0 = base deck), `sides [+z, −z]` (shelf centre z), `shelfDepth`, `baseDepth` |
| `glassCabinet` | `w .9, h 1.9, d .45, levels 4, frame BLACK, base WHITE, lit true, baseH .5` | floor. `anchors.levels [y…]` (first = top of the base cupboard), `innerW`, `innerD` |
| `posterFrame` | `product 0` (index into the 7 real product photos, wraps), `w .6, frame '#2b2226', mount '#fbf8f3'` | wall, origin = centre; height = 1.42 × w |
| `posterRow` | `n 3, gap .22, w .6, start 0` + posterFrame options | wall, centred row |
| `logoWall` | `w 2.4, h = .42 w, variant 'plum', 'timber' or 'white', color, letters 'light' or 'dark' (auto), halo true, haloColor '#ffe3c2', frame true` | wall, origin = centre. Real wordmark, raised 3 cm, soft halo behind. Typical `y: 2.0–2.4` |
| `flowerWall` | `w 2.4, h 2.4, text 'hello, blooms'` (`null` = no neon), `neon '#ff7fb6', colors [...], leaves true, feet true` (two 0.5 m floor rails in FRONT of the panel), `y0 .06` (gap under the panel) | floor, back at z = 0, so it can stand flat against a wall; flowers overhang the edges by about 8 cm. `anchors.photoSpot { x, z, ry }`, `camera`. About 270 k triangles (one instanced mesh, doubled by the shadow pass): use one per world |
| `books` / `vases` / `giftBoxes` | `books { n 8, colors, lean }` · `vases { n 3, colors, stems true, start 0 }` · `giftBoxes { n 3, colors, ribbon GOLD }` | shelf dressing, origin on the surface: `y` = shelf / table top. About 0.3 m, 0.5 m and 0.5 m wide. Vases are up to 0.33 m tall, 0.5 m with stems: use `stems: false` under a shelf closer than 0.5 m |

## Seating and waiting (`anchors.seat = [x, y, z]`, several seats: `anchors.seats`)
| function | options (defaults) | size / notes |
| --- | --- | --- |
| `sofa` | `seats 2, color '#b9a89a', seatW .62, arm .17, legs WALNUT, pillows, pillowColors [PETAL, PLUM, '#e9d9c4']` | width = seats × 0.62 + 0.34 (2 seats 1.58, 3 seats 2.20), depth 0.9, height 0.86, seat y 0.43 |
| `armchair` | same options as sofa | 0.86 × 0.86 × 0.9 |
| `chair` | `variant 'wood', 'metal' or 'rattan', color, seat, cushion (colour or null)` | 0.44 × 0.87 × 0.48 (rattan 0.46 × 0.9 × 0.5, always cushioned), seat y 0.45 |
| `stool` | `h .72` (0.45 low, 0.65 counter, 0.72 bar), `variant 'wood' or 'metal', color, seat OAK, cushion` | seat y = h |
| `benchSeat` | `w 1.4, d .42, h .45, color, top OAK, frame BLACK, cushion true` | one seat per 0.55 m |
| `coffeeTable` | `shape 'round' or 'rect', w .85 (rect 1.1), d .6, h .42, top OAK, frame BLACK, legs 'metal' or 'wood'` | `anchors.top` |
| `sideTable` | `w .45, h .55, top OAK, metal BRASS` | `anchors.top` |
| `rug` | `w 2.4, d 1.7, pattern 'border', 'plain', 'stripe' or 'moroccan', color '#e7dccb', accent PLUM, shape 'rect' or 'round'` | 12 mm thick, casts no shadow |

## Light fittings (ceiling items: origin = ceiling attachment)
| function | options (defaults) |
| --- | --- |
| `pendant` | `drop .9` (ceiling to bottom rim), `shade 'cone', 'dome', 'globe' or 'rattan', color, size (Ø: .36 / globe .26 / rattan .46), warm '#ffd9a8', cord, inner` |
| `downlight` | `r .055, warm, trim` · recessed, flush with the ceiling |
| `trackLight` | `len 2, heads 4, color BLACK, aim .5` (radians toward +z; number or array per head; negative = toward −z), `alternate false` · track along x |
| `ledPanel` | `w .6, d .6, color, cool '#f6f8ff'` |
| `tubeLight` | `len 1.2, drop 0` (> 0 = suspended on wires), `color, cool` · along x |
| `ceilingFan` | `blades 3, r .66, drop .32, color '#f4f4f2', blade WALNUT, lamp true, spin .4` |
| `floorLamp` | `h 1.6, metal BRASS, shade '#f3e8d6', warm` · floor origin |
| `tableLamp` | `h .48, color '#e7d6cf', shade, metal` · origin = base centre: set `y` to the table top |
| `wallSconce` | `variant 'globe' or 'cone', metal BRASS, warm` · wall origin = back plate, typical `y: 1.7–1.9` · `light: true` default intensity 2 (0.3 m off the wall) |

## Plants
- `plant({ kind, h, pot })`: `kind 'monstera'` (default h 1.1), `'fiddle'` (1.7), `'snake'` (.9), `'palm'` (1.8), `'fern'` (.6); `h` = total height with pot (scales the pot, range about 0.6–1.5 × default). `pot`: `'white' | 'terracotta' | 'black' | 'concrete' | 'basket' | 'plum' | 'blush'` or a css colour. 3–4 draw calls each. `userData.size` = measured spread of the foliage (defaults: monstera about 1.4 m wide, palm 1.8 m, fern 1.0 m, fiddle 0.7 m, snake 0.35 m, measured on the leaf cards, the visible leaves are slightly smaller: leave that much room; `h` is approximate, leaves may end up to 0.1 m above or below it). `anchors.pot { r, h }`, `top`.
- `plant({ kind: 'hanging', drop .7, trail .7, pot })`: CEILING origin; pot rim at `−drop`, vines trail up to `trail` below it.
- `planter({ w 1.2, h .55, d .34, color WHITE, kinds ['snake', 'fern', 'monstera', 'fern'], plantH .6, legs true, metal BLACK })`: long trough, floor origin; `size` = trough footprint and total height, `anchors.top` = soil level, `anchors.spread [x, z]` = extent of the foliage (it overhangs the trough by about 0.2–0.3 m). Good as a low room divider.

## Back of house and details
| function | options (defaults) | size / origin / anchors |
| --- | --- | --- |
| `cartonStack` | `n 6, size [.5, .34, .4], tape '#dcc79a', color '#c49a6c', messy .5` | floor, columns of 3 / 2. `anchors.tops` |
| `trolley` | `w .6, d .9, color '#2f5d8a', metal STEEL, load 0` (cartons on deck) | floor, handle on −z, 0.9 high. `anchors.handle`, `deck` (y), `pusher { x, z, ry }` |
| `parcelShelf` | `w 1.2, h 1.8, d .45, levels 4, metal '#3a3d42', shelf OAK, fill .8, label 'UNTUK RIDER', labelSub` (`label: null` = no header) | floor. `anchors.levels`, `innerW`, `innerD`, `rider { x, z, ry }` |
| `aircon` | `w .9, color, pipe 0` (length of trunking going up) | wall, origin = unit centre, 0.9 × 0.29 × 0.21. Typical `y: ceiling − 0.45`. `anchors.outlet` |
| `wallClock` | `r .17, frame BLACK, face, ink, time [2, 41]` | wall, origin = centre |
| `mirror` | `shape 'rect' or 'round', w .6 (round .7), h 1.6, frame BRASS, lean false, reflect false, res 1024` | wall, origin = centre. `lean: true`: origin = FLOOR at the wall, leans back. `anchors.viewer`. Default = cheap fake (soft gradient + sheen, reads as a mirror at a distance). `reflect: true` = REAL planar reflection (`res` = texture pixels along the longer side) |
| `doormat` | `text 'SELAMAT DATANG', sub 'welcome', w .9, d .6, color '#b08552', ink` | floor. Text reads correctly for someone standing on the +z side and walking toward −z: for an entrance on the +z side of the room keep `ry: 0`; entrance on the −z side `ry: Math.PI`; on the +x side `ry: Math.PI / 2` |
| `bin` | `variant 'pedal' or 'open', color, h, r` | floor, about Ø 0.28 × 0.44 |
| `waterDispenser` | `color, bottle true` | floor, 0.31 × 1.42 × 0.39. `anchors.user` |
| `fireExtinguisher` | `mount 'wall' or 'floor', sign true, color` | `'wall'`: origin = FLOOR at the wall (bottle hangs from 0.72 m, red sign plate at 1.47 m). `'floor'`: stands on the floor |
| `cctv` | `variant 'dome' or 'bullet', color, tilt .45, pan 0` | dome: ceiling origin · bullet: wall origin |
| `curtain` | `w 1.8, h 2.4, color '#e9dfd2', open .35` (0 closed … 1 gathered), `panels 2 or 1, sheer false, metal BRASS, rodOn true` | origin = FLOOR at the wall, centre of the opening; rod at h − 0.05, cloth 9 cm off the wall |
| `partition` | `style 'slat', 'glass' or 'panel', w 1.8, h 2.0 (panel 1.75), color, frame, fold .32` (zigzag angle of `'panel'`) | floor, free-standing (feet 0.42 deep) |

## Example
```js
const RH = 3.8;                                                    // ceiling height
const ct = props.counter({ x: 0, z: -6, w: 2.8 });                 // faces +z
const a = ct.userData.anchors;
people.person({ name: 'Aisyah', pose: 'work', tableH: a.top, x: 0 + a.worker.x, z: -6 + a.worker.z, ry: a.worker.ry });
const orders = props.demoOrders();
props.orderBoard({ x: -1.6, y: 2.0, z: -7.5, orders });            // wall surface at z = −7.5, facing +z
props.orderScreen({ x: 1.2, y: 2.2, z: -7.5, orders });
props.hangingSign({ x: 0, y: RH, z: -5.4, text: 'KAUNTER', sub: 'Counter', drop: RH - 2.4 - .42 });   // board bottom at 2.4 m
props.wallSign({ x: -5.9, y: 2.3, z: 2, ry: Math.PI / 2, text: 'SIAP', sub: 'Ready for pickup' });     // on the wall at x = −5.9
const sf = props.sofa({ x: -4, z: 3, ry: Math.PI / 2, seats: 3 });
props.pendant({ x: 2, y: RH, z: 0, shade: 'rattan', drop: 1.3, light: true, intensity: 12 });
const sh = props.wallShelf({ x: 3, y: 1.1, z: -7.5, w: 1.6 });
props.vases({ x: 3, y: 1.1 + sh.userData.anchors.levels[1], z: -7.5 + .13 });
const pl = props.plinth({ x: 1, z: -1, set: 3 });                    // put one product on each top
pl.userData.anchors.tops.forEach(([tx, ty, tz]) => product.bouquet({ parent: pl, x: tx, y: ty, z: tz }));   // (product call is only an illustration)
props.mirror({ x: 5.9, z: 2, ry: -Math.PI / 2, lean: true, w: .7, h: 1.8, reflect: true });       // against the wall at x = +5.9
props.doormat({ x: 0, z: 8.2 });                                   // entrance on the +z side
```

## Pitfalls / tips
- Wall items have their back at z = 0 of their own group: give the wall SURFACE coordinate, not the wall centre. For a wall on the left (surface at x = X, room toward +x) use `ry: Math.PI / 2`; right wall `ry: -Math.PI / 2`; front wall (facing −z) `ry: Math.PI`.
- Ceiling items need `y` = the ceiling's underside. A `hangingSign` or `pendant` that hangs over a walkway needs its bottom at 2.2 m or higher; over a table or counter a pendant bottom at about 1.9–2.1 m looks right.
- Anchors are local and unrotated: for a rotated object rotate the anchor by `ry` (or parent your item to the returned group: `props.vases({ parent: tableGroup, y: tableGroup.userData.anchors.top })`).
- `counter`: the logo is on the +z side, the POS screen faces −z (the worker). The worker stands at `anchors.worker`, so keep at least 0.9 m free behind the counter.
- `orderBoard` text needs a board ≥ 2 m wide to stay readable in a medium shot; `orderScreen` rows are small, use `w: 1.4–1.6` if it matters in the frame.
- Signs, screen, neon and lamp parts are emissive: with bloom in post-processing keep `glow` ≤ 1 on screens.
- `mirror({ reflect: true })` renders the whole scene once more per visible mirror and frame (roughly +30–100 % frame time each, depending on how much of the room it sees; post-processing passes that re-render the scene pay it again): use it on at most one or two mirrors that matter in the shot. The default fake is fine in the background.
- Glass (`glassCabinet`, `partition({ style: 'glass' })`) is a transparent material without depth write: items inside the cabinet stay visible, do not stack many glass layers behind each other.
- Products belong to the `product` module: use `anchors.tops / levels / spots` here to place bouquets and boxes on plinths, tables, gondolas and cabinets.
- Wall-mounted `fireExtinguisher` has its origin on the FLOOR at the wall (it hangs at 0.72 m); `curtain` likewise. Do not add a `y`.
- `hangingSign`, `pendant`, `ceilingFan`, `plant({ kind: 'hanging' })` etc. called without `y` hang below the floor: always pass `y: ceilingHeight`.
- The brand palette runs hot under bright light: PLUM fronts look magenta when over-exposed. Keep exposure moderate or pass `front: PLUM_DARK`.
