# `vehicles` — delivery scooter, kapcai, cars, van, bicycle, helmet

World files: `import { vehicles } from './lib/index.js'` then `vehicles.deliveryScooter({ ... })`.

Common rules for every builder: `name(opts = {}) → THREE.Group`, placement keys `{ parent = scene, x, y, z, ry, s }`, **front = +z** (the vehicle drives toward +z), origin = centre of the footprint on the ground, wheels touch y = 0. The vehicle's **left side is +x**, right side is −x (Malaysia: driver sits on the right = −x, cars keep left). `userData.size = { w, h, d }` (w along x, d along z) and `userData.anchors` (local coordinates). All designs are generic (no makes or badges); the only brand is the Ayasha Blooms logo on the delivery box. Geometry and materials are cached, so repeating a style / colour is cheap. Cost: scooter ≈ 30 draw calls, kapcai ≈ 25, bicycle ≈ 12, car / van ≈ 22, helmet 4 (shadow casters are counted once more in the shadow pass). `userData.size` was checked against the real bounding box of every builder (`review-vehicles.js`).

## `COLORS`
Object of typical Malaysian car colours: `white, silver, grey, black, red, blue, maroon, champagne` (css hex values). `car({ color })` accepts one of these names or any css colour.

## `deliveryScooter(opts)` — hero object
Modern step-through scooter, 1.92 long overall (front mudguard to plate / box) × 0.70 wide (handlebar) × 1.33 high with the box (1.24 to the mirror tops without it). 12-inch alloy wheels, front apron with head lamp and indicators, handlebar with grips, levers, mirrors and a small lit dash, flat foot board, stepped seat, tail lamp, rear shock, transmission case (left), exhaust (right), stand, two-line plate, rear rack and delivery top box (0.45 × 0.46 × 0.45).

| option | default | notes |
| --- | --- | --- |
| `color` | `'#f3f0e8'` | body paint |
| `stand` | `'side'` | `'side'` = parked, leaning 0.12 rad (7°) to its left (+x) · `'centre'` = parked upright · `'none'` = upright, stand folded (**use this when a rider sits on it**) |
| `steer` | `0` | handlebar / front wheel angle in radians, positive = turned left (+x). `0.35` looks natural when parked |
| `headlight` | `false` | `true` = head lamp and tail lamp glow (emissive) |
| `light` | `false` | `true` adds ONE real spot light (no shadows) shining forward from the lamp |
| `box` | `{}` | `{ color = PLUM, label = 'logo' \| 'rider' \| 'none' }` or `false` for no box. `'logo'` = real logo badge + wordmark on both sides and the back; `'rider'` = `RIDER / PENGHANTARAN · DELIVERY` + small wordmark. Light box colours automatically use the dark wordmark |
| `rack` | `true` | rear rack (always present when there is a box) |
| `plate` | `'BQA 2026'` | rear plate text (two lines, split at the first space); `null` = none |

Size: `{ w: .7, h: 1.33 (1.24 without box), d: 1.92 }`.
Anchors (exactly the riding contract when upright): `seat [0, .78, -.25]` · `grips [0, 1.02, .42]` · `gripHalf .28` · `feet [0, .30, .10]` (foot board) · `boxTop [0, 1.33, -.72]` (top of the box lid; `[0, .88, -.72]` = rack plate when `box: false`) · `lamp [0, .73, .57]`. With `stand: 'side'` the anchors are returned already tilted with the lean (seat x ≈ +0.09), and `userData.lean = 0.12`.

```js
// parked outside the shop on its side stand, bars turned
vehicles.deliveryScooter({ x: 3, z: 9, ry: Math.PI / 2, steer: .35 });
// rider on the scooter (upright!)
const sc = vehicles.deliveryScooter({ x: 0, z: 12, ry: -Math.PI / 2, stand: 'none', headlight: true });
const a = sc.userData.anchors;
people.person({ parent: sc, x: a.seat[0], z: a.seat[2], pose: 'ride', seatH: .78, gripH: 1.02, gripF: .67, footH: .30, footF: .35 });
```

