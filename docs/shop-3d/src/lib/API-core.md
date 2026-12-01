# Ayasha Blooms 3D shop renders — shared rules + `lib/core.js` reference

Read this file completely before writing code. It is the contract every library module and every world file follows.

## 1. What this is

Ayasha Blooms is a small real business in Bangi, Selangor, Malaysia. It sells **flower bouquets built from toy-style building bricks** ("brick bouquets"), wrapped like real florist bouquets. It is run by a married couple: **Shah** (man) and **Aisyah** (woman).

We produce **concept renders of a 3D shop** for the owner. Later the chosen design becomes a live 3D view driven by the real order database. The order flow that every shop must show:

1. order comes in (counter / order board)
2. take a **brick kit box** from the stock shelves (**STOK KIT**)
3. **assemble** the brick flowers at the assembly bench (**PASANG**) — Shah's station
4. **wrap** the bouquet (**BALUT**) — Aisyah's station
5. put it on the **ready shelf** (**SIAP**)
6. **pickup**: a customer walks into the shop and collects it · **delivery**: a rider arrives on a scooter, collects it at the shop and rides off

Owner feedback so far, which defines the quality bar:
- "Why bricks? I want it to look **real**." The world, buildings, furniture and people must look realistic. Only the product (kit boxes, brick flowers) is made of bricks.
- "The shop looks **small**. A real shop is big, right?" Everything is built at true real-world scale, and the shop premises are large.
- Floating name tags above the two staff: **Aisyah** (woman) and **Shah** (man).

## 2. Workspace, commands, ownership

- Folder (always `cd` here, the shell forgets the directory between commands): `/tmp/claude-0/-home-user/9ec7e8aa-150a-5d5b-969f-9c9a0fd8bac4/scratchpad/shop`
- three.js r170 in `node_modules/three` (ES modules, import map in `page.html`: `three`, `three/addons/…`, `@pmndrs/assets/…`). **No network, no `npm install`, no downloads.** Everything is procedural geometry + canvas textures + the local assets listed below.
- Render: `node render.cjs <entry> [shot …] [--size 1600x1000]`
  - `<entry>` = basename of a module in the shop folder (`test-people` → `test-people.js`). It must end by calling `finish({...shots})`.
  - Writes `out/<entry>-<shot>.png` and prints for every shot: seconds, **mean luminance** (0–1; a well exposed daylight frame is about 0.35–0.60, a night frame 0.10–0.30), **% blown-out white**, **% near-black**, draw calls, triangles.
  - Page errors are printed as `PAGE ERROR` / `PAGE EXCEPTION` / `FAILED TO BUILD SCENE` and the exit code is 1.
  - Rendering is software (SwiftShader on CPU, shared with other jobs). Keep one shot under about 60 s.
- **Look at your renders** with the Read tool (it shows PNG files). Never trust code you have not seen rendered.
- File ownership is strict. A module file is written by exactly one author. Never edit `lib/core.js`, `lib/index.js`, `render.cjs`, `page.html`, or another module. If core is missing something, work around it inside your own file and say so in your final report.
- **Module files import only from `./core.js`** (plus `three` and `three/addons/...`). Never import another lib module. World files import everything from `./lib/index.js`:

```js
import { THREE, scene, box, mat, root, textTex, panel, finish, /* any core name */ fx, people, product, props, arch, town, env, vehicles } from './lib/index.js';
```

| namespace | file | owns |
| --- | --- | --- |
| (flat) | `lib/core.js` | renderer/scene/camera, primitives, base textures, text + brand helpers, overlay layer, shots |
| `fx` | `lib/fx.js` | sky, image-based lighting, sun/moon + shadows, light helpers, post-processing |
| `people` | `lib/people.js` | characters, outfits, poses, name tags |
| `product` | `lib/product.js` | brick flowers, bouquets, flower boxes, kit boxes, the four order-flow stations |
| `props` | `lib/props.js` | interior furniture, fixtures, signage, decor, light fittings, indoor plants |
| `arch` | `lib/arch.js` | building elements for THE SHOP: surface materials, walls with openings, shopfronts, doors, windows, roofs, stairs, decks, fences, shipping-container shells |
| `town` | `lib/town.js` | ready-made surrounding buildings: shoplot rows, houses, mall interior shell, skyline |
| `env` | `lib/env.js` | ground and roads, vegetation, street and garden furniture, landscape backdrops, small animals |
| `vehicles` | `lib/vehicles.js` | delivery scooter, kapcai motorcycle, cars, van, bicycle |

## 3. Conventions (all NEW code)

