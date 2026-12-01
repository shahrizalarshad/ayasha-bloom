# `fx` — the look: sky, image-based light, sun / moon + shadows, practical lights, post-processing

World files use it as `fx.name(...)` (imported from `./lib/index.js`). Nothing happens at import time.
Exports: `atmosphere`, `preload`, `PRESETS`, `post`, `lamp`, `spot`, `interiorFill`, `indoors`, `finalize`, `LIGHT_BUDGET`.

## Recipe (copy this into a world file)

```js
// 1. FIRST: sky + HDRI light + sun with fitted shadows. ASYNC: always write `await`.
const atmo = await fx.atmosphere('morning', { focus: [0, 0, 2], radius: 22 });   // focus = centre of the shop, radius = metres that need sharp shadows

// 2. build the world ...
const fill = fx.interiorFill({ x: 0, z: -4, w: 6, d: 18, h: 3.8 });               // every roofed room needs one (the sun does not reach inside)
fx.indoors([floorFinish, ceiling, furnitureGroup]);                               // things under a roof get less sky light
fx.lamp({ x: 0, y: 2.6, z: -3, intensity: 6 });                                    // a few real practical lights (see light budget)

// 3. LAST, right before finish():
fx.post();            // ambient occlusion + bloom + anti-aliasing + tone mapping + gentle grade
fx.finalize();        // fixes anisotropy, glass shadows, colour spaces ... and logs the light count
finish({ ext: {...}, int: {...}, night: { pos, look, fov, atmosphere: 'night' } });   // per-shot keys: see below
```

## `atmosphere(preset = 'morning', opts = {})` → Promise of a handle

Replaces `scene.background`, `scene.environment`, `scene.fog`, the exposure, and adds the sun / moon `DirectionalLight` (shadow-casting) plus a weak
`HemisphereLight`. Calling it again replaces the previous atmosphere completely. Do NOT also call core `lights()`.
Async only because of the HDRI file; without `await` everything except the HDRI is already applied (a generated-sky environment is used until it arrives).
If the HDRI cannot be loaded it warns and keeps that fallback. Also accepted: `fx.atmosphere({ preset: 'noon', ... })`.

| preset | what you get | sun az / el | sun | env | exposure | HDRI | shadow map |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `'morning'` | clear tropical 9 am, warm-white sun, blue sky, a few soft clouds | 35 / 35 | 2.15 | .26 | .80 | park | 4096 |
| `'noon'` | high bright sun, short shadows | 20 / 68 | 2.7 | .24 | .72 | esplanade | 4096 |
| `'golden'` | 6:45 pm, low orange sun from the left front, long shadows, pink-lilac sky | −50 / 11 | 2.3 | .24 | 1.0 | sunset | 4096 |
| `'dusk'` | blue hour: dark blue sky, orange afterglow low on the horizon behind the shop (az 200), weak cool sky light; practical lights do the work | −30 / 55 (soft sky key) | .15 | .075 | 1.05 | venice | 1024 |
| `'night'` | blue-black sky, stars, moon disc, dim cool moonlight; practical lights do the work | 160 / 32 (moon, behind-right of the shop) | .3 | .07 | 1.1 | night | 2048 |
| `'overcast'` | soft white sky, weak directionless sun, very soft look | 30 / 62 | .7 | .55 | .78 | bridge | 1024 |
| `'indoor'` | no sky, no sun (shop inside a mall): neutral soft interior HDRI + soft overhead key, pale gradient background, no fog | 15 / 80 | .8 | .5 | .80 | hall | 2048 |

Options (all optional; they override the preset):

| option | default | meaning |
| --- | --- | --- |
| `focus` | `[0, 0, 0]` | centre of the area that gets shadows |
| `radius` | `24` | metres around `focus` covered by the shadow map. Smaller = crisper shadows; anything outside casts / receives no sun shadow |
| `sunAzimuth` | preset | degrees. 0 = sun in front of the facade (shining from +z toward −z), 90 = from +x, −90 = from −x, 180 = from behind |
| `sunElevation` | preset | degrees above the horizon |
| `sunIntensity`, `sunColor` | preset | key light strength / css colour. `sunIntensity: 0` = no sun and no sun shadows |
| `envIntensity` | preset | strength of the image-based (sky) light |
| `exposure` | preset | tone-mapping exposure (a shot can still override with its own `exposure`) |
| `fog` | `true` | `true` = subtle preset haze in the horizon colour, `false` = none, number = FogExp2 density (e.g. `.004`) |
| `hdri` | preset | one of `apartment, bridge, city, dawn, esplanade, forest, hall, lab, lobby, night, park, sky, studio, sunrise, sunset, venice, warehouse, workshop`; `false` = light from the generated sky only |
| `envTint` | preset | `[r, g, b]` multiplier on the HDRI |
| `background` | `'sky'` | `'sky'`, a css colour, or `[top, bottom]` css gradient (no clouds / stars / moon then) |
| `clouds` | preset | 0 … 1 cloud cover (`true` = preset, `false` = none); `cloudSeed` (3.7) moves them |
| `ambient` | preset (.07–.2) | hemisphere fill intensity |
| `shadows` | `true` | `false` = sun casts no shadows · `shadowMapSize` overrides the preset size |
| `stars`, `moon`, `moonSize` | night only, 1.5 | force stars / moon on or off; moon angular radius in degrees |
| `glowAzimuth` | 200 (dusk only) | direction of the dusk afterglow on the horizon |
| `skyIntensity` | 1 | brightness of the visible sky only |