## `kapcai(opts)`
Small underbone motorcycle, 1.9 long × 0.70 wide × 1.20 high (mirror tops; seat 0.765, handlebar 0.985). Thin 17-inch wire-spoked wheels, white leg shield, long flat seat, exposed horizontal engine, chain case, twin rear shocks, chrome exhaust, rear grab rail, handlebar head lamp, mirrors, plate, optional wire front basket.

Options: `color = '#b3202a'` · `shield = '#f1f1ec'` (leg shield colour) · `stand = 'side' | 'centre' | 'none'` (side = leans 0.13 rad to +x) · `basket = true` · `headlight = false` (emissive) · `steer = 0` · `plate = 'BPK 713'`.
Anchors: `seat [0, .765, -.25]` · `grips [0, .985, .30]` · `gripHalf .27` · `feet [0, .30, -.02]` (foot pegs) · `pillion [0, .775, -.6]` · `basket [0, .69, .575]` (inside bottom of the basket, 0.32 × 0.20 × 0.22) — tilted with the lean when `stand: 'side'`.
Rider: `people.person({ parent: k, x: 0, z: -.25, pose: 'ride', seatH: .765, gripH: .985, gripF: .55, footH: .30, footF: .23 })` with `stand: 'none'`.

## `bicycle(opts)`
City bicycle with step-through frame, 26-inch spoked wheels, mudguards, chain guard, rear rack, saddle, swept bars, 1.72 × 0.58 × 1.10.
Options: `color = '#2f6f73'` (frame) · `basket = true` (front wire basket) · `stand = true` (kickstand down, leans 0.10 rad to +x; `false` = upright, e.g. leaning against something you rotate it to, or ridden) · `steer = 0`.
Anchors: `seat [0, .955, -.235]` · `grips [0, 1.03, .15]` · `gripHalf .275` · `feet [0, .29, -.06]` (crank axle) · `basket [0, .88, .56]` (inside bottom) · `rack [0, .726, -.56]`.

## `car(opts)`
`style`: `'hatch'` (default) 3.9 × 1.7 × 1.5 · `'sedan'` 4.6 × 1.8 × 1.45 · `'suv'` 4.6 × 1.85 × 1.7 (roof rails, dark cladding) · `'mpv'` 4.75 × 1.8 × 1.75 (roof rails) · `'pickup'` 5.2 × 1.85 × 1.8 (double cab, covered load bed). Unknown styles fall back to `'hatch'`.
Each has a real side silhouette (bonnet, raked windscreen, roof, tail) with wheel arches, a narrower tapering glasshouse, plan-rounded nose and tail, clear-coat paint, dark tinted glass between body-colour pillars, alloy wheels, detailed head lamps (twin projectors, amber indicator, daytime strip) and tail lamps (red / amber / reverse) that wrap round the corners, slatted grille, lower intake with fog lamps, bonnet / boot / tailgate shut lines, wipers, sills, door seams, handles, wing mirrors, plate garnish, front and rear plates. `'suv'` and `'pickup'` have dark plastic bumpers front and rear.

| option | default | notes |
| --- | --- | --- |
| `style` | `'hatch'` | see above |
| `color` | `'white'` | `COLORS` name or css colour |
| `lightsOn` | `false` | head and tail lamps glow (emissive lamp texture, no real light) |
| `steer` | `0` | front wheel angle (rad), positive = left; `±.3` makes a parked car look natural |
| `rims` | `'alloy'` | `'black'` for dark wheels |
| `plate` | random | text such as `'WXY 4821'`; omitted = picked with `rnd()` from a generic list; `null` = no plates |

`userData`: `size { w, h, d }` (`w` = BODY width: the wing mirrors add 0.13 m on each side; `h` includes the roof rails: suv 1.76, mpv 1.81), `style`, `color` (hex) and anchors as standing spots on the ground `{ x, z, ry }` facing the car: `driver` (right side, −x), `passenger` (+x), `front`, `rear` (0.6 m behind the tailgate), plus `roof [0, H, z]` and `bed [0, y, z]` (pickup only, else `null`).

```js
vehicles.car({ style: 'suv', color: 'maroon', x: -6, z: 14, ry: Math.PI });
```