1. **Units are metres. y is up. Ground / finished floor is y = 0.** Use true real-world dimensions everywhere (see section 6).
2. **Front is +z.** At `ry = 0` every object faces +z: people look toward +z, a cupboard opens toward +z, a vehicle drives toward +z, a building's street facade is on its +z side. Width runs along x, depth along z. The back (−z side) is what goes against a wall.
3. **Origin = centre of the footprint on the floor** (unless a function documents otherwise, e.g. a wall sign or a hand-held item).
4. **One options bag.** Every public builder is `name(opts = {}) → THREE.Group` and understands the placement keys `{ parent = scene, x = 0, y = 0, z = 0, ry = 0, s = 1 }` plus its own options with sensible defaults, so `name()` with no arguments always works. Create the group with `const g = root(o)`.
5. **Always pass the parent** to the core primitives inside builders (`box(w,h,d,m,x,y,z,g)`); without it they are added to the scene at the world origin.
6. **Return useful handles** in `group.userData`: `size = { w, h, d }` (bounding size in metres), `anchors = { name: [x, y, z] or { x, y, z, ry } }` in the group's LOCAL coordinates (where a worker stands, where a held item goes, seat position, shelf level heights, light position…). Document them.
7. **Options for looks**: expose colours / materials / variants as options (`color`, `wood`, `metal`, `fabric`, `variant`, `detail`) so five different worlds can look different with the same library.
8. **Deterministic**: use `rnd()` from core (seeded) and never `Math.random()`, so a re-render is pixel-identical.
9. **Text**: draw with `textTex()` / `canvasTex()` using the brand fonts (`FONT_SANS` = Jost, `FONT_SERIF` = Cormorant Garamond, `FONT_LOGO` = Gelasio). Signage language is Malay first, English second, as in a real Malaysian shop (`KAUNTER`, `STOK KIT`, `PASANG`, `BALUT`, `SIAP`, `AMBIL DI SINI / PICKUP`, `RIDER`, `BUKA / OPEN`).
10. **Brand**: the only brand that appears is Ayasha Blooms (real logo images in `ASSETS`). No real third-party brands, logos, mascots or trademarks anywhere; neighbouring shops and vehicles are generic. Characters and objects are our own designs: do not imitate toy-brand figures or characters from any existing game or film.
11. **Realism checklist** for every object: true dimensions · nothing floats, nothing intersects · edges are slightly rounded (`box(..., r)`) · materials differ in colour, roughness and metalness, with subtle texture or bump where the eye expects it · the small parts that make things read as real are present (handles, legs, skirting, frames, joints, cables, labels) · things touch the ground or wall properly.
12. **Performance**: cache and share geometries and materials (make them once per module or per call, not per mesh); use `THREE.InstancedMesh` or merged geometry when something repeats more than about 50 times (bricks, leaves, roof tiles, fence pickets). Guide: a furniture piece under ~120 draw calls, a filled shelving bay under ~400, a whole world under ~9,000 draw calls and ~5 million triangles. Set `castShadow = false` on tiny or transparent parts. Real lights are expensive: fittings are emissive by default and only create a real light when asked (`light: true`), and never a shadow-casting one unless documented.
13. **Each module ships** `lib/API-<module>.md`: a compact reference written for someone who has not read the source (every public function with its options and defaults, sizes, anchors, one usage snippet, pitfalls). Keep it accurate; it is the only thing world builders read first.

## 4. `lib/core.js` exports

### Scene
- `THREE`, `RoundedBoxGeometry`
- `renderer` (WebGL2, ACES tone mapping, sRGB output, PCF soft shadow maps enabled, `preserveDrawingBuffer`), `scene`, `camera` (PerspectiveCamera; position/fov are set per shot by `finish`)
- `W`, `H` frame size in px (default 1600 × 1000), `params` (URLSearchParams)
- On import, core sets a neutral studio environment map (`scene.environment`); `fx.atmosphere()` replaces it.

### Brand palette and fonts
- `PLUM '#881D4E'`, `PLUM_DARK '#611237'`, `PLUM_LIGHT '#9A245A'`, `PETAL '#EA8FB0'`, `BLUSH '#F7C0D4'`, `GOLD '#E5B74B'`, `CREAM '#FBF5EE'`, `INK '#2A1520'`
- `FONT_SANS` (Jost 400/500/600/700), `FONT_SERIF` (Cormorant Garamond 500/600/700 + italic 500/600), `FONT_LOGO` (Gelasio 600). Loaded before your code runs; use in canvas fonts, e.g. `` `600 64px ${FONT_SANS}` ``.

