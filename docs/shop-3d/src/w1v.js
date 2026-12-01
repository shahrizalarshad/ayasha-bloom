// WORLD 1 — Shoplot bandar, pagi. Corner double shoplot (12.2 × 16 m inside = 195 m²), two storeys, town centre, morning.
import { THREE, scene, finish, brandSign, panel, textTex, box, mat, group, PLUM, PLUM_DARK, CREAM, BLUSH, GOLD,
  fx, people, product, props, arch, town, env, vehicles } from './lib/index.js';
const { M } = arch, PI = Math.PI, RH = 3.8, CY = RH - .06;


const TH = {
  a: { floor: M.polishedConcrete('#b3afa8'), wall: M.brick('#ebe6de'), back: M.plaster('#3a3336'), ceiling: 'exposed', col: M.concrete('#a9a7a2'), wood: '#c79e6d', metal: '#26262a', wrapWood: '#d9c3a0', wrapMetal: '#26262a', stockMetal: '#26262a', stockBoard: '#c9a27a', readyWood: '#c79e6d', readyBack: '#ece6dc',
       ctFront: '#3a3336', ctTop: '#c9a27a', feat: '#3a3336', logo: 'plum', sofa: '#6d6a64', arm: '#b9794f', rug: ['moroccan', '#e7dccb', '#3a3336'], pend: ['dome', '#1d1d20'], pend2: ['dome', '#1d1d20'], pend3: ['cone', '#1d1d20'], pot: 'concrete', plinth: '#d9d4cb', plinthBase: '#26262a', table: '#c79e6d', signMetal: '#1d1d20', track: '#1d1d20', fill: .46, fillColor: '#fff1dc' },
  b: { floor: M.marble('#f1ece4'), wall: M.plaster('#f3dfe0'), back: M.plaster(PLUM), ceiling: 'plain', col: null, wood: '#efe6da', metal: '#c9a24b', wrapWood: '#f3ece2', wrapMetal: '#c9a24b', stockMetal: '#c9a24b', stockBoard: '#f3efe8', readyWood: '#f3efe8', readyBack: '#f3dfe3',
       ctFront: '#f3efe8', ctTop: '#efe9df', feat: '#f3dfe0', logo: 'white', sofa: '#8c2f57', arm: '#e3b9c2', rug: ['plain', '#e9d3d6', PLUM], pend: ['globe', '#c9a24b'], pend2: ['globe', '#c9a24b'], pend3: ['cone', '#c9a24b'], pot: '#c9a24b', plinth: '#f3efe8', plinthBase: '#c9a24b', table: '#efe9df', signMetal: '#c9a24b', track: '#f3efe8', fill: .6, fillColor: '#fff3e6' },
  c: { floor: M.floorWood('light', { along: 'x' }), wall: M.plaster('#f4ede2'), back: M.plaster('#9fb39a'), ceiling: 'timber', col: M.timber('#b98b58'), wood: '#d7b889', metal: '#8a5f3c', wrapWood: '#ead9bd', wrapMetal: '#b9a27c', stockMetal: '#8a5f3c', stockBoard: '#e2cfa8', readyWood: '#d7b889', readyBack: '#e6eedd',
       ctFront: '#9fb39a', ctTop: '#d7b889', feat: '#d7b889', logo: 'timber', sofa: '#9fb39a', arm: '#e9d3c0', rug: ['stripe', '#ead9bd', '#9fb39a'], pend: ['rattan', null], pend2: ['rattan', null], pend3: ['dome', '#f3efe8'], pot: 'basket', plinth: '#e6d6ba', plinthBase: '#8a5f3c', table: '#d7b889', signMetal: '#8a5f3c', track: '#8a5f3c', fill: .5, fillColor: '#fff0dc' },
}, T = TH[globalThis.W1T || 'a'], TK = globalThis.W1T || 'a';
const pend = (o, [shade, color]) => { const p = props.pendant({ ...o, shade, ...(color ? { color } : {}) }); if (shade === 'rattan') p.traverse(m => { m.userData.noAO = true; }); return p; };
const atm = await fx.atmosphere('morning', { focus: [1, 0, -3], radius: 32, sunAzimuth: 42, sunElevation: 40 });