Handle (also available on the un-awaited promise): `{ preset, sun, ambient, sky, env, stars, moon, sunDirection (Vector3 toward the sun),
setFocus([x, y, z], radius), setSun(azimuthDeg, elevationDeg), setExposure(e) }`. `sun` is the DirectionalLight (name `'fx-sun'`), `ambient` the HemisphereLight.

The sky is our own procedural HDR dome (gradient, horizon haze, sun glow + disc, soft clouds). The HDRI only lights the scene and feeds reflections;
its own sun is clamped and rotated to line up with ours, and its lower half is neutralised so it cannot tint ceilings green.

### Per-shot keys understood by fx (in `finish({ shot: {...} })`, only after `atmosphere()` was called)
- `atmosphere: 'night'` or `atmosphere: ['golden', { sunAzimuth: -70 }]`: that shot uses another preset; shots without the key use the world's own.
  Add `await fx.preload('night', 'golden')` before `finish()` so the HDRIs are ready (otherwise a warning and the fallback environment).
- `focus: [x, y, z]`, `shadowRadius: 8`: refit the sun shadow for this shot (use a small radius for interior and close-up shots: much crisper shadows).
- `post: false`: draw this shot without post-processing.
- `exposure` (core key) still works and wins over the preset.

`preload(...names)` → Promise. Names are preset names and / or HDRI names: `await fx.preload(fx.PRESETS)` loads all seven (about 1 s).

## `post(opts = {})` → state object

Installs the frame function through core `setRenderFrame()`: scene (MSAA ×4, half-float) → GTAO ambient occlusion → bloom → tone mapping + sRGB →
grade (saturation, contrast, slight vignette) → core `renderOverlay()` last, so name tags stay crisp and untouched. Call once, after `atmosphere()`.

| option | default | values |
| --- | --- | --- |
| `ao` | `true` | `false` or `{ radius = .6 (metres), intensity = 1, samples = 16, thickness = 1 }` |
| `bloom` | `'auto'` | `'auto'` follows the current atmosphere (strength .1 by day, .16 golden, .18 indoor, .38 dusk, .45 night), `false`, or `{ strength = .3, radius = .5, threshold = 1 }` |
| `aa` | `'auto'` | `'auto'` / `'msaa'` (with `samples = 4`), `'fxaa'`, `'none'` |
| `grade` | `true` | `false` or `{ saturation = 1.06, contrast = 1.03, vignette = .14 }` |
| `debug` | – | `'ao'` shows only the occlusion buffer |

Returns `{ enabled, composer, gtao, bloom, grade, fxaa, opts }`; set `.enabled = false` to go back to plain rendering. A pass that fails to
initialise is skipped with a `console.warn`; if a frame throws, fx falls back to the plain renderer for good. Works with hidden / shown objects, fov and
exposure changes between shots. Glass and other see-through materials and sprites are left out of the occlusion automatically; set
`mesh.userData.noAO = true` to exclude anything else (e.g. a big emissive sign).
Cost on the test scene (1600 × 1000, SwiftShader, 8 lights, 240 draw calls): 3–9 s per frame alone, up to 15 s when other renders share the CPU.
Post-processing adds two extra scene passes (AO normals + the overlay), so the printed draw-call count is about 1.6× the plain count.

## Practical lights (each returns the THREE light; all shadowless unless `shadow: true`)

### `lamp(o = {})` → `THREE.PointLight`
`{ parent = scene, x = 0, y = 0, z = 0, color = '#ffd9a8', intensity = 6, distance = 10, decay = 2, shadow = false, shadowMapSize = 512 }`
Bulb, pendant, lantern. Intensity is in candela: 4–8 for a pendant bulb 2.5–3 m up, 15–25 for a bright shop ceiling light. A shadow-casting point light
costs 6 shadow passes: avoid.

### `spot(o = {})` → `THREE.SpotLight`
`{ parent = scene, from = [x, y, z] (or x, y = 3, z), to = straight down to y = 0, angle = 40 (FULL cone, degrees), penumbra = .6, color = '#ffe2bd', intensity = 40, distance = 14, decay = 2, shadow = false, shadowMapSize = 1024 }`
Track spot, downlight, wall washer, street lamp (`intensity: 70, angle: 110, distance: 16`), entrance light (`intensity: 14, angle: 80`).
With a `parent`, `from` / `to` are in the parent's local coordinates.