## `van(opts)`
Panel van 4.9 × 1.9 × 2.0: short bonnet, tall box body, front-door windows + rear screen only, sliding-door seam and rail, steel wheels, tall tail lamps, split rear doors. Width over the mirrors 2.16.
Options: `color = '#f4f4f2'` · `label = null` (generic text on both sides, e.g. `'KURIER'`) · `labelColor = '#c8452c'` · `stripe = true` (thin coloured side stripe) · `lightsOn = false` · `steer = 0` · `plate` (as `car`). Same `userData` as `car` (`style: 'van'`).

```js
vehicles.van({ x: 8, z: 15, ry: Math.PI / 2, label: 'KURIER' });   // courier pickup at the kerb
```

## `parkedRow(opts)`
Assorted cars side by side along x, centred on the origin, each facing +z (rotate the row with `ry`).
Options: `n = 6` · `spacing = 2.5` (bay width) · `styles = ['hatch','sedan','suv','mpv','hatch','pickup','sedan']` (pool to pick from; may include `'van'`) · `colors = Object.keys(COLORS)` · `seed = 7` (own generator: same seed = same row, independent of `rnd()`) · `jitter = 1` (small random offsets and angles; `0` = perfectly aligned) · `gaps = 0` (probability 0–1 that a bay is left empty) · `lightsOn = false`.
`userData`: `size { w: n × spacing, h: tallest car, d: longest car + 0.4 }` (the envelope of the bays, not a tight box), `cars` (array of the car groups), `anchors.slots` (bay centres `[x, 0, 0]`). Bays are 5 m deep; the pickup (5.2 m) overhangs slightly.

```js
vehicles.parkedRow({ x: 0, z: 16, n: 8, seed: 3, gaps: .2, ry: Math.PI });   // noses pointing toward −z
```

## `helmet(opts)`
Loose open-face helmet with a curved peak and rim trim, 0.27 wide × 0.225 high × 0.35 long (0.30 without the peak). Origin = centre of its bottom rim, so it rests on a surface; the face opening looks toward +z.
Options: `color = PLUM` · `visor = true` (the curved peak). Anchor: `top [0, .225, 0]`.

```js
const a = sc.userData.anchors; vehicles.helmet({ parent: sc, x: a.seat[0], y: a.seat[1], z: a.seat[2] + .1, ry: .4 });   // left on the seat
```

## Pitfalls / tips
- A scooter, kapcai or bicycle with its stand down LEANS toward +x. For a rider always pass `stand: 'none'` (bicycle: `stand: false`); then the anchors are the exact contract numbers.
- Add the rider with `parent: vehicle` and the seat anchor's (x, z); the person then follows the vehicle's `x, z, ry`.
- The scooter box overhangs the tail: keep about 0.3 m clear behind a parked scooter and 0.5 m to each side (mirrors, lean).
- Parking: bay 2.5 × 5 m; leave at least 0.5 m between a car's nose and a wall or kerb. Kerb-side parking on a Malaysian street: cars face the direction of traffic on the LEFT side of the road.
- Glass is opaque dark tint: there is no interior, so do not place people inside cars; stand them at the `driver` / `passenger` anchors. The anchors are LOCAL to the car: either add the person with `parent: car`, or transform them by the car's `x, z, ry` yourself.
- A vehicle placed on a kerb or sidewalk needs that height in `y` (e.g. `y: .15`); nothing snaps to the ground for you.
- `plate`: the scooter / kapcai plate is two lines split at the first space; car plates are one line. Keep to generic Malaysian patterns (`'WXY 4821'`).
- `lightsOn` / `headlight` are emissive only (bloom picks them up at dusk and night); only `deliveryScooter({ light: true })` creates a real light.
- Paint is a clear-coat physical material: it needs an environment map to look right (core and `fx.atmosphere()` both provide one). White and silver cars read best against darker ground.
- Variety: mix `style`, `color` and a small `ry` / `steer`; identical cars in a row look fake. `parkedRow` does this for you.
- `s` scales a whole vehicle uniformly; do not use it to "fix" sizes, the dimensions are real.
