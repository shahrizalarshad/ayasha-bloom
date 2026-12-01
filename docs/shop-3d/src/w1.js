// WORLD 1 — Shoplot bandar, pagi. Corner double shoplot (12.2 × 16 m inside = 195 m²), two storeys, town centre, morning.
import { THREE, scene, finish, brandSign, panel, textTex, box, mat, group, PLUM, PLUM_DARK, CREAM, BLUSH, GOLD,
  fx, people, product, props, arch, town, env, vehicles } from './lib/index.js';
const { M } = arch, PI = Math.PI, RH = 3.8, CY = RH - .06;

const atm = await fx.atmosphere('morning', { focus: [1, 0, -3], radius: 32, sunAzimuth: 42, sunElevation: 40 });

// ------------------------------------------------------------------ SHELL
const WHITE = '#f4efe6';
const shop = arch.room({ x: 0, z: -8, w: 12.6, d: 16.4, h: RH, outer: M.plaster(WHITE), inner: M.plaster('#f6f1ea'), floor: M.floorWood('oak', { along: 'z' }), ceiling: 'exposed',
  walls: {
    front: { openings: [{ type: 'shopfront', c: 0, w: 11.2, h: 3.2, door: 'double', doorOpen: 1, doorW: 2.0, swing: 'in' }] },
    right: { openings: [{ type: 'window', at: 4.0, w: 5.6, h: 2.1, sill: .8, style: 'fixed', cols: 3, rows: 1 }, { type: 'door', at: 11.8, w: 1.2, h: 2.2, leaf: 'glass', open: 1, swing: 'out', hinge: 'left' }] },
    back: { inner: M.plaster(PLUM), openings: [] },
  } });