// ------------------------------------------------------------------ SHELL
const WHITE = '#f4efe6';
const shop = arch.room({ x: 0, z: -8, w: 12.6, d: 16.4, h: RH, outer: M.plaster(WHITE), inner: T.wall, floor: T.floor, ceiling: T.ceiling,
  walls: {
    front: { openings: [{ type: 'shopfront', c: 0, w: 11.2, h: 3.2, door: 'double', doorOpen: 1, doorW: 2.0, swing: 'in' }] },
    right: { openings: [{ type: 'window', at: 4.0, w: 5.6, h: 2.1, sill: .8, style: 'fixed', cols: 3, rows: 1 }, { type: 'door', at: 11.8, w: 1.2, h: 2.2, leaf: 'glass', open: 1, swing: 'out', hinge: 'left' }] },
    back: { inner: T.back, openings: [] },
  } });
const P = shop.userData.parts;
const cols = [-5.33, -10.67].map(z => (T.col ? arch.column({ x: 0, z, w: .4, h: CY, material: T.col }) : (() => { const g = group(0, 0, z, 0, scene); const c = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, CY, 32), mat('#c9a24b', { metalness: .85, roughness: .28 })); c.position.y = CY / 2; c.castShadow = true; g.add(c); return g; })()));
// closed staff door drawn on the back wall
box(1.06, 2.2, .03, mat('#5e1337'), 4.05, 1.1, -15.99); box(.9, 2.1, .04, mat('#7a1a47', { roughness: .5 }), 4.05, 1.05, -15.98); box(.04, .12, .05, mat(GOLD, { metalness: .8, roughness: .3 }), 3.72, 1.05, -15.95);

// upper storey (over the shop and the five-foot way), roof, walkway
const top = group(0, 0, 0, 0, scene);
const upper = arch.room({ parent: top, y: 3.95, z: -6.8, w: 12.6, d: 18.8, h: 3.6, outer: M.plaster(WHITE), floor: M.concrete(), ceiling: 'plain', skirting: false,
  walls: { front: { openings: [-4.5, -1.5, 1.5, 4.5].map(c => ({ type: 'window', c, w: 1.9, h: 1.4, sill: 1.8, style: 'fixed', cols: 2 })) },
           right: { openings: [2.6, 6.6, 10.6, 14.6].map(at => ({ type: 'window', at, w: 1.9, h: 1.4, sill: 1.8, style: 'fixed', cols: 2 })) } } });
arch.flatRoof({ parent: top, y: 7.55, z: -6.8, w: 12.6, d: 18.8, parapet: .6, wall: M.plaster(WHITE) });
box(1.8, 1.3, 1.8, mat('#d9d9d6', { roughness: .5 }), -3, 8.45, -12, top); box(.9, .5, .7, mat('#c9c9c9'), 3, 8.05, -3, top);
box(12.6, .16, 2.4, mat('#ebe6dc'), 0, 3.87, 1.4, top);                              // slab over the walkway
box(12.6, .5, .3, mat(WHITE), 0, 3.55, 2.45, top);                                   // edge beam
[-6.1, 0, 6.1].forEach(x => arch.column({ x, z: 2.4, w: .4, h: 3.8, material: M.plaster(WHITE) }));
// sun-shade ledges over the upper windows
[-4.5, -1.5, 1.5, 4.5].forEach(x => box(2.2, .08, .5, mat(WHITE), x, 7.25, 2.85, top));
[2.6, 6.6, 10.6, 14.6].forEach(a => box(.5, .08, 2.2, mat(WHITE), 6.55, 7.25, 2.6 - .2 - a, top));
const signs = group(0, 0, 0, 0, scene);
brandSign(11.8, 1.35, 0, 4.72, 2.67, 0, signs, { tagline: 'BRICK BOUQUETS · BANGI', variant: 'light', scale: .95 });
brandSign(5.2, 1.2, 6.37, 4.75, -9, PI / 2, signs, { variant: 'light', scale: .85 });
arch.floor({ x: 0, y: .02, z: 1.5, w: 12.6, d: 2.6, t: .1, material: M.floorTile('#ddd6c9', .4) });
// side elevation: blush band, awning over the windows, rider canopy + sign
const blush = mat(BLUSH, { roughness: .8 });
box(.03, .78, 11.0, blush, 6.315, .39, -5.7); box(.03, .78, 3.7, blush, 6.315, .39, -14.3);
arch.awning({ x: 6.3, y: 3.3, z: -4.0, ry: PI / 2, w: 6.2, depth: 1.3, style: 'striped', color: PLUM });
arch.awning({ x: 6.3, y: 2.55, z: -11.8, ry: PI / 2, w: 1.9, depth: 1.0, style: 'metal', color: PLUM_DARK });
panel(textTex('RIDER', { w: 512, h: 160, bg: PLUM, color: CREAM }), 1.1, .34, { x: 6.33, y: 3.0, z: -11.8, ry: PI / 2 });
arch.airconCompressor({ x: 6.3, y: 2.9, z: -14.6, ry: PI / 2 }); arch.downpipe({ x: 6.3, z: -15.9, ry: PI / 2, h: 7.5 });

