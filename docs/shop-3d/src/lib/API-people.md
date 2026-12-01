# `people` — characters, outfits, poses, name tags (`lib/people.js`)

Realistic scale figures (about 7.4 heads tall, joint hierarchy posed by IK, canvas-drawn faces, Malaysian clothing). World files call them as `people.xxx(...)`. Every builder returns a `THREE.Group` whose **origin is on the floor between the feet, facing +z**, placed with `{ parent, x, y, z, ry, s }`. About 45–70 draw calls and 12–25 k triangles per person.

Exports: `person`, `SHAH`, `AISYAH`, `OUTFITS`, `customer`, `CUSTOMERS`, `rider`, `RIDERS`, `nameTag`, `SKIN_TONES`.

## 1. Quick start

```js
// the two owners: identity is fixed, the outfit changes per world ('urban' | 'park' | 'kampung' | 'mall' | 'home')
people.SHAH({ outfit: 'urban', x: bench.x, z: bench.z - .55, pose: 'work', tableH: .92 });      // name tag "Shah" included
people.AISYAH({ outfit: 'urban', x: 2, z: -1, pose: 'wrap', tableH: .92, held: bouquet });       // name tag "Aisyah" included
people.customer(0, { x: 1, z: 3, ry: Math.PI, pose: 'receive' });                               // preset 0…11, no tag
people.customer(2, { x: 4, z: 2, pose: 'sit', seatH: .45 });                                    // put (x, z) on the seat anchor
people.rider(0, { x: sc.x, z: sc.z - .25, ry: 0, pose: 'ride' });                                 // (x, z) = scooter seat anchor (world)
people.person({ sex: 'f', height: 1.6, head: 'shawl', top: 'blouse', bottom: 'skirt', name: 'Kak Long', tagColor: '#2f6f8f' });
```

## 2. `person(opts)` → Group

Body: `sex: 'm' | 'f'` (default `'m'`) · `height` 1.65 (metres, real) · `build: 'slim' | 'average' | 'broad'` · `age: 'adult' | 'older' | 'child'` (child: use height 1.0–1.3, larger head ratio automatically; older: face lines) · `skin`: a key of `SKIN_TONES` (`light, lightTan, tan, mediumTan, brown, deep`) or any hex (default `tan`).

Head: `hair: 'short' | 'sidePart' | 'thin' | 'bun' | 'ponytail' | 'long' | 'none'` (default short for men, bun for women; ignored under a tudung or helmet) · `hairColor` `'#17120f'` (grey: `'#a9a7a3'`) · `beard: 'light' | 'full' | 'moustache'` · `beardColor` · `glasses: true | '#hex'` · `eyeColor`, `browColor`, `lipColor`.

Head wear `head`: `'bawal'` (triangle-folded scarf, point on chest and back), `'shawl'` (long wrap, neck roll, loose tail over the left shoulder), `'instant'` (short slip-on) — all three enclose head and neck and drape over the shoulders; `'songkok'`, `'kopiah'`, `'cap'`, `'helmet'` (open face, peak, `visor: false` removes the tinted visor). `headColor`, `headPattern`, `headColor2`.

Top `top` + `topColor` (+ `topPattern`, `topColor2`): `'tshirt'`, `'polo'`, `'shirt'` (collar, buttons; `sleeves: 'long' | 'short'`), `'blouse'` (loose, mid-thigh), `'kurung'` (loose tunic to the knee; also good as a kurta / long dress top), `'bajuMelayu'` (gold buttons, pocket), `'jacket'` (zip, reflective band `bandColor`), `'hoodie'`, `'cardigan'` (open front over `inner` colour; `long: true` knee length, `false` hip length). `sleeves` overrides the default sleeve length of any top.

Bottom `bottom` + `bottomColor` (+ `bottomPattern`, `bottomColor2`): `'trousers'` (default), `'jeans'`, `'skirt'` (A-line to the ankle; default for women in kurung / blouse / cardigan), `'sarung'` (kain pelikat, checks by default). `sampin: true | { color, color2 }` = songket wrap over baju melayu trousers (plum + gold by default; not drawn when seated).

Patterns (`*Pattern`): `'floral'`, `'batik'`, `'stripes'`, `'checks'`, `'songket'`; second colour in `*Color2`.

Shoes `shoes`: `'shoes'`, `'sneakers'`, `'flats'`, `'sandals'`, `'slippers'`; `shoeColor`.

Accessories: `apron: true | '#hex' | { color = PLUM, logo = false, pocket = true }` (bib apron; `logo: true` puts the real `ASSETS.logoBadge` on the chest) · `watch: true | '#hex'` (left wrist) · `bag: 'handbag' | 'tote' | 'backpack' | 'thermal'` (`thermal` = generic 0.42 m delivery box on the back) + `bagColor` · `phone: 'hand'` (phone in the right hand in any pose) · `stick: true` (walking stick in the right hand, standing poses).