### `interiorFill(o = {})` → `THREE.Group`
`{ parent = scene, x = 0, y = 0 (floor level), z = 0 (room centre), w = 6, d = 8 (room size), h = 3.2 (ceiling height), intensity = .42, color = '#fff6ec', bounce = 1.1, bounceColor = '#ffffff', inset = .3 }`
The soft bounced daylight / general ceiling lighting of a roofed room: one `RectAreaLight` just under the ceiling shining down and one at floor level
shining up (factor `bounce`, lights the ceiling and the undersides). No shadows, no hot spots. `userData.down`, `userData.up`, `userData.lights`,
`userData.size`. Costs 2 real lights. Use ONE per room (for a long shop one fill over the whole floor plan, not one per bay). Raise `intensity`
to .55–.7 for a bright mall shop, lower to .25–.3 for a cosy evening look. Only `MeshStandardMaterial` / `MeshPhysicalMaterial` receive it.

### `indoors(objectOrArray, k = .45)` → number of materials changed
Sky light from the HDRI passes straight through roofs. Call this on interior-only objects (floor finish, ceiling, wall linings, furniture, stations)
so their materials receive only the fraction `k` of it. It sets `material.envMapIntensity`, and materials are shared: do not pass a facade or
anything that is also seen from outside. Without it interiors look flat and as bright as the street.

### Light budget: `LIGHT_BUDGET = { lights: 14, shadowLights: 3 }`
Every real light is evaluated for every pixel. Per world: at most about 14 real lights (the sun, each `interiorFill` = 2, lamps, spots) and at most
3 shadow casters including the sun (prefer one spot with `shadow: true` at the entrance or over the counter). All other fittings stay emissive only:
bloom makes them glow. `finalize()` warns when a world is over budget.

## `finalize(o = {})` → counts
`{ root = scene, anisotropy = 8, tinyShadow = .012, log = true }`. Call right before `finish()`. Safe on any scene, can be called twice. It:
raises texture anisotropy · stops glass / transparent meshes, sprites, points and lines from casting shadows · stops meshes smaller than `tinyShadow`
metres (radius) from casting shadows (`0` keeps them) · gives single-sided flat planes a double-sided shadow · turns `depthWrite` off on transparent materials
· fixes colour spaces (canvas / image colour maps → sRGB, data maps → linear) · gives foreign shadow lights a sane bias and caps their map at 2048 ·
logs `fx.finalize: N meshes, N materials, N textures, N lights (N with shadows)` and warns about the light budget.
Returns `{ meshes, materials, textures, lights, shadowLights, fixed: {...} }`.

## Pitfalls / tips
- `await fx.atmosphere(...)` comes BEFORE the world is built and `fx.post()` / `fx.finalize()` come last. Entry files are ES modules, top-level `await` works.
- Set `focus` / `radius` to the part of the world the cameras look at. With `radius: 24` one shadow texel is 1.2 cm; beyond 40 m shadows turn soft and
  thin objects lose theirs. For an interior or product close-up add `focus` + `shadowRadius: 6…10` to that shot.
- Walls and roofs must be real closed boxes at least 0.1 m thick and must cast shadows, otherwise sunlight leaks in. Tested without leaks or acne on
  0.2 m walls and a 0.2 m roof slab. A roof passed to a shot's `hide` stops casting, so the sun then falls into the room (good for cut-away views).
- Interiors: `interiorFill` + `indoors` + 2–4 `lamp`s. Sunlight through a window or door gives the bright patch on the floor that sells the image.
  Ceilings just above bare bulbs get hot spots: hang pendants at least 0.6 m below the ceiling or lower their intensity.
- Exposure guide (mean luminance printed by `render.cjs`): daylight exteriors of light-coloured scenes land at .60–.66, white interiors .64–.70,
  dusk .35–.40, night .15–.22. Too bright or washed out: pass a lower `exposure` (per shot or to `atmosphere`), do not dim the sun.
- Dusk and night are lit by YOUR practical lights: add `lamp` / `spot` near the shopfront, the signboard and inside, and make sign faces and bulbs
  emissive (core `glow()`, `panel({ glow })`); bloom picks up anything brighter than white.
- Moon and stars only show when the camera looks up toward the sky (moon at azimuth 160, elevation 32: behind-right of the shop).
  A shot from the front-left looking up past the roof catches it; `sunAzimuth` / `sunElevation` move it.
- `'golden'` puts the sun at azimuth −50 (front-left). If the facade should glow, keep it; for a back-lit silhouette use `sunAzimuth: 150`.
- Glass: transparent materials never cast sun shadows after `finalize()`, so sunlight passes through windows as it should.
- Emissive materials light nothing by themselves; pair a fitting with a `lamp` / `spot` only where the light really matters.
- Name tags and anything else on core's overlay layer are drawn after post-processing: never affected by AO, bloom, fog or grade.
- `'indoor'` still adds an overhead directional key (soft shadows under furniture). Pass `sunIntensity: 0` for a completely shadowless look.