// ------------------------------------------------------------------ TOWN + STREET
env.ground({ kind: 'asphalt', w: 260, d: 260 });
town.shoplotRow({ z: -6.4, units: [{}, { storeys: 3 }, {}, {}], gapFor: { at: 4, w: 12.6 } });
env.ground({ kind: 'paving', w: 46, d: 2.3, x: -11, z: 3.8, y: .015 });
const pk = env.parking({ bays: 10, x: -8.2, z: 7.6 });
const CARS = [['sedan', 'silver'], ['hatch', 'red'], null, ['suv', 'white'], ['mpv', 'champagne'], null, ['hatch', 'blue'], null, ['sedan', 'maroon'], null];
pk.userData.anchors.bays.forEach((b, i) => CARS[i] && vehicles.car({ parent: pk, ...b, style: CARS[i][0], color: CARS[i][1], steer: (i % 3 - 1) * .2 }));
env.road({ length: 160, z: 13.9, x: -10 });
env.road({ length: 60, along: 'z', x: 12.6, z: -19.9 });
env.sidewalk({ from: [7.55, 3.6], to: [7.55, -50], w: 2.5, h: .08, kerb: 1 });
env.sidewalk({ from: [17.6, 10], to: [17.6, -50], w: 2.5, h: .08, kerb: -1 });
env.sidewalk({ from: [-80, 18.9], to: [60, 18.9], w: 2.6, h: .08, kerb: -1 });
env.ground({ kind: 'paving', w: 140, d: 8, x: -10, z: 24.2, y: .015 });
town.shoplotRow({ x: 28.2, z: -16, ry: -PI / 2, units: 4, signOffset: 5 });
town.mosque({ x: 12.6, z: -78 });
town.apartmentBlock({ x: -30, z: -95, floors: 14, haze: .35 }); town.apartmentBlock({ x: -80, z: -70, floors: 10, ry: .5, haze: .4, color: '#e9ded6' });
town.skyline({ radius: 210, arc: [-180, 180], count: 40, style: 'suburb' });
[[17.7, -9], [17.7, -22], [17.7, -36], [7.6, -24], [7.6, -38], [-36, 4.5], [-34, 19.4], [-12, 19.6], [42, 19.4]].forEach(([x, z], i) => env.tree({ kind: i % 3 === 2 ? 'ketapang' : 'angsana', x, z, h: 9.5 + (i % 3) }));
env.lampPost({ style: 'street', x: 17.3, z: 3.5, ry: -PI / 2 }); env.lampPost({ style: 'street', x: -14, z: 18.3, ry: PI }); env.lampPost({ style: 'street', x: 17.3, z: -28, ry: -PI / 2 });
env.powerLines({ points: [[-70, 20.3], [-40, 20.3], [-10, 20.3]] });
vehicles.parkedRow({ x: -14, z: 24.5, n: 9, seed: 4, gaps: .3 });
// rider bay on the side pavement
const yel = mat('#e9c22f', { roughness: .7 });
[[7.25, 2.6, .08, .01], [8.75, 2.6, .08, .01]].forEach(([x]) => box(.08, .012, 2.6, yel, x, .087, -13.6)); box(1.58, .012, .08, yel, 8.0, .087, -12.3); box(1.58, .012, .08, yel, 8.0, .087, -14.9);
env.bollard({ x: 8.65, y: .08, z: -10.9 }); env.bollard({ x: 8.65, y: .08, z: -15.4 });
vehicles.deliveryScooter({ x: 8.0, y: .08, z: -13.6, ry: 0, steer: .3 });
people.rider(0, { x: 7.45, y: .08, z: -12.0, ry: -PI / 2 + .3, pose: 'phone' });
[-9.2, -8.2, -7.3].forEach((x, i) => vehicles.kapcai({ x, z: 3.9, ry: PI + (i - 1) * .12, color: ['#b3202a', '#1f3f7a', '#222'][i] }));
props.aFrameSign({ x: 2.3, y: .02, z: 2.9, ry: .25 });
env.pottedPlant({ kind: 'ficus', pot: 'white', x: -1.7, y: .02, z: .75 }); env.pottedPlant({ kind: 'ficus', pot: 'white', x: 1.7, y: .02, z: .75 });
env.pottedPlant({ kind: 'bougainvillea', pot: 'terracotta', x: 5.6, y: .02, z: 1.0 }); env.bin({ style: 'park', x: -5.4, y: .02, z: 2.0 });
env.planterBox({ x: 6.75, y: .08, z: -4, ry: PI / 2, w: 4.6, plants: 'flowers' });
people.customer(2, { x: 1.0, z: 5.0, ry: PI - .15, pose: 'walk' });
people.customer(3, { x: -9.5, z: 1.3, ry: PI / 2, pose: 'walk' }); people.customer(5, { x: -15.5, z: 3.7, ry: .6, pose: 'idle' }); people.customer(7, { x: -3.6, y: .02, z: 1.6, ry: -PI / 2, pose: 'walk' });