Name tag: `name` (only people with a name get a tag), `tagColor` (default plum for women, `#2f6f8f` for men), `tagScale` 1.

### Poses (`pose`, default `'stand'`)

| pose | what | options |
| --- | --- | --- |
| `stand`, `idle` | neutral / relaxed with weight on one leg and a slight head turn | |
| `walk` | mid-stride (shorter stride in a skirt or sarung) | |
| `work` | both palms flat on a surface, head down | `tableH` .92 (surface height), `handF` .31 (hands this far in front of the origin) |
| `wrap` | both hands together above the table, palms facing | `tableH` .92, `handUp` .20 (height above the table) |
| `carry` | both hands hold `held` in front of the waist / chest | `held`, `hold` |
| `handover` | right arm extended forward (0.5 m) holding `held` | `held`, `hold` |
| `receive` | both hands forward, palms up | |
| `wave` | right hand raised beside the head | |
| `phone` | looking down at a phone in the right hand (phone is created) | |
| `point` | right arm straight forward | |
| `reach` | right arm up to a shelf, head up | `reachH` 1.8 (clamped to what the arm reaches, about height + 0.25) |
| `browse` | looking slightly up, right hand at the chin, left arm across | |
| `sit` | pelvis on a seat, hands on the thighs | `seatH` .45, `footH` (foot-rest height; default floor, or auto for stools higher than about 0.5) |
| `ride` | on a scooter: hands on the grips, feet on the board, torso leans until the arms reach | `seatH` .78, `gripH` 1.02, `gripF` .67, `gripHalf` .28, `footH` .30, `footF` .35 |