### Real images: `ASSETS`
`HTMLImageElement`s (already loaded; may be `null` if a file is missing, so guard):
- `ASSETS.logoMark` brick flower, transparent background, 1024²
- `ASSETS.logoBadge` flower on a plum rounded tile, 1024²
- `ASSETS.wordmark` badge + "Ayasha" (plum) + gold BLOOMS pill, transparent, 1800×400, for LIGHT backgrounds
- `ASSETS.wordmarkLight` same with cream "Ayasha", for DARK / plum backgrounds
- `ASSETS.mascot` round mascot seal, 512²
- `ASSETS.products` = `[{ img, name }]`, 7 real product photos, portrait 283×424: `thumbelina-bouquet`, `wild-flower-bouquet`, `wild-flower-box`, `rose-bouquet`, `pink-bouquet`, `flower-bouquet`, `petite-flower-box`
- Files to look at with the Read tool: `assets/brand/*.png`, `assets/products/*.jpg`

### Primitives (every mesh gets `castShadow = receiveShadow = true`)
- `mat(color, opts)` → MeshStandardMaterial (roughness .75 default) · `glow(color, intensity = 3)` → emissive white material · `texMat(texture, opts)`
- `mesh(geometry, material, x, y, z, parent = scene)` → Mesh
- `box(w, h, d, material, x, y, z, parent, r = 0)` centred at x,y,z; `r` > 0 = rounded edges of that radius
- `cyl(rTop, rBottom, h, material, x, y, z, parent, seg = 20)` · `sph(r, material, x, y, z, parent, seg = 16)`
- `group(x, y, z, ry, parent = scene)` → Group · `root(opts)` → Group placed from `{ parent, x, y, z, ry, s }`
- `rnd()` seeded random 0–1 · `reseed(n)` · `shade(hex, f)` lighten / darken by ±f

### Textures (all return `THREE.CanvasTexture`, sRGB)
- `canvasTex(w, h, draw(ctx, w, h), repeat?)` · `imgTex(img, { w, h, bg, pad })`
- `textTex(lines, opts)` centred text card. `lines` = `'TEXT'` or `['LINE', { t, size, color, font, weight, italic, spacing }]` (`size` relative to the first line). opts: `w = 1024, h = 256, bg = CREAM (null = transparent), color = INK, font = FONT_SANS, weight = 600, italic, pad = .14, radius = 0, border = null, borderW = 8, lineGap = .22, spacing = 0, align = 'center'`. Text shrinks automatically to fit the width.
- `planks(a, b, rep)`, `tiles(color, line, n, rep, vary)`, `noiseTex(color, rep, amount)`, `grassTex(rep)`, `brickTex(color, rep)`, `corrugated(color, rep)`, `skyTex(top, bottom)`: simple base textures (you may make better ones in your module)

### Signs
- `panel(texture, wMetres, hMetres, { parent, x, y, z, ry, rx, depth = .02, edge, glow = 0, rough, transparent })` → thin box showing the texture on its +z face. (x, y, z) is the panel CENTRE. `glow` makes it emissive (screens, lit signs). `transparent: true` for a texture with a transparent background (floating letters).
- `brandSignTex({ bg = PLUM, variant = 'light' | 'dark', tagline, taglineColor, w, h, frame, scale })` → texture of the REAL logo wordmark on a coloured board (`'light'` = cream letters for dark boards, `'dark'` = plum letters for light boards)
- `brandSign(wMetres, hMetres, x, y, z, ry, parent, { bg, variant, tagline, frame, glow, depth, edge, scale })` → a physical sign board with the real logo
- `signTex`, `signBoard`: older text sign helpers

### Lighting
- `lights({...})`: basic sky gradient + hemisphere + one sun. Only for quick module tests. Worlds use `fx.atmosphere()`.

### Overlay layer (name tags, floating labels)
- `OVERLAY_LAYER`, `toOverlay(obj)`: objects moved to this layer are drawn in a second pass after the frame and after post-processing, always on top, unaffected by ambient occlusion, bloom, fog. Use `new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false })` for them.
- `renderOverlay()`: draws that layer. A custom frame function MUST call it last.

### Frames and shots
- `setRenderFrame(fn)`: replace the function that draws a frame (post-processing). Contract: render the main scene with `camera`, then call `renderOverlay()`. · `renderFrame()`
- `onBeforeShot(fn)`: `fn(camera, shotName, shotSpec)` runs for every shot after the camera is placed and before drawing (constant-pixel-size sprites, refit shadow camera, …)
- `finish(shots)`: call once as the LAST statement of an entry file.

```js
finish({
  ext: { pos: [x, y, z], look: [x, y, z], fov: 40 },
  int: { pos: [...], look: [...], fov: 55, exposure: 1.2 },                 // per-shot tone-mapping exposure override
  top: { pos: [...], look: [...], fov: 30, hide: [roofGroup, ceilingGroup] }, // objects hidden for this shot only (also stop casting shadows)
});
```
Other shot keys: `near`, `far`, `show: [objects created with visible = false]`, `before()`, `after()`.