// ------------------------------------------------------------------ INTERIOR
const I = group(0, 0, 0, 0, scene), orders = props.demoOrders();
const put = (g, a, extra = {}) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return { x: g.position.x + a.x * c + a.z * s, z: g.position.z - a.x * s + a.z * c, ry: g.rotation.y + (a.ry || 0), ...extra }; };
// STOK KIT (left wall) · PASANG (back-left) · BALUT (back-right) · SIAP (right wall)
product.stockWall({ parent: I, bays: 6, x: -5.85, z: -9.4, ry: PI / 2, metal: T.stockMetal, board: T.stockBoard });
const benchA = product.assemblyBench({ parent: I, x: -3.9, z: -13.6, wood: T.wood, metal: T.metal }), benchB = product.assemblyBench({ parent: I, x: -1.3, z: -13.6, wood: T.wood, metal: T.metal });
const wrapA = product.wrapStation({ parent: I, x: 1.9, z: -13.6, variant: 'pink', wood: T.wrapWood, metal: T.wrapMetal }), wrapB = product.wrapStation({ parent: I, x: 4.25, z: -13.6, variant: 'wild', wood: T.wrapWood, metal: T.wrapMetal });
product.readyWall({ parent: I, bays: 3, x: 5.87, z: -9.05, ry: -PI / 2, wood: T.readyWood, back: T.readyBack });
props.orderBoard({ parent: I, x: 0, y: 2.25, z: -15.98, w: 3.0, h: 1.6, orders });
props.trolley({ parent: I, x: -4.6, z: -11.6, ry: .4, load: 3 }); props.cartonStack({ parent: I, x: -5.5, z: -15.3, n: 7 }); props.cartonStack({ parent: I, x: 5.4, z: -15.4, n: 4 });
props.wallClock({ parent: I, x: -3.2, y: 2.9, z: -15.98 }); props.aircon({ parent: I, x: 3.0, y: 3.2, z: -15.98 }); props.fireExtinguisher({ parent: I, x: 5.2, z: -15.98 });
// counter + feature wall
const ct = props.counter({ parent: I, x: 2.6, z: -8.3, w: 2.8, front: T.ctFront, top: T.ctTop });
box(3.3, 2.7, .16, mat(T.feat, { roughness: .6 }), 2.6, 1.35, -10.0, I);
props.logoWall({ parent: I, x: 2.0, y: 2.0, z: -9.915, w: 1.9, variant: T.logo, frame: false });
props.orderScreen({ parent: I, x: 3.65, y: 1.95, z: -9.915, w: 1.0, orders });
product.bouquet({ parent: I, variant: 'rose', stand: true, x: 1.55, y: 1.05, z: -8.3 }); product.kitBox({ parent: I, product: 3, x: 3.55, y: 1.05, z: -8.45, ry: .3 });
// display (front-left) + flower wall photo corner
props.flowerWall({ parent: I, x: -6.08, z: -2.4, ry: PI / 2, w: 2.6, h: 2.6 });
const pl = props.plinth({ parent: I, x: -2.7, z: -2.2, set: 3, color: T.plinth, base: T.plinthBase });
pl.userData.anchors.tops.forEach(([x, y, z], i) => product.bouquet({ parent: pl, x, y, z, stand: true, variant: ['thumb', 'wild', 'pink'][i], detail: 2 }));
const dt = props.displayTable({ parent: I, shape: 'round', w: 1.2, x: -3.9, z: -4.7, top: T.table });
dt.userData.anchors.spots.forEach(([x, y, z], i) => i === 1 ? product.flowerBox({ parent: dt, x, y, z }) : product.bouquet({ parent: dt, x, y, z, stand: true, variant: ['flower', 'rose', 'rose'][i] }));
const pl2 = props.plinth({ parent: I, x: -1.3, z: -4.6, set: 2, color: T.plinth, base: T.plinthBase });
pl2.userData.anchors.tops.forEach(([x, y, z], i) => i ? product.flowerBox({ parent: pl2, x, y, z, variant: 'petite' }) : product.bouquet({ parent: pl2, x, y, z, stand: true, variant: 'wild', detail: 2 }));
const gd = props.gondola({ parent: I, x: -4.3, z: -.75, ry: 0, w: 1.6, h: 1.1 });
product.kitStack({ parent: gd, n: 3, x: -.4, y: gd.userData.anchors.levels[0], z: gd.userData.anchors.sides[1] }); [0, 3, 4].forEach((p, i) => product.kitBox({ parent: gd, product: p, x: -.45 + i * .45, y: gd.userData.anchors.levels[2] ?? 1.1, z: gd.userData.anchors.sides[1], ry: PI }));
// lounge by the side windows
props.rug({ parent: I, x: 3.9, z: -3.7, w: 3.4, d: 2.6, pattern: T.rug[0], color: T.rug[1], accent: T.rug[2] });
const sofa = props.sofa({ parent: I, x: 5.45, z: -3.7, ry: -PI / 2, seats: 3, color: T.sofa });
props.armchair({ parent: I, x: 2.5, z: -2.8, ry: PI / 2 + .25, color: T.arm }); props.armchair({ parent: I, x: 2.5, z: -4.6, ry: PI / 2 - .25, color: T.arm });
const cf = props.coffeeTable({ parent: I, x: 3.95, z: -3.7 }); props.vases({ parent: cf, y: cf.userData.anchors.top, n: 2 });
props.plant({ parent: I, kind: 'fiddle', x: 5.5, z: -.8, pot: T.pot }); props.plant({ parent: I, kind: 'palm', x: 5.4, z: -6.3, pot: T.pot }); props.plant({ parent: I, kind: 'monstera', x: -5.3, z: -5.4, pot: T.pot });
props.plant({ parent: I, kind: 'snake', x: 1.0, z: -9.6, pot: 'white' }); props.planter({ parent: I, x: 1.3, z: -6.9, w: 1.4, ry: PI / 2 });
props.doormat({ parent: I, x: 0, z: -.75 });
props.posterRow({ parent: I, x: -6.09, y: 2.0, z: -4.9, ry: PI / 2, n: 2, w: .5 });
// signs and fittings
const hs = (text, sub, x, z, ry = 0) => props.hangingSign({ parent: I, text, sub, x, y: CY - (T.ceiling === 'timber' ? .25 : 0), z, ry, drop: CY - (T.ceiling === 'timber' ? .25 : 0) - 2.55 - .42, metal: T.signMetal });
hs('KIT STOCK', 'Brick kit boxes', -4.5, -9.4, PI / 2); hs('ASSEMBLY', 'Build station', -2.6, -12.4); hs('WRAPPING', 'Wrap & ribbon', 2.75, -12.4); hs('READY', 'Ready for pickup', 4.75, -9.05, PI / 2); hs('COUNTER', 'Pay & collect', 2.6, -7.7);
[[-3.9, -4.7], [-2.7, -2.4], [-1.3, -4.6]].forEach(([x, z]) => pend({ parent: I, x, y: CY, z, drop: 1.25 }, T.pend));
[[3.3, -3.0], [4.5, -4.4]].forEach(([x, z]) => pend({ parent: I, x, y: CY, z, drop: 1.35 }, T.pend2));
[1.7, 2.6, 3.5].forEach(x => pend({ parent: I, x, y: CY, z: -8.3, drop: 1.55 }, T.pend3));
[-3.9, -1.3, 1.9, 4.25].forEach(x => pend({ parent: I, x, y: CY, z: -13.5, drop: 1.3 }, T.pend3));
props.trackLight({ parent: I, x: -4.2, y: CY, z: -9.4, ry: -PI / 2, len: 6, heads: 6, color: T.track }); props.trackLight({ parent: I, x: 4.4, y: CY, z: -9.05, ry: PI / 2, len: 3.2, heads: 4, color: T.track });
props.trackLight({ parent: I, x: -3, y: CY, z: -1.6, len: 4, heads: 5, aim: -.5, color: T.track });