const P = shop.userData.parts;
const cols = [-5.33, -10.67].map(z => arch.column({ x: 0, z, w: .4, h: CY, material: M.plaster('#f6f1ea') }));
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
product.stockWall({ parent: I, bays: 6, x: -5.85, z: -9.4, ry: PI / 2 });
const benchA = product.assemblyBench({ parent: I, x: -3.9, z: -13.6 }), benchB = product.assemblyBench({ parent: I, x: -1.3, z: -13.6 });
const wrapA = product.wrapStation({ parent: I, x: 1.9, z: -13.6, variant: 'pink' }), wrapB = product.wrapStation({ parent: I, x: 4.25, z: -13.6, variant: 'wild' });
product.readyWall({ parent: I, bays: 3, x: 5.87, z: -9.05, ry: -PI / 2 });
props.orderBoard({ parent: I, x: 0, y: 2.25, z: -15.98, w: 3.0, h: 1.6, orders });
props.trolley({ parent: I, x: -4.6, z: -11.6, ry: .4, load: 3 }); props.cartonStack({ parent: I, x: -5.5, z: -15.3, n: 7 }); props.cartonStack({ parent: I, x: 5.4, z: -15.4, n: 4 });
props.wallClock({ parent: I, x: -3.2, y: 2.9, z: -15.98 }); props.aircon({ parent: I, x: 3.0, y: 3.2, z: -15.98 }); props.fireExtinguisher({ parent: I, x: 5.2, z: -15.98 });
// counter + feature wall
const ct = props.counter({ parent: I, x: 2.6, z: -8.3, w: 2.8 });
box(3.3, 2.7, .16, mat('#c9a27a', { roughness: .6 }), 2.6, 1.35, -10.0, I);
props.logoWall({ parent: I, x: 2.0, y: 2.0, z: -9.915, w: 1.9, variant: 'timber', frame: false });
props.orderScreen({ parent: I, x: 3.65, y: 1.95, z: -9.915, w: 1.0, orders });
product.bouquet({ parent: I, variant: 'rose', stand: true, x: 1.55, y: 1.05, z: -8.3 }); product.kitBox({ parent: I, product: 3, x: 3.55, y: 1.05, z: -8.45, ry: .3 });
// display (front-left) + flower wall photo corner
props.flowerWall({ parent: I, x: -6.08, z: -2.4, ry: PI / 2, w: 2.6, h: 2.6 });
const pl = props.plinth({ parent: I, x: -2.7, z: -2.2, set: 3 });
pl.userData.anchors.tops.forEach(([x, y, z], i) => product.bouquet({ parent: pl, x, y, z, stand: true, variant: ['thumb', 'wild', 'pink'][i], detail: 2 }));
const dt = props.displayTable({ parent: I, shape: 'round', w: 1.2, x: -3.9, z: -4.7 });
dt.userData.anchors.spots.forEach(([x, y, z], i) => i === 1 ? product.flowerBox({ parent: dt, x, y, z }) : product.bouquet({ parent: dt, x, y, z, stand: true, variant: ['flower', 'rose', 'rose'][i] }));
const pl2 = props.plinth({ parent: I, x: -1.3, z: -4.6, set: 2 });
pl2.userData.anchors.tops.forEach(([x, y, z], i) => i ? product.flowerBox({ parent: pl2, x, y, z, variant: 'petite' }) : product.bouquet({ parent: pl2, x, y, z, stand: true, variant: 'wild', detail: 2 }));
const gd = props.gondola({ parent: I, x: -4.3, z: -.75, ry: 0, w: 1.6, h: 1.1 });
product.kitStack({ parent: gd, n: 3, x: -.4, y: gd.userData.anchors.levels[0], z: gd.userData.anchors.sides[1] }); [0, 3, 4].forEach((p, i) => product.kitBox({ parent: gd, product: p, x: -.45 + i * .45, y: gd.userData.anchors.levels[2] ?? 1.1, z: gd.userData.anchors.sides[1], ry: PI }));
// lounge by the side windows
props.rug({ parent: I, x: 3.9, z: -3.7, w: 3.4, d: 2.6, pattern: 'border' });
const sofa = props.sofa({ parent: I, x: 5.45, z: -3.7, ry: -PI / 2, seats: 3 });
props.armchair({ parent: I, x: 2.5, z: -2.8, ry: PI / 2 + .25, color: '#d9b7bd' }); props.armchair({ parent: I, x: 2.5, z: -4.6, ry: PI / 2 - .25, color: '#d9b7bd' });
const cf = props.coffeeTable({ parent: I, x: 3.95, z: -3.7 }); props.vases({ parent: cf, y: cf.userData.anchors.top, n: 2 });
props.plant({ parent: I, kind: 'fiddle', x: 5.5, z: -.8 }); props.plant({ parent: I, kind: 'palm', x: 5.4, z: -6.3, pot: 'basket' }); props.plant({ parent: I, kind: 'monstera', x: -5.3, z: -5.4, pot: 'blush' });
props.plant({ parent: I, kind: 'snake', x: 1.0, z: -9.6, pot: 'white' }); props.planter({ parent: I, x: 1.3, z: -6.9, w: 1.4, ry: PI / 2 });
props.doormat({ parent: I, x: 0, z: -.75 });
props.posterRow({ parent: I, x: -6.09, y: 2.0, z: -4.9, ry: PI / 2, n: 2, w: .5 });
// signs and fittings
const hs = (text, sub, x, z, ry = 0) => props.hangingSign({ parent: I, text, sub, x, y: CY, z, ry, drop: CY - 2.55 - .42 });
hs('KIT STOCK', 'Brick kit boxes', -4.5, -9.4, PI / 2); hs('ASSEMBLY', 'Build station', -2.6, -12.4); hs('WRAPPING', 'Wrap & ribbon', 2.75, -12.4); hs('READY', 'Ready for pickup', 4.75, -9.05, PI / 2); hs('COUNTER', 'Pay & collect', 2.6, -7.7);
[[-3.9, -4.7], [-2.7, -2.4], [-1.3, -4.6]].forEach(([x, z]) => props.pendant({ parent: I, x, y: CY, z, drop: 1.25, shade: 'dome', color: '#f6f1ea' }));
[[3.3, -3.0], [4.5, -4.4]].forEach(([x, z]) => props.pendant({ parent: I, x, y: CY, z, drop: 1.35, shade: 'rattan' }));
[1.7, 2.6, 3.5].forEach(x => props.pendant({ parent: I, x, y: CY, z: -8.3, drop: 1.55, shade: 'cone', color: '#c9a24b' }));
[-3.9, -1.3, 1.9, 4.25].forEach(x => props.pendant({ parent: I, x, y: CY, z: -13.5, drop: 1.3, shade: 'cone', color: '#2b2b2e' }));
props.trackLight({ parent: I, x: -4.2, y: CY, z: -9.4, ry: -PI / 2, len: 6, heads: 6 }); props.trackLight({ parent: I, x: 4.4, y: CY, z: -9.05, ry: PI / 2, len: 3.2, heads: 4 });
props.trackLight({ parent: I, x: -3, y: CY, z: -1.6, len: 4, heads: 5, aim: -.5 });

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
fx.interiorFill({ x: 0, z: -8, w: 12.2, d: 16, h: CY, intensity: .5 });
fx.indoors([I, P.floor, P.ceiling, ...cols], .5);
fx.lamp({ x: -2.7, y: 2.4, z: -3.6, intensity: 9 }); fx.lamp({ x: 3.9, y: 2.3, z: -3.7, intensity: 7 }); fx.lamp({ x: 2.6, y: 2.1, z: -8.1, intensity: 7 });
fx.lamp({ x: -2.6, y: 2.4, z: -13.2, intensity: 10 }); fx.lamp({ x: 2.75, y: 2.4, z: -13.2, intensity: 10 });

fx.post(); fx.finalize();
finish({
  ext: { pos: [15.2, 1.9, 14.2], look: [.6, 3.5, -4], fov: 58, exposure: .95, hide: [shah.userData.tag, ais.userData.tag] },
  int: { pos: [-5.3, 1.95, -.5], look: [2.0, 1.25, -11], fov: 64, focus: [0, 0, -8], shadowRadius: 14 },
  duo: { pos: [.3, 1.7, -10.3], look: [.3, 1.2, -14.4], fov: 50, hide: [cols[1]], focus: [0, 0, -13], shadowRadius: 8 },
  top: { pos: [14, 25, 13], look: [.8, 0, -7.2], fov: 36, exposure: .95, hide: [top, signs, P.ceiling] },
});