Any pose also accepts `headYaw` (rad, + = toward the person's left, i.e. +x at `ry = 0`) and `headPitch` (rad, + = down).

- **Stations**: stand the worker at the station's `anchors.worker` and pass `tableH: anchors.top`. The hands land `handF` (0.31 m × height/1.7) in front of the person's origin, so the origin must be about 0.25–0.35 m behind the table edge.
- **Sitting**: put the person's (x, z) on the seat anchor and pass `seatH` = seat anchor y. The pelvis is directly above the origin; knees and feet extend about 0.45 m toward +z (local), the back is 0.12 m behind.
- **Riding**: put the person's (x, y, z, ry) at the scooter's seat anchor (x, z) with y = the scooter's ground level, and pass the scooter's numbers: `seatH = anchors.seat[1]`, `gripH = anchors.grips[1]`, `gripF = anchors.grips[2] - anchors.seat[2]`, `gripHalf = anchors.gripHalf`, `footH = anchors.feet[1]`, `footF = anchors.feet[2] - anchors.seat[2]`. Defaults match the standard delivery scooter.

### Held items (`held`, `hold`, `heldHand`)

`held` is any `Object3D` you built (bouquet, bag, box) following the hand-held contract (origin = grip point, upright along +y). It is re-parented into the person and kept upright. `hold` chooses how it is held (default `'handle'`; if omitted, `held.userData.hold` is used when present):
- `'handle'` (bouquet): `carry` = both fists on the handle at waist height, bouquet tilted toward the right shoulder; `handover` = in the right fist, tilted forward.
- `'box'` (kit box, flower box; origin = centre of the bottom face): `carry` = on two flat palms in front of the waist, hand spacing from `held.userData.size.w` or `holdW` (half spacing); `handover` = on the right palm.
- `'bag'` (origin = top of the handle loop): hangs from the hand; works with `stand`, `idle`, `walk`, `sit`, `handover`.
- With any other pose the item is placed at the right hand (`heldHand: 'L'` for the left); with `wrap` it sits between the two hands.

### `userData`
- `height` · `size = { w, h, d }` (h includes head wear) · `person = { name, pose, sex }`
- `anchors` (person-local metres, after posing): `headTop`, `handR`, `handL` (palm centres), `chest` (front of the chest), `tag` (headTop + 0.25)
- `joints`: `body, pelvis, spine, neck, head, shoulderR/L, elbowR/L, wristR/L, gripR/L, hipR/L, kneeR/L, ankleR/L` (Groups; rotate them to tweak a pose, e.g. `p.userData.joints.head.rotation.y = .4`)
- `tag` (the name-tag Sprite, when `name` is set) · `held` (the Group that carries the held item)

The person's right hand is on **−x** and the left on **+x** (the figure faces +z).

## 3. Cast

- `SHAH(opts)` → Group. Man, 1.72 m, medium-tan skin, short black hair, glasses, light short beard, watch, tag "Shah" in `#2f6f8f`.
- `AISYAH(opts)` → Group. Woman, 1.58 m, light-tan skin, always a tudung, tag "Aisyah" in plum.
- Both take every `person` option plus `outfit`: a key of `OUTFITS` or your own object of person options. `name: null` removes the tag.
- `OUTFITS = { urban, park, kampung, mall, home }`, each `{ shah: {...}, aisyah: {...} }` (plain person options):

| key | Shah | Aisyah |
| --- | --- | --- |
| `urban` | plum polo, dark trousers, dark-plum apron with logo | blush baju kurung, dusty-rose bawal, plum apron with logo |
| `park` | denim-blue short-sleeved shirt, khaki chinos, sneakers, cream apron with logo | sage cardigan over cream, cream long skirt, cream shawl, cream apron with logo |
| `kampung` | muted-teal baju melayu, plum-and-gold sampin, black songkok, sandals | cream floral baju kurung, rose bawal, sandals |
| `mall` | white long-sleeved shirt, charcoal trousers, plum apron with logo | plum kurung moden (plum top + skirt), blush satin shawl |
| `home` | grey t-shirt, blue checked kain pelikat, slippers | long mauve-grey cardigan over a long plum-grey dress, mauve instant tudung, slippers |

- `CUSTOMERS` (12 option presets) and `customer(i = 0, overrides)` → Group (index wraps): 0 Malay woman, mustard bawal, teal floral kurung, tote · 1 Malay man, navy polo, khaki trousers · 2 Chinese-Malaysian woman, long hair, white blouse, jeans, handbag · 3 Indian-Malaysian man, striped shirt, glasses, moustache · 4 older Malay woman, lilac shawl, long cardigan, glasses, handbag · 5 older Chinese-Malaysian man, thin grey hair, green polo · 6 Indian-Malaysian woman, hair bun, magenta batik kurta over cream trousers, handbag · 7 older Malay man, kopiah, cream baju melayu, purple sarung · 8 young woman, black instant tudung, pink hoodie, jeans, backpack · 9 young man, cap, orange t-shirt, jeans, backpack · 10 child (girl, 1.18 m, ponytail) · 11 elderly Malay woman with a walking stick.
- `RIDERS` (3 presets) and `rider(i = 0, overrides)` → Group: 0 teal jacket, white helmet, teal thermal box · 1 yellow jacket, black helmet, charcoal thermal box · 2 woman, red jacket, grey helmet, backpack. Generic colours, no branding. Default pose is `stand`; pass `pose: 'ride'` on a scooter, `'walk'` / `'receive'` when collecting in the shop (`bag: null` removes the thermal box).

## 4. `nameTag(text, { color = PLUM, scale = 1, parent, x, y, z })` → Sprite

White pill, coloured outline and dot, Jost 600 dark text, pointer underneath. **Constant on-screen size** (about 150 px wide for a five-letter name in a 1600 px frame, scaled with the frame width) at any distance and field of view, drawn on the overlay layer (always on top, not affected by post-processing). The pointer tip is the sprite's position; `person` puts it 0.25 m above the top of the head. `person({ name })` creates it for you; call `nameTag` directly only for other floating labels (e.g. over a rider).

## 5. Pitfalls and tips

- `SHAH`, `AISYAH`, `customer`, `rider` BUILD a person (they return Groups, not option objects). Do not pass their result to `person`.
- Tags do not shrink with distance: in a wide shot with people closer than about 1 m apart the tags overlap. Keep named people 1.2 m or more apart, or use `tagScale: .8`.
- `s` (scale) scales the whole figure; prefer `height` for size. Use real heights (women 1.50–1.65, men 1.62–1.78).
- Feet stand on the y you give. On a raised floor pass `y: floorY` (or parent the person to the floor group).
- `work` / `wrap` need the table in front (+z local). A person behind a counter facing the public has `ry` equal to the counter's `ry`; a customer facing them has `ry + Math.PI`.
- A long garment on a seated person is replaced by a simple lap / drop shape; `sampin` and the apron skirt are omitted when seated. Prefer trousers for seated men, and do not seat staff in aprons in hero shots.
- In `carry` and `handover` with a 0.5 m bouquet the flowers reach face height; from straight in front they can hide the face. Turn the person 20–40° to the camera.
- `walk` in a skirt shows a short stride only; `ride` in a skirt works but looks stiff — riders wear trousers.
- A `handbag` / `tote` hangs on the left shoulder; a `held` bag goes to the right hand, so both can be used together.
- Raised arms (`wave`, `reach`) pass through the shoulder drape of a tudung a little; acceptable from normal camera distances.
- Faces are drawn textures on the front 140° of the head: fine from 1.3 m and beyond, not meant for extreme close-ups or profile-only shots.
- Importing the module adds nothing to the scene; textures and geometries are cached across people.