props.orderBoard({ parent: I, x: 2.6, y: 1.65, z: -10.085, ry: PI, w: 2.7, h: 1.45, orders });
// ---- theme extras
if (TK === 'a') {
  [[-1.5, -1.4], [1.6, -5.6], [-4.6, -7.4], [4.6, -6.9], [-1.0, -8.2]].forEach(([x, z]) => props.plant({ parent: I, kind: 'hanging', x, y: CY - .5, z, drop: .9, trail: .9, pot: 'black' }));
  env.stringLights({ parent: I, points: [[-5.9, 3.0, -.4], [-2, 2.9, -.4], [2, 2.9, -.4], [5.9, 3.0, -.4]], sag: .25 }); env.stringLights({ parent: I, points: [[5.95, 3.0, -1], [5.95, 3.0, -7]], sag: .2 });
  props.partition({ parent: I, style: 'slat', x: -.9, z: -7.0, w: 2.2, h: 2.2, color: '#c79e6d', frame: '#26262a' });
  props.stool({ parent: I, x: 1.0, z: -7.3, h: .72, variant: 'metal', color: '#26262a' }); props.cartonStack({ parent: I, x: -5.4, z: -14.3, n: 4 });
}
if (TK === 'b') {
  const cove = new THREE.MeshStandardMaterial({ color: '#fff4e2', emissive: '#ffe9c8', emissiveIntensity: 1.6 });
  box(11.6, .05, .14, cove, 0, CY - .03, -.4, I); box(11.6, .05, .14, cove, 0, CY - .03, -15.8, I); box(.14, .05, 15.2, cove, -5.9, CY - .03, -8, I); box(.14, .05, 15.2, cove, 5.9, CY - .03, -8, I);
  const inlay = mat(PLUM, { roughness: .35 }); box(11.2, .012, .12, inlay, 0, .017, -.7, I); box(11.2, .012, .12, inlay, 0, .017, -15.4, I); box(.12, .012, 14.7, inlay, -5.6, .017, -8.05, I); box(.12, .012, 14.7, inlay, 5.6, .017, -8.05, I);
  for (let x = -4.5; x <= 4.5; x += 3) for (let z = -2; z >= -14.5; z -= 3.1) props.downlight({ parent: I, x, y: CY, z });
  props.glassCabinet({ parent: I, x: -1.2, z: -7.3 }); props.glassCabinet({ parent: I, x: -2.4, z: -7.3 });
  [[-2.3, -2.5, 1.7], [-3.1, -2.0, 2.0], [-2.9, -2.9, 1.4]].forEach(([x, z, d]) => props.pendant({ parent: I, x, y: CY, z, drop: d, shade: 'globe', color: '#c9a24b' }));
}
if (TK === 'c') {
  [[-1.5, -1.2], [1.6, -5.6], [4.6, -6.9], [-1.0, -8.2]].forEach(([x, z]) => props.plant({ parent: I, kind: 'hanging', x, y: CY - .35, z, drop: .8, trail: .8, pot: 'terracotta' }));
  props.planter({ parent: I, x: -1.0, z: -7.0, w: 2.4, color: '#e6d6ba', kinds: ['fern', 'monstera', 'snake', 'fern', 'monstera'] }); props.planter({ parent: I, x: 5.6, z: -12.0, ry: PI / 2, w: 1.4, color: '#e6d6ba' });
  props.plant({ parent: I, kind: 'palm', x: -5.4, z: -15.2, pot: 'basket' }); props.plant({ parent: I, kind: 'fiddle', x: .9, z: -15.3, pot: 'basket' }); props.plant({ parent: I, kind: 'fern', x: 1.2, z: -1.0, pot: 'terracotta' });
  props.ceilingFan({ parent: I, x: -3, y: CY - .25, z: -8, drop: .45 }); props.ceilingFan({ parent: I, x: 3.6, y: CY - .25, z: -5.4, drop: .45 });
  props.wallShelf({ parent: I, x: 6.09, y: 1.3, z: -13.6, ry: -PI / 2, w: 1.6, wood: '#d7b889' });
}
// cast
const aB = put(benchB, benchB.userData.anchors.worker), aW = put(wrapA, wrapA.userData.anchors.worker);
const shah = people.SHAH({ outfit: 'u1', ...aB, pose: 'work', tableH: benchB.userData.anchors.top });
const ais = people.AISYAH({ outfit: 'u1', ...aW, pose: 'wrap', tableH: wrapA.userData.anchors.top });
people.customer(0, { x: 2.9, z: -7.35, ry: PI + .2, pose: 'idle', held: product.paperBag(), hold: 'bag' });
people.customer(8, { x: -2.1, z: -3.6, ry: -.5, pose: 'browse' }); people.customer(9, { x: -3.2, z: -3.5, ry: .35, pose: 'point' });
people.customer(6, { x: -3.0, z: -5.6, ry: -2.2, pose: 'idle' }); people.customer(10, { x: -4.6, z: -5.7, ry: 1.2, pose: 'point' });
const seat = sofa.userData.anchors.seats?.[0] || sofa.userData.anchors.seat;
people.customer(1, { parent: sofa, x: seat[0], z: seat[2], seatH: seat[1], pose: 'sit', phone: 'hand' });
people.customer(4, { ...put({ position: { x: 5.87, z: -9.05 }, rotation: { y: -PI / 2 } }, { x: -.9, z: .95, ry: PI }), pose: 'reach', reachH: 1.5 });