## 5. Quick test scaffold for a module

```js
// test-<module>.js (in the shop folder)
import { THREE, scene, box, mat, texMat, noiseTex, lights, finish } from './lib/core.js';
import * as M from './lib/<module>.js';
lights({});
box(40, .1, 40, texMat(noiseTex('#cfc8bd', [12, 12], .04)), 0, -.05, 0);   // neutral floor, top surface at y = 0
// … place objects in a grid; add a 1.7 m reference post or person for scale …
finish({ sheet: { pos: [0, 6, 14], look: [0, 1, 0], fov: 38 }, close: { pos: [1.5, 1.6, 3], look: [0, 1, 0], fov: 35 } });
```

## 6. Real-world dimensions to respect

| thing | size |
| --- | --- |
| adult | women about 1.52–1.65 m, men about 1.65–1.78 m (Aisyah 1.58, Shah 1.72); shoulder width about 0.38–0.46 |
| door | single 0.9 × 2.1 · double shop door 1.8 × 2.4 · roller shutter opening up to 5 × 3 |
| ceiling | house 2.8–3.0 · shoplot ground floor 3.6–4.2 · mall shop 4–5 · container interior 2.4–2.7 |
| table | dining / desk 0.75 high · standing work bench 0.90–0.95 · shop counter 1.0–1.1 · coffee table 0.42 |
| seat | chair seat 0.45 · bar stool 0.70–0.75 · sofa seat 0.42, sofa depth 0.9 |
| shelving | bay 0.9–1.2 wide, 0.4–0.6 deep, 2.0–2.4 high · wall display shelf 0.3 deep |
| shoplot unit (Malaysia) | 6.1 m wide (20 ft) × 18–24 m deep, ground floor 3.6–4 m, covered five-foot way (kaki lima) 2–2.5 m deep in front |
| shipping container | 20 ft: 6.06 × 2.44 × 2.59 · 40 ft: 12.19 × 2.44 × 2.59 (high cube 2.90) |
| car | compact 3.9 × 1.7 × 1.5 · sedan 4.6 × 1.8 × 1.45 · MPV / SUV 4.7 × 1.85 × 1.75 · parking bay 2.5 × 5 |
| scooter / kapcai | 1.85 × 0.7 × 1.1, seat top 0.76–0.78 |
| road | lane 3.25 wide · kerb 0.15 high · sidewalk 1.5–2.5 wide |
| product | wrapped bouquet about 0.30–0.38 wide × 0.45–0.55 tall · round flower box Ø 0.20–0.26 × 0.18–0.22 tall plus flowers · kit box about 0.38 × 0.26 × 0.09 |

## 7. Contracts between modules (they cannot import each other, so these numbers are fixed)

- **Hand-held items** (`product` → `people`): a holdable item (bouquet, paper bag, kit box, flower box) has its origin at the point where a hand grips or supports it (bouquet: the wrapped stem handle; bag: the top of the handle loop; boxes: centre of the bottom face) and stands upright along +y, front toward +z. `people.person({ held })` attaches such an object to the hand(s).
- **Riding** (`vehicles` ↔ `people`): scooters and motorcycles are centred on their wheelbase, front toward +z, and expose `userData.anchors.seat = [0, seatY, seatZ]`, `anchors.grips = [0, gripY, gripZ]` (grip half-spacing in `anchors.gripHalf`, default 0.28) and `anchors.feet = [0, footY, footZ]`. Standard delivery scooter: seat top y = 0.78 at z = −0.25, grips y = 1.02 at z = +0.42, foot board y = 0.30 at z = +0.10. `people.person({ pose: 'ride', seatH: .78, gripH: 1.02, gripF: .67, footH: .30, footF: .35 })` puts the pelvis on the seat when the person's (x, z) equals the seat anchor's (x, z); `gripF` / `footF` are forward distances from the seat.
- **Sitting** (`props` ↔ `people`): seats expose `anchors.seat = [x, seatY, z]` (several seats: `anchors.seats = [...]`). `people.person({ pose: 'sit', seatH })` places the pelvis at height `seatH` above the person's origin, so put the person's (x, z) at the seat anchor.
- **Stations** (`product`, `props` ↔ `people`): a bench / table / counter faces +z toward the public. The worker stands on the −z side looking toward +z: `anchors.worker = { x, z, ry: 0 }`; a customer in front: `anchors.customer = { x, z, ry: Math.PI }`. Work surface height in `anchors.top` (y). `people.person({ pose: 'work', tableH })` rests the hands at that height.
- **Shelving**: `anchors.levels = [y…]` (top surface of each shelf board) and usable inner width / depth in `userData.size`, so worlds can put extra items on shelves.
- **Name tags**: created only by `people`.