// light
fx.interiorFill({ x: 0, z: -8, w: 12.2, d: 16, h: CY, intensity: T.fill, color: T.fillColor });
fx.indoors([I, P.floor, P.ceiling, ...cols], .5);
fx.lamp({ x: -2.7, y: 2.4, z: -3.6, intensity: 9 }); fx.lamp({ x: 3.9, y: 2.3, z: -3.7, intensity: 7 }); fx.lamp({ x: 2.6, y: 2.1, z: -8.1, intensity: 7 });
fx.lamp({ x: -2.6, y: 2.4, z: -13.2, intensity: 10 }); fx.lamp({ x: 2.75, y: 2.4, z: -13.2, intensity: 10 });

fx.post(); fx.finalize();
finish({
  int: { pos: [-5.3, 1.95, -.5], look: [2.0, 1.25, -11], fov: 64, focus: [0, 0, -8], shadowRadius: 14 },
  int2: { pos: [5.2, 2.0, -15.2], look: [-2.2, 1.2, -4.5], fov: 66, focus: [0, 0, -8], shadowRadius: 14 },
  duo: { pos: [.3, 1.7, -10.3], look: [.3, 1.2, -14.4], fov: 50, hide: [cols[1]], focus: [0, 0, -13], shadowRadius: 8 },
  top: { pos: [14, 25, 13], look: [.8, 0, -7.2], fov: 36, exposure: .95, hide: [top, signs, P.ceiling] },
});
