// lib/arch.js — building elements for THE SHOP: surface materials, walls with openings, shopfronts, doors, windows, roofs,
// stairs, decks, fences, shipping-container shells. Imports ONLY from ./core.js. Reference: lib/API-arch.md
import { THREE, scene, mat, mesh, group, root, canvasTex, rnd, shade } from './core.js';

const PI = Math.PI, D2R = PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _c = new Map();
const cache = (k, f) => { if (!_c.has(k)) _c.set(k, f()); return _c.get(k); };
const paint = (c, r = .6, mt = 0) => cache('p' + c + r + mt, () => mat(c, { roughness: r, metalness: mt }));

// ============================================================ textures / materials ============================================================
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
function speck(g, w, h, n, a, s = 2) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * a})`; const z = 1 + rnd() * s; g.fillRect(rnd() * w, rnd() * h, z, z); } }
function blot(g, w, h, n, a, r = .25) {
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, rr = (.3 + rnd()) * r * w, c = rnd() > .5 ? '255,255,255' : '0,0,0';
    for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x + dx - rr, y + dy - rr, 2 * rr, 2 * rr); } }
}
/** cached textured material; UVs of arch geometry are in METRES, so texture.repeat = 1 / tile size. */
function surf(key, { tile, px = [512, 512], draw, bump, bumpScale = 1, color, ...mo }) {
  return cache(key, () => {
    const rep = [1 / tile[0], 1 / tile[1]], map = canvasTex(px[0], px[1], draw, rep);
    const m = new THREE.MeshStandardMaterial({ map, roughness: .8, metalness: 0, ...mo });
    if (bump) { const b = canvasTex(px[0], px[1], bump, rep); b.colorSpace = THREE.NoColorSpace; m.bumpMap = b; m.bumpScale = bumpScale; }
    m.userData.tile = tile; m.userData.color = color || '#888'; return m;
  });
}
/** Copy of an arch material whose texture repeats correctly on ONE surface of w × h metres with ordinary 0..1 UVs (core box(), panel, plane). */
export function tileTo(m, w = 1, h = 1) {
  const t = m && m.userData && m.userData.tile; if (!t) return m;
  const c = m.clone(); c.userData = { ...m.userData, tile: null };
  for (const k of ['map', 'bumpMap']) if (m[k]) { c[k] = m[k].clone(); c[k].repeat.set(w / t[0], h / t[1]); c[k].needsUpdate = true; }
  return c;
}
const fit = (m, o) => (o && o.w && o.h ? tileTo(m, o.w, o.h) : m);

function brickDraw(g, w, h, color, bump) {
  fill(g, w, h, bump ? '#4a4a4a' : '#cdc3b4'); const bw = w / 8, bh = h / 16, m = 4;
  for (let r = 0; r < 16; r++) for (let i = -1; i < 8; i++) { const x = (i + (r % 2) * .5) * bw; g.fillStyle = bump ? shade('#c4c4c4', (rnd() - .5) * .12) : shade(color, (rnd() - .5) * .14); g.fillRect(x + m / 2, r * bh + m / 2, bw - m, bh - m); }
  speck(g, w, h, 5000, bump ? .15 : .08, 2);
}
// boards run along canvas y; n boards across; horiz swaps the axes
function boardsDraw(g, w, h, n, color, { gap = 3, bump = false, joints = 0, vary = .07, grain = 16 } = {}, horiz = false) {
  g.save(); if (horiz) g.transform(0, 1, 1, 0, 0, 0);
  const bw = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * bw; g.fillStyle = bump ? shade('#b0b0b0', (rnd() - .5) * .06) : shade(color, (rnd() - .5) * vary * 2); g.fillRect(x, 0, bw, h);
    for (let k = 0; k < grain; k++) { g.strokeStyle = `rgba(${rnd() > .6 ? '255,240,220' : '30,15,5'},${.03 + rnd() * (bump ? .1 : .09)})`; g.lineWidth = .6 + rnd() * 1.6; const gx = x + rnd() * bw; g.beginPath(); g.moveTo(gx, 0); g.bezierCurveTo(gx + (rnd() - .5) * 8, h * .33, gx + (rnd() - .5) * 8, h * .66, gx, h); g.stroke(); }
    for (let k = 0; k < joints; k++) { const y = rnd() * h; g.fillStyle = bump ? '#333' : 'rgba(20,10,5,.5)'; g.fillRect(x, y, bw, 2); if (!bump) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(x, y, bw, rnd() * h * .4); } }
    g.fillStyle = bump ? '#1a1a1a' : 'rgba(18,10,6,.75)'; g.fillRect(x, 0, gap, h);
    if (!bump) { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + gap, 0, 2, h); }
  }
  g.restore();
}
function corrDraw(g, w, h, color, n, trap, bump) {
  const pw = w / n; const prof = (u) => trap ? (u < .30 ? 1 : u < .42 ? 1 - (u - .30) / .12 : u < .88 ? 0 : (u - .88) / .12) : .5 + .5 * Math.cos(u * 2 * PI);
  const slope = (u) => prof(u + .02) - prof(u - .02);
  for (let x = 0; x < w; x++) { const u = (x % pw) / pw, p = prof(u), s = slope(u);
    g.fillStyle = bump ? `rgb(${p * 255 | 0},${p * 255 | 0},${p * 255 | 0})` : shade(color, (p - .5) * .07 + clamp(s * (trap ? .5 : 1.1), -.14, .14)); g.fillRect(x, 0, 1, h); }
  if (!bump) { speck(g, w, h, 900, .05, 3); g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, 0, w, 2); }
}
const WOODS = { oak: '#c49a6c', walnut: '#7b5437', light: '#dcc29c', dark: '#4b3527', teak: '#a8733f', ply: '#b8946a' };
const SLOPE_TILE = '#a5492f';

/** Surface material factories. Every one returns a cached MeshStandardMaterial that tiles in real metres on arch geometry.
 *  Pass { w, h } (metres of the surface) as the last argument to get a copy fitted to a normal 0..1-UV surface instead. */
export const M = {
  plaster: (color = '#efe9df', o) => fit(surf('pl' + color, { tile: [2.5, 2.5], color, roughness: .93, bumpScale: .5,
    draw: (g, w, h) => { fill(g, w, h, color); blot(g, w, h, 30, .014); speck(g, w, h, 2500, .04, 2); },
    bump: (g, w, h) => { fill(g, w, h, '#808080'); speck(g, w, h, 9000, .3, 2); } }), o),
  brick: (color = '#a65a3e', o) => fit(surf('br' + color, { tile: [1.8, 1.2], px: [1024, 512], color, roughness: .92, bumpScale: 2,
    draw: (g, w, h) => brickDraw(g, w, h, color, false), bump: (g, w, h) => brickDraw(g, w, h, color, true) }), o),
  /** cladding boards. o.dir 'v' (default) | 'h', o.board width in m (.14) */
  timber: (color = '#8a5f3c', o = {}) => { const hz = o.dir === 'h', b = o.board || .14, t = hz ? [2.4, 8 * b] : [8 * b, 2.4];
    return fit(surf('tb' + color + hz + b, { tile: t, px: [1024, 1024], color, roughness: .78, bumpScale: 1.5,
      draw: (g, w, h) => boardsDraw(g, w, h, 8, color, { gap: 5 }, hz), bump: (g, w, h) => boardsDraw(g, w, h, 8, color, { gap: 7, bump: true }, hz) }), o); },
  concrete: (color = '#b7b4ae', o) => fit(surf('co' + color, { tile: [3, 3], px: [1024, 1024], color, roughness: .9, bumpScale: .6,
    draw: (g, w, h) => { fill(g, w, h, color); blot(g, w, h, 50, .05, .2); speck(g, w, h, 6000, .06, 3); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2, 0, 3, h);
      g.fillStyle = 'rgba(0,0,0,.3)'; for (const x of [.08, .42, .58, .92]) for (const y of [.12, .38, .62, .88]) { g.beginPath(); g.arc(x * w, y * h, 5, 0, 7); g.fill(); } },
    bump: (g, w, h) => { fill(g, w, h, '#909090'); speck(g, w, h, 8000, .25, 3); g.fillStyle = '#303030'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w / 2, 0, 3, h); } }), o),
  /** trapezoidal steel sheet (container walls). o.pitch (m, default .28) */
  corrugated: (color = '#2f6f8f', o = {}) => { const p = o.pitch || .28;
    return fit(surf('cg' + color + p, { tile: [2 * p, 2.4], px: [256, 256], color, roughness: .5, metalness: .35, bumpScale: 6,
      draw: (g, w, h) => corrDraw(g, w, h, color, 2, true, false), bump: (g, w, h) => corrDraw(g, w, h, color, 2, true, true) }), o); },
  paintedPanel: (color = '#e8e4dc', o) => fit(surf('pp' + color, { tile: [1.2, 2.4], px: [256, 512], color, roughness: .5, bumpScale: 1,
    draw: (g, w, h) => { fill(g, w, h, color); speck(g, w, h, 500, .025, 3); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, 2, h); g.fillRect(0, 0, w, 2); },
    bump: (g, w, h) => { fill(g, w, h, '#a0a0a0'); g.fillStyle = '#202020'; g.fillRect(0, 0, 3, h); g.fillRect(0, 0, w, 3); } }), o),
  /** variant: 'oak' | 'walnut' | 'light' | 'dark' | 'teak' | 'ply' or any hex colour. o.along 'z' (default) | 'x' = board direction on a floor */
  floorWood: (variant = 'oak', o = {}) => { const color = WOODS[variant] || variant, hz = o.along === 'x', t = hz ? [3.6, 1.92] : [1.92, 3.6];
    return fit(surf('fw' + color + hz, { tile: t, px: [1024, 1024], color, roughness: .42, bumpScale: .5,
      draw: (g, w, h) => boardsDraw(g, w, h, 16, color, { gap: 2, joints: 2, vary: .06, grain: 9 }, hz), bump: (g, w, h) => boardsDraw(g, w, h, 16, color, { gap: 2, bump: true, joints: 2, grain: 3 }, hz) }), o); },
  floorTile: (color = '#e4dfd5', size = .6, o) => fit(surf('ft' + color + size, { tile: [2 * size, 2 * size], color, roughness: .3, bumpScale: .6,
    draw: (g, w, h) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = shade(color, (rnd() - .5) * .03); g.fillRect(i * w / 2, j * h / 2, w / 2, h / 2); } blot(g, w, h, 14, .025, .2); speck(g, w, h, 900, .03, 2); g.fillStyle = shade(color, -.2); for (const k of [0, .5]) { g.fillRect(k * w - 1.5, 0, 3, h); g.fillRect(0, k * h - 1.5, w, 3); } g.fillRect(w - 1.5, 0, 2, h); g.fillRect(0, h - 1.5, w, 2); },
    bump: (g, w, h) => { fill(g, w, h, '#b0b0b0'); g.fillStyle = '#404040'; for (const k of [0, .5]) { g.fillRect(k * w - 2, 0, 4, h); g.fillRect(0, k * h - 2, w, 4); } g.fillRect(w - 2, 0, 2, h); g.fillRect(0, h - 2, w, 2); } }), o),
  terrazzo: (color = '#e2ddd3', o) => fit(surf('tz' + color, { tile: [1.6, 1.6], px: [1024, 1024], color, roughness: .28,
    draw: (g, w, h) => { fill(g, w, h, color); const cs = ['#8c8880', '#c9b08a', '#a8644a', '#f6f3ee', '#5a5754', '#b9c2bd', '#d7b9a8'];
      for (let i = 0; i < 2600; i++) { const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 7, a = rnd() * 7; g.fillStyle = cs[(rnd() * cs.length) | 0]; g.beginPath(); for (let k = 0; k < 5; k++) { const rr = r * (.5 + rnd() * .6), an = a + k * 1.257; g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.fill(); } } }), o),
  polishedConcrete: (color = '#a9a7a2', o) => fit(surf('pc' + color, { tile: [4, 4], px: [1024, 1024], color, roughness: .3,
    draw: (g, w, h) => { fill(g, w, h, color); blot(g, w, h, 90, .05, .16); speck(g, w, h, 7000, .05, 3); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); } }), o),
  marble: (color = '#f0ede8', o) => fit(surf('mb' + color, { tile: [1.6, 1.6], px: [1024, 1024], color, roughness: .12,
    draw: (g, w, h) => { fill(g, w, h, color); blot(g, w, h, 30, .03, .2);
      for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(110,112,120,${.05 + rnd() * .22})`; g.lineWidth = .6 + rnd() * 2.6; let x = rnd() * w, y = rnd() * h; const a = rnd() * 7; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += Math.cos(a + (rnd() - .5) * 1.6) * 60; y += Math.sin(a + (rnd() - .5) * 1.6) * 60; g.lineTo(x, y); } g.stroke(); }
      g.fillStyle = 'rgba(90,90,95,.5)'; for (const k of [0, .5]) { g.fillRect(k * w, 0, 2, h); g.fillRect(0, k * h, w, 2); } } }), o),
  carpet: (color = '#7c6a72', o) => fit(surf('cp' + color, { tile: [1, 1], color, roughness: 1, bumpScale: 1.2,
    draw: (g, w, h) => { fill(g, w, h, color); speck(g, w, h, 16000, .13, 2); }, bump: (g, w, h) => { fill(g, w, h, '#808080'); speck(g, w, h, 16000, .5, 2); } }), o),
  deckBoards: (color = '#96694a', o = {}) => { const hz = o.along === 'x', t = hz ? [2.6, 1.16] : [1.16, 2.6];
    return fit(surf('dk' + color + hz, { tile: t, px: [1024, 1024], color, roughness: .8, bumpScale: 2,
      draw: (g, w, h) => boardsDraw(g, w, h, 8, color, { gap: 6, joints: 1, vary: .06 }, hz), bump: (g, w, h) => boardsDraw(g, w, h, 8, color, { gap: 8, bump: true, joints: 1 }, hz) }), o); },
  roofTile: (color = SLOPE_TILE, o) => fit(surf('rt' + color, { tile: [1.2, 1.36], color, roughness: .85, bumpScale: 4,
    draw: (g, w, h) => roofTileDraw(g, w, h, color, false), bump: (g, w, h) => roofTileDraw(g, w, h, color, true) }), o),
  /** corrugated zinc / metal roofing sheet (ribs run up the slope) */
  zinc: (color = '#b3b8bc', o) => fit(surf('zn' + color, { tile: [.608, 1.8], px: [256, 256], color, roughness: .45, metalness: .5, bumpScale: 3,
    draw: (g, w, h) => corrDraw(g, w, h, color, 8, false, false), bump: (g, w, h) => corrDraw(g, w, h, color, 8, false, true) }), o),
  attap: (color = '#8a7452', o) => fit(surf('at' + color, { tile: [1.6, 1.2], color, roughness: 1, bumpScale: 4,
    draw: (g, w, h) => attapDraw(g, w, h, color, false), bump: (g, w, h) => attapDraw(g, w, h, color, true) }), o),
  ceilingTile: (color = '#f1efea', o) => fit(surf('ct' + color, { tile: [.6, .6], px: [128, 128], color, roughness: .95,
    draw: (g, w, h) => { fill(g, w, h, color); speck(g, w, h, 700, .08, 1); g.fillStyle = shade(color, -.13); g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(3, 3, w, 2); g.fillRect(3, 3, 2, h); } }), o),
  fabric: (color = '#881D4E', stripe = null, o) => fit(surf('fb' + color + stripe, { tile: [.36, 1], px: [128, 128], color, roughness: .95,
    draw: (g, w, h) => { fill(g, w, h, color); if (stripe) { g.fillStyle = stripe; g.fillRect(w / 2, 0, w / 2, h); } speck(g, w, h, 900, .05, 1); } }), o),
  glass: ({ tint = '#cfe6ea', opacity = .2 } = {}) => cache('gl' + tint + opacity, () => new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity, roughness: .04, metalness: 0, depthWrite: false, envMapIntensity: 1.8 })),
  frameMetal: (color = '#2b2b2e') => paint(color, .45, .55),
  steel: () => paint('#b4b8bc', .32, .9),
  paint,
};
function roofTileDraw(g, w, h, color, bump) {
  const cw = w / 4, ch = h / 4;
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const x = i * cw, y = r * ch, c = bump ? '#909090' : shade(color, (rnd() - .5) * .1);
    const gr = g.createLinearGradient(x, 0, x + cw, 0); gr.addColorStop(0, shade(c, -.16)); gr.addColorStop(.12, shade(c, -.04)); gr.addColorStop(.55, shade(c, bump ? .28 : .07)); gr.addColorStop(.9, shade(c, -.06)); gr.addColorStop(1, shade(c, -.2)); g.fillStyle = gr; g.fillRect(x, y, cw, ch);
    const gv = g.createLinearGradient(0, y, 0, y + ch); gv.addColorStop(0, 'rgba(0,0,0,.45)'); gv.addColorStop(.14, 'rgba(0,0,0,0)'); gv.addColorStop(.86, 'rgba(255,255,255,0)'); gv.addColorStop(1, `rgba(255,255,255,${bump ? .5 : .1})`); g.fillStyle = gv; g.fillRect(x, y, cw, ch); }
  if (!bump) speck(g, w, h, 2500, .07, 2);
}
function attapDraw(g, w, h, color, bump) {
  fill(g, w, h, bump ? '#606060' : shade(color, -.1)); const ch = h / 4, cs = [color, shade(color, -.1), shade(color, .1), shade(color, -.18), shade(color, .05)];
  for (let r = 0; r < 4; r++) { for (let i = 0; i < 900; i++) { const x = rnd() * w, y0 = r * ch + rnd() * ch * .25, len = ch * (.6 + rnd() * .55); g.strokeStyle = bump ? shade('#909090', (rnd() - .5) * .5) : cs[(rnd() * 5) | 0]; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (rnd() - .5) * 6, y0 + len); g.stroke(); }
    const gv = g.createLinearGradient(0, r * ch, 0, r * ch + ch * .3); gv.addColorStop(0, 'rgba(0,0,0,.5)'); gv.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gv; g.fillRect(0, r * ch, w, ch * .3); }
}
const sideCopy = (m) => cache('ds' + m.uuid, () => { const c = m.clone(); c.side = THREE.DoubleSide; c.userData = m.userData; return c; });
function cutTex(key, px, draw) { return cache('cut' + key, () => { const t = canvasTex(px[0], px[1], (g, w, h) => { g.clearRect(0, 0, w, h); draw(g, w, h); }); t.wrapS = THREE.RepeatWrapping; return t; }); }
const cutMat = (key, px, draw, color = '#ffffff') => cache('cutm' + key, () => new THREE.MeshStandardMaterial({ map: cutTex(key, px, draw), alphaTest: .5, side: THREE.DoubleSide, roughness: .75, color }));
/** vertical plane len × h (in the x-y plane, centred) showing an alpha cut-out pattern that repeats every `rep` metres */
function cutPlane(m, len, h, rep, x, y, z, parent) { const geo = new THREE.PlaneGeometry(len, h), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / rep); return mesh(geo, m, x, y, z, parent); }

// ============================================================ geometry helpers ============================================================
function mgeo(w, h, d, u0 = 0, v0 = 0) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, (f === 5 ? 1 - uv.getX(i) : uv.getX(i)) * S[f][0] + u0, uv.getY(i) * S[f][1] + (f === 2 || f === 3 ? 0 : v0)); }
  return g;
}
/** Box whose UVs are in metres, so arch materials tile at true scale on every face. `m` may be one material or an array [+x, −x, top, bottom, +z, −z]. */
export function mbox(w, h, d, m, x = 0, y = 0, z = 0, parent = scene, u0 = 0, v0 = 0) { return mesh(mgeo(w, h, d, u0, v0), m, x, y, z, parent); }
const six = (side, top, bottom = side) => [side, side, top, bottom, side, side];

const UNIT = () => cache('unitbox', () => new THREE.BoxGeometry(1, 1, 1));
const UCYL = () => cache('unitcyl', () => new THREE.CylinderGeometry(.5, .5, 1, 12));
/** collects many boxes (or unit cylinders) of one material into ONE InstancedMesh */
class Batch {
  constructor(parent, material, shadow = true, geo = null) { this.p = parent; this.m = material; this.a = []; this.shadow = shadow; this.geo = geo; }
  add(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { this.a.push([w, h, d, x, y, z, rx, ry, rz]); return this; }
  done() {
    if (!this.a.length) return null; const im = new THREE.InstancedMesh(this.geo || UNIT(), this.m, this.a.length), o = new THREE.Object3D();
    this.a.forEach((v, i) => { o.position.set(v[3], v[4], v[5]); o.rotation.set(v[6], v[7], v[8]); o.scale.set(v[0], v[1], v[2]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = this.shadow; im.receiveShadow = true; im.computeBoundingSphere(); this.p.add(im); return im;
  }
}
function prism(pts, depth, material, parent) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); return mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), material, 0, 0, 0, parent); }
function rod(a, b, r, m, parent, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), c = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg), m, 0, 0, 0, parent);
  c.position.copy(A).add(B).multiplyScalar(.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return c;
}
function polyGeo(polys) { // polys: [[ [x,y,z,u,v], ... ]] convex, fan-triangulated
  const P = [], U = []; for (const p of polys) for (let i = 1; i < p.length - 1; i++) for (const v of [p[0], p[i], p[i + 1]]) { P.push(v[0], v[1], v[2]); U.push(v[3], v[4]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
const noShadow = (m) => { m.castShadow = false; return m; };

// ============================================================ opening fills (local: x across, y up from the sill, +z = outside) ============================================================
function leafParts(pv, { w, h, sx, type, color, th = .045 }) {
  const st = M.steel(), hx = sx * (w - .075);
  if (type === 'glass') {
    const B = new Batch(pv, M.frameMetal(color)), s = .055;
    B.add(s, h, th, sx * s / 2, h / 2, 0).add(s, h, th, sx * (w - s / 2), h / 2, 0).add(w - 2 * s, s, th, sx * w / 2, h - s / 2, 0).add(w - 2 * s, .11, th, sx * w / 2, .055, 0).done();
    noShadow(mesh(UNIT(), M.glass(), sx * w / 2, h / 2 + .03, 0, pv)).scale.set(w - 2 * s, h - s - .11, .012);
    const H = new Batch(pv, st), hl = Math.min(.9, h * .4), px = sx * (w - .12);
    for (const z of [-.06, .06]) { H.add(.028, hl, .028, px, 1.1, z); H.add(.018, .018, .05, px, 1.1 - hl * .36, z * .6); H.add(.018, .018, .05, px, 1.1 + hl * .36, z * .6); }
    H.done(); return;
  }
  const lm = type === 'timber' ? paint(color, .65) : paint(color, .5);
  mesh(UNIT(), lm, sx * w / 2, h / 2, 0, pv).scale.set(w, h, th);
  const H = new Batch(pv, st);
  if (type === 'timber') { const P = new Batch(pv, paint(shade(color, -.035), .6)), pw = (w - .36) / 2, tops = h - .26 - 1.05;
    for (const z of [-th / 2 - .003, th / 2 + .003]) for (const k of [-1, 1]) { const cx = sx * w / 2 + k * (pw / 2 + .05); P.add(pw, .62, .008, cx, .14 + .31, z); P.add(pw, tops, .008, cx, 1.05 + tops / 2 + .12, z); P.add(pw, .1, .008, cx, .93, z); }
    P.done(); }
  else for (const z of [-th / 2 - .002, th / 2 + .002]) H.add(w - .01, .22, .003, sx * w / 2, .12, z);
  for (const z of [-th / 2 - .006, th / 2 + .006]) { H.add(.045, .17, .01, hx, 1.02, z); H.add(.12, .02, .02, hx - sx * .045, 1.05, z * 2.6); H.add(.02, .02, .05, hx, 1.05, z * 1.8); }
  H.done();
}
function doorParts(g, o) {
  const { w = .9, h = 2.1, t = .2, leaf = 'timber', open = 0, swing = 'in', hinge = 'left' } = o, double = o.double ?? w > 1.35;
  const color = o.color || (leaf === 'timber' ? '#7a5234' : leaf === 'panel' ? '#f1eee8' : '#2b2b2e');
  const fm = leaf === 'glass' ? M.frameMetal(o.frame || color) : paint(o.frame || (leaf === 'timber' ? shade(color, -.07) : '#f4f2ee'), .6);
  const fw = leaf === 'glass' ? .05 : .07, fd = t + .03;
  new Batch(g, fm).add(fw, h, fd, -w / 2 + fw / 2, h / 2, 0).add(fw, h, fd, w / 2 - fw / 2, h / 2, 0).add(w - 2 * fw, fw, fd, 0, h - fw / 2, 0).done();
  const n = double ? 2 : 1, cw = w - 2 * fw, lw = cw / n - .004, lh = h - fw - .01, dir = swing === 'in' ? 1 : -1, leaves = [];
  for (let i = 0; i < n; i++) { const left = double ? i === 0 : hinge === 'left', sx = left ? 1 : -1;
    const pv = group(left ? -cw / 2 : cw / 2, .006, 0, sx * dir * open * PI / 2, g); leafParts(pv, { w: lw, h: lh, sx, type: leaf, color }); leaves.push(pv); }
  g.userData.leaves = leaves;
}
function glassParts(g, o) {
  const { w = 3, h = 2.6, t = .2 } = o, fm = M.frameMetal(o.frame || '#2b2b2e'), fw = .05, fd = Math.min(.1, t + .02);
  const B = new Batch(g, fm); B.add(fw, h, fd, -w / 2 + fw / 2, h / 2, 0).add(fw, h, fd, w / 2 - fw / 2, h / 2, 0).add(w - 2 * fw, fw, fd, 0, h - fw / 2, 0).add(w - 2 * fw, fw, fd, 0, fw / 2, 0);
  const n = o.bays ?? Math.max(1, Math.round(w / 1.4)); for (let i = 1; i < n; i++) B.add(fw * .8, h - 2 * fw, fd, -w / 2 + i * w / n, h / 2, 0);
  if (o.transom && h > 2.8) B.add(w - 2 * fw, fw * .8, fd, 0, 2.4, 0);
  B.done(); noShadow(mesh(UNIT(), M.glass(o.glass), 0, h / 2, 0, g)).scale.set(w - 2 * fw, h - 2 * fw, .012);
}
function shutterLeaf(pv, lw, lh, sx, m) {
  const B = new Batch(pv, m), s = .05, th = .035, z = th / 2;
  B.add(s, lh, th, sx * s / 2, lh / 2, z).add(s, lh, th, sx * (lw - s / 2), lh / 2, z);
  for (const y of [.035, lh / 2, lh - .035]) B.add(lw - 2 * s, .07, th, sx * lw / 2, y, z);
  for (const [a, b] of [[.07, lh / 2 - .035], [lh / 2 + .035, lh - .07]]) { const n = Math.floor((b - a) / .055); for (let i = 0; i < n; i++) B.add(lw - 2 * s, .01, .045, sx * lw / 2, a + (i + .5) * (b - a) / n, z, .65, 0, 0); }
  B.done();
}
const carvedMat = (color) => cutMat('kekisi' + color, [128, 512], (g, w, h) => { g.fillStyle = color; g.beginPath(); const c = w / 2;
  g.moveTo(c - 34, h); g.lineTo(c - 34, h * .88); g.bezierCurveTo(c - 12, h * .8, c - 52, h * .62, c - 30, h * .5); g.bezierCurveTo(c - 52, h * .38, c - 12, h * .2, c - 34, h * .12); g.lineTo(c - 34, 0); g.lineTo(c + 34, 0); g.lineTo(c + 34, h * .12);
  g.bezierCurveTo(c + 12, h * .2, c + 52, h * .38, c + 30, h * .5); g.bezierCurveTo(c + 52, h * .62, c + 12, h * .8, c + 34, h * .88); g.lineTo(c + 34, h); g.closePath(); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(c, h * .40); g.lineTo(c + 13, h * .5); g.lineTo(c, h * .60); g.lineTo(c - 13, h * .5); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.strokeRect(c - 33, 0, 66, h); });
function windowParts(g, o) {
  const { w = 1.2, h = 1.2, t = .2, style = 'fixed', sill = .9 } = o, wood = style === 'shutters', open = o.open ?? (wood ? .85 : 0);
  const fc = o.frame || (wood ? '#6b4630' : '#f3f1ec'), fm = wood ? paint(fc, .7) : paint(fc, .5, .1), gm = M.glass(o.glass);
  const fw = .05, fd = t + .02, B = new Batch(g, fm), iw = w - 2 * fw, ih = h - 2 * fw;
  B.add(fw, h, fd, -w / 2 + fw / 2, h / 2, 0).add(fw, h, fd, w / 2 - fw / 2, h / 2, 0).add(iw, fw, fd, 0, h - fw / 2, 0).add(iw, fw, fd, 0, fw / 2, 0);
  if (sill > .05) { B.add(w + .14, .04, .1, 0, -.02, t / 2 + .04); B.add(w + .08, .03, .06, 0, -.015, -t / 2 - .02); }
  if (style === 'fixed') {
    const cols = o.cols ?? Math.max(1, Math.round(iw / .75)), rows = o.rows ?? (ih > 1.5 ? 2 : 1);
    for (let i = 1; i < cols; i++) B.add(.035, ih, .05, -iw / 2 + i * iw / cols, h / 2, 0);
    for (let j = 1; j < rows; j++) B.add(iw, .035, .05, 0, fw + j * ih / rows, 0);
    noShadow(mesh(UNIT(), gm, 0, h / 2, 0, g)).scale.set(iw, ih, .01);
  } else if (style === 'casement') {
    const n = o.cols ?? Math.max(2, Math.round(iw / .6)), sw = iw / n, s = .042;
    for (let i = 1; i < n; i += 2) if (i + 1 < n || n % 2) B.add(.03, ih, .05, -iw / 2 + (i + 1) * sw, h / 2, 0);
    for (let i = 0; i < n; i++) { const left = i % 2 === 0, sx = left ? 1 : -1, pv = group(-iw / 2 + (left ? i : i + 1) * sw, fw, .01, -sx * open * 1.1, g), S = new Batch(pv, fm), lw = sw - .006;
      S.add(s, ih, .04, sx * s / 2, ih / 2, 0).add(s, ih, .04, sx * (lw - s / 2), ih / 2, 0).add(lw - 2 * s, s, .04, sx * lw / 2, s / 2, 0).add(lw - 2 * s, s, .04, sx * lw / 2, ih - s / 2, 0).done();
      noShadow(mesh(UNIT(), gm, sx * lw / 2, ih / 2, 0, pv)).scale.set(lw - 2 * s, ih - 2 * s, .008); }
  } else if (style === 'louvre') {
    const cols = o.cols ?? Math.max(1, Math.round(iw / .7)), cw = iw / cols, n = Math.max(2, Math.floor(ih / .1)), G = new Batch(g, M.glass({ tint: '#b9d6d2', opacity: .36 }), false), tilt = .6 + open * .7;
    for (let i = 0; i <= cols; i++) B.add(.03, ih, .09, -iw / 2 + i * cw, h / 2, 0);
    for (let c = 0; c < cols; c++) for (let j = 0; j < n; j++) { const y = fw + (j + .5) * ih / n; G.add(cw - .035, .006, .115, -iw / 2 + (c + .5) * cw, y, 0, tilt, 0, 0); for (const e of [.028, cw - .028]) B.add(.022, .014, .12, -iw / 2 + c * cw + e, y, 0, tilt, 0, 0); }
    G.done();
  } else { // shutters
    const sm = paint(o.color || shade(fc, .06), .7), lw = iw / 2 - .004;
    for (const sx of [1, -1]) { const pv = group(-sx * iw / 2, fw, t / 2 + .012, -sx * open * 1.75, g); shutterLeaf(pv, lw, ih, sx, sm); }
    if (o.glazed) noShadow(mesh(UNIT(), gm, 0, h / 2, 0, g)).scale.set(iw, ih, .01);
    const bal = o.balustrade ?? (sill < .3 ? .8 : 0);
    if (bal) { cutPlane(carvedMat(fc), iw, bal - .1, .15, 0, fw + (bal - .1) / 2, 0, g); B.add(iw, .06, .08, 0, fw + bal - .07, 0); }
  }
  B.done();
}
function shopfrontParts(g, o) {
  const { w = 6, h = 3.4, door = 'double', doorOpen = 0, transom = true, base = .12, swing = 'in' } = o;
  const fm = M.frameMetal(o.frame || '#2b2b2e'), gm = M.glass(o.glass), fw = .06, fd = .1, B = new Batch(g, fm), G = new Batch(g, gm, false), leaves = [];
  const dw = door === 'none' ? 0 : (o.doorW ?? (door === 'single' ? 1.0 : 1.9)), dx = door === 'none' ? 0 : clamp(o.doorAt ?? 0, -(w / 2 - dw / 2 - fw), w / 2 - dw / 2 - fw);
  const hasT = transom && h > 2.95, top = hasT ? Math.min(o.doorH ?? 2.4, h - .5) : h - fw;       // top of the lower glazing zone
  B.add(fw, h, fd, -w / 2 + fw / 2, h / 2, 0).add(fw, h, fd, w / 2 - fw / 2, h / 2, 0).add(w - 2 * fw, fw, fd, 0, h - fw / 2, 0);
  if (hasT) { B.add(w - 2 * fw, fw, fd, 0, top + fw / 2, 0); G.add(w - 2 * fw, h - top - 2 * fw, .012, 0, (top + h) / 2, 0); }
  const zones = door === 'none' ? [[-w / 2 + fw, w / 2 - fw]] : [[-w / 2 + fw, dx - dw / 2], [dx + dw / 2, w / 2 - fw]], kerb = new Batch(g, paint(o.baseColor || '#55504d', .7));
  for (const [a, b] of zones) { const zw = b - a; if (zw < .08) continue; const n = o.bays ?? Math.max(1, Math.round(zw / 1.5));
    kerb.add(zw, base, fd + .05, (a + b) / 2, base / 2, 0); B.add(zw, fw, fd, (a + b) / 2, base + fw / 2, 0);
    for (let i = 1; i < n; i++) { B.add(fw * .75, top - base - fw, fd, a + i * zw / n, (top + base + fw) / 2, 0); if (hasT) B.add(fw * .75, h - top - 2 * fw, fd, a + i * zw / n, (top + h) / 2, 0); }
    G.add(zw, top - base - fw, .012, (a + b) / 2, (top + base + fw) / 2, 0); }
  if (door !== 'none') {
    for (const s of [-1, 1]) { B.add(fw, top, fd, dx + s * (dw / 2 - fw / 2), top / 2, 0); if (hasT) B.add(fw * .75, h - top - 2 * fw, fd, dx + s * (dw / 2 - fw / 2), (top + h) / 2, 0); }
    const cw = dw - 2 * fw, lh = top - .012, col = o.frame || '#2b2b2e';
    if (door === 'sliding') { const lw = cw / 2 + .02; B.add(dw + cw, .14, .12, dx, top - .07, -.11);
      for (const s of [-1, 1]) { const pv = group(dx + s * doorOpen * (lw - .06), .006, -.07, 0, g), lg = group(s === -1 ? -lw : 0, 0, 0, 0, pv); leafParts(lg, { w: lw, h: lh - .14, sx: 1, type: 'glass', color: col }); lg.children[2].visible = false; leaves.push(pv); } }
    else { const n = door === 'single' ? 1 : 2, lw = cw / n - .004, dir = swing === 'in' ? 1 : -1;
      for (let i = 0; i < n; i++) { const sx = i === 0 ? 1 : -1, pv = group(dx - sx * cw / 2, .006, 0, sx * dir * doorOpen * PI / 2, g); leafParts(pv, { w: lw, h: lh, sx, type: 'glass', color: col }); leaves.push(pv); } }
  }
  B.done(); G.done(); kerb.done();
  const A = { door: [dx, 0, 0], doorW: dw };
  if (o.sign) { const sg = o.sign === true ? {} : o.sign, sh = sg.h ?? .9, sd = sg.depth ?? .16; mbox(w, sh, sd, sg.material || paint(sg.color || '#2f2a2d', .6), 0, h + sh / 2, sd / 2 - fd / 2, g); A.sign = [0, h + sh / 2, sd - fd / 2 + .005]; g.userData.signSize = { w, h: sh }; }
  g.userData.leaves = leaves; g.userData.anchors = { ...(g.userData.anchors || {}), ...A };
}
function shutterParts(g, o) {
  const { w = 3, h = 3, open = 0, color = '#b9bcc0' } = o, fm = paint(shade(color, -.12), .5, .6), B = new Batch(g, fm);
  const sm = cache('rs' + color, () => { const m = M.zinc(color).clone(); for (const k of ['map', 'bumpMap']) { m[k] = m[k].clone(); m[k].rotation = PI / 2; m[k].repeat.set(1 / .6, 1 / .6); m[k].needsUpdate = true; } return m; });
  B.add(.07, h, .06, -w / 2 + .035, h / 2, 0).add(.07, h, .06, w / 2 - .035, h / 2, 0).add(w + .1, .34, .3, 0, h + .17, -.02);
  const y0 = clamp(open, 0, 1) * (h - .15);
  if (h - y0 > .02) mbox(w - .1, h - y0, .022, sm, 0, (h + y0) / 2, 0, g, 0, y0);
  B.add(w - .12, .07, .05, 0, y0 + .035, 0); B.done();
}
function fillOpening(og, op) {
  const ty = op.type || 'open';
  if (ty === 'door') doorParts(og, op); else if (ty === 'window') windowParts(og, op); else if (ty === 'glass') glassParts(og, op);
  else if (ty === 'shopfront') shopfrontParts(og, op); else if (ty === 'shutter') shutterParts(og, op);
  else if (op.trim) { const fw = .05, fd = (op.t || .2) + .03; new Batch(og, typeof op.trim === 'string' ? paint(op.trim, .5, .3) : M.frameMetal()).add(fw, op.h, fd, -op.w / 2 + fw / 2, op.h / 2, 0).add(fw, op.h, fd, op.w / 2 - fw / 2, op.h / 2, 0).add(op.w - 2 * fw, fw, fd, 0, op.h - fw / 2, 0).done(); }
}
const OPEN_DEF = { door: { w: .9, h: 2.1, sill: 0 }, window: { w: 1.2, h: 1.2, sill: .9 }, glass: { w: 3, h: 2.6, sill: 0 }, shopfront: { w: 6, h: 3.2, sill: 0 }, shutter: { w: 3, h: 3, sill: 0 }, open: { w: 1.2, h: 2.2, sill: 0 } };

// frame F: origin at the wall start on the floor, +x along the wall, +z = outer side
function buildWall(F, { len, h, t, below = 0, outer, inner, openings = [], skirting = false, cornice = false, trimColor = '#f3f0ea', threshold = '#8d8882' }) {
  const list = [], T = new Batch(F, paint(trimColor, .55)), TH = new Batch(F, paint(threshold, .8)), HID = cache('hidden', () => new THREE.MeshBasicMaterial({ visible: false }));
  // end caps of the segments are drawn only at the two wall ends; jambs of openings get their own reveal quads. (Internal caps would z-fight as hairlines.)
  // `part` segments (above / below an opening) run 1.5 mm under the neighbouring full-height segments so no pixel cracks can open at the seams.
  const seg = (x0, x1, y0, y1, part) => { if (x1 - x0 > 1e-3 && y1 - y0 > 1e-3) { const e0 = x0 < .005, e1 = x1 > len - .005, a = part && !e0 ? x0 - .0015 : x0, b = part && !e1 ? x1 + .0015 : x1;
    mesh(mgeo(b - a, y1 - y0, t, a, y0), [e1 ? outer : HID, e0 ? outer : HID, outer, outer, outer, inner], (a + b) / 2, (y0 + y1) / 2, 0, F); } };
  const reveal = (x, y0, y1, dir) => { if (y1 - y0 < 1e-3 || x < .005 || x > len - .005) return; const geo = new THREE.PlaneGeometry(t, y1 - y0), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * t, uv.getY(i) * (y1 - y0) + y0); mesh(geo, outer, x, (y0 + y1) / 2, 0, F).rotation.y = dir * PI / 2; };
  const trim = (x0, x1) => { if (x1 - x0 < .02) return; if (skirting) T.add(x1 - x0, .1, .014, (x0 + x1) / 2, .05, -t / 2 - .007); if (cornice) T.add(x1 - x0, .09, .03, (x0 + x1) / 2, h - .045, -t / 2 - .015); };
  const ops = openings.map(op => { const ty = op.type || 'open', df = OPEN_DEF[ty] || OPEN_DEF.open, w = Math.min(op.w ?? df.w, len), sill = op.sill ?? df.sill; return { ...op, type: ty, w, sill, h: Math.min(op.h ?? df.h, h - sill), at: op.at ?? len / 2 + (op.c || 0) }; }).sort((a, b) => a.at - b.at);
  let cur = 0;
  for (const op of ops) {
    const x0 = clamp(op.at - op.w / 2, cur, len), x1 = clamp(op.at + op.w / 2, x0, len); if (x1 - x0 < .05) continue;
    seg(cur, x0, -below, h); trim(cur, x0);
    reveal(x0, op.sill, op.sill + op.h, 1); reveal(x1, op.sill, op.sill + op.h, -1);
    if (op.sill > 0) { seg(x0, x1, -below, op.sill, true); if (op.sill > .14 && skirting) T.add(x1 - x0, .1, .014, (x0 + x1) / 2, .05, -t / 2 - .007); }
    else if (below > 0) TH.add(x1 - x0, below + .004, t, (x0 + x1) / 2, -below / 2 + .002, 0);
    seg(x0, x1, op.sill + op.h, h, true); if (cornice && op.sill + op.h < h - .1) T.add(x1 - x0, .09, .03, (x0 + x1) / 2, h - .045, -t / 2 - .015);
    const og = group((x0 + x1) / 2, op.sill, 0, 0, F); fillOpening(og, { ...op, w: x1 - x0, t }); og.userData.at = op.at; og.userData.type = op.type; list.push(og); cur = x1;
  }
  seg(cur, len, -below, h); trim(cur, len); T.done(); TH.done(); return list;
}

// ============================================================ walls / room / floor / ceiling ============================================================
/** Straight wall from `from` [x,z] to `to` [x,z], built from solid segments around its openings. OUTER face = right-hand side when walking from → to
 *  (for from = left, to = right as seen from outside, the outside is toward the viewer). `flip: true` swaps the sides. */
export function wall(o = {}) {
  const g = root(o); let { from = [-3, 0], to = [3, 0] } = o; const { h = 3.6, t = .2, base = 0, below = .15, skirting = true, cornice = false } = o;
  if (o.flip) [from, to] = [to, from];
  const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz), F = group(from[0], base, from[1], Math.atan2(-dz, dx), g);
  const outer = o.outer || M.plaster('#e9e3d8'), inner = o.inner || o.outer || M.plaster('#f5f2ec');
  const ops = (o.openings || []).map(op => (o.flip && op.at != null ? { ...op, at: len - op.at } : o.flip && op.c ? { ...op, c: -op.c } : op));
  const list = buildWall(F, { len, h, t, below, outer, inner, openings: ops, skirting, cornice, trimColor: o.trimColor, threshold: o.threshold });
  g.userData = { size: { w: len, h, d: t }, frame: F, len, openings: list, anchors: { mid: [(from[0] + to[0]) / 2, base, (from[1] + to[1]) / 2] } }; return g;
}
/** Slab with its TOP surface at y = 0 (origin = centre of the top surface). */
export function floor(o = {}) {
  const g = root(o), { w = 6, d = 5, t = .15 } = o, m = o.material || M.floorTile();
  mbox(w, t, d, six(o.edge || M.concrete(), m), 0, -t / 2, 0, g); g.userData = { size: { w, h: t, d }, anchors: {} }; return g;
}
/** Ceiling whose UNDERSIDE is at height y (default 3.4) above the placement origin. type 'plain' | 'grid' | 'exposed' | 'timber'. */
export function ceiling(o = {}) {
  const { w = 6, d = 5, type = 'plain' } = o, g = root({ ...o, y: o.y ?? 3.4 }); let drop = 0;
  if (type === 'grid') mbox(w, .03, d, six(paint('#d9d6d0'), paint('#d9d6d0'), o.material || M.ceilingTile(o.color)), 0, .015, 0, g);
  else if (type === 'timber') { const col = o.color || '#8a5f3c', jm = paint(shade(col, -.08), .7), B = new Batch(g, jm), n = Math.max(2, Math.round(w / .45)); drop = .2;
    mbox(w, .03, d, six(jm, jm, o.material || M.timber(col)), 0, .015, 0, g);
    for (let i = 0; i <= n; i++) B.add(.05, .18, d, -w / 2 + .03 + i * (w - .06) / n, -.09, 0);
    for (const z of d > 5 ? [-d / 4, d / 4] : [0]) B.add(w, .1, .14, 0, -.2, z); B.done(); drop = .25; }
  else if (type === 'exposed') { const col = o.color || '#e3e1dc', sm = o.material || M.plaster(col), bm = paint(shade(col, -.05), .8); drop = .78;
    mbox(w, .05, d, sm, 0, .025, 0, g);
    const nb = Math.max(1, Math.round(w / 3.2)), B = new Batch(g, bm); for (let i = 0; i <= nb; i++) B.add(.25, .42, d, -w / 2 + .125 + i * (w - .25) / nb, -.21, 0);
    B.add(w, .3, .2, 0, -.15, 0); B.done();
    const st = paint('#aeb3b6', .4, .8), C = new Batch(g, st, true, UCYL()), Hh = new Batch(g, paint('#8c9094', .5, .6));
    for (const s of [-1, 1]) { const z = s * d * .3, len = w - 1.0, r = .19; C.add(2 * r, len, 2 * r, 0, -.42 - r - .12, z, 0, 0, PI / 2);
      for (let x = -len / 2 + .3; x < len / 2; x += 1.2) C.add(2 * r + .02, .04, 2 * r + .02, x, -.42 - r - .12, z, 0, 0, PI / 2);
      for (let x = -len / 2 + .6; x < len / 2; x += 2.4) { Hh.add(.012, .15 + .42, .012, x, -(.15 + .42) / 2, z - r - .01); Hh.add(.012, .15 + .42, .012, x, -(.15 + .42) / 2, z + r + .01); Hh.add(.03, .012, 2 * r + .04, x, -.42 - 2 * r - .125, z); } }
    for (const k of [-.12, .02, .1]) C.add(.025, w - .4, .025, 0, -.44, d * k, 0, 0, PI / 2);
    C.done(); Hh.done(); }
  else mbox(w, .05, d, o.material || M.plaster(o.color || '#f7f5f0'), 0, .025, 0, g);
  g.userData = { size: { w, h: .05 + drop, d }, drop, anchors: { under: [0, -drop, 0] } }; return g;
}
/** Horizontal beam between two [x,z] points; y = height of its UNDERSIDE. */
export function beam(o = {}) {
  const g = root({ ...o, y: 0 }), { from = [-3, 0], to = [3, 0], w = .25, h = .4 } = o, y = o.y ?? 3.2, dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz);
  const F = group((from[0] + to[0]) / 2, y + h / 2, (from[1] + to[1]) / 2, Math.atan2(-dz, dx), g); mbox(len, h, w, o.material || M.concrete(), 0, 0, 0, F);
  g.userData = { size: { w: len, h, d: w }, anchors: {} }; return g;
}
export function column(o = {}) {
  const g = root(o), { shape = 'square', w = .35, h = 3.6, base = true } = o, m = o.material || M.plaster('#ece7de');
  if (shape === 'round') { mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 28), tileTo(m, PI * w, h), 0, h / 2, 0, g);
    if (base) { mesh(new THREE.CylinderGeometry(w / 2 + .03, w / 2 + .04, .14, 28), paint(m.userData.color ? shade(m.userData.color, -.05) : '#ddd'), 0, .07, 0, g); mesh(new THREE.CylinderGeometry(w / 2 + .04, w / 2 + .01, .1, 28), paint(m.userData.color ? shade(m.userData.color, -.03) : '#ddd'), 0, h - .05, 0, g); } }
  else { mbox(w, h, w, m, 0, h / 2, 0, g); if (base) { const pm = paint(m.userData.color ? shade(m.userData.color, -.05) : '#ddd'); new Batch(g, pm).add(w + .05, .12, w + .05, 0, .06, 0).add(w + .06, .08, w + .06, 0, h - .04, 0).done(); } }
  g.userData = { size: { w, h, d: w }, anchors: { top: [0, h, 0] } }; return g;
}
/** Rectangular shell centred at the origin; w × d are OUTER dimensions, front wall on +z, finished floor at y = 0.
 *  walls: { front | back | left | right: { outer, inner, openings, h } | false }. Opening `at` runs left → right as seen from OUTSIDE each wall (or use `c` = offset from the wall centre). */
const FLOOR_LIFT = .01;   // the room's floor finish sits 1 cm above y = 0 so it never z-fights with a ground plane at y = 0
export function room(o = {}) {
  const g = root(o), { w = 12, d = 10, h = 3.6, t = .2, below = .15, walls = {}, skirting = true, cornice = false } = o, parts = {};
  const defO = o.outer || M.plaster('#e9e3d8'), defI = o.inner || M.plaster('#f5f2ec'), a = w / 2, b = d / 2, e = t / 2;
  const defs = { front: [[-a, b - e], [a, b - e]], right: [[a - e, b - t], [a - e, -b + t]], back: [[a, -b + e], [-a, -b + e]], left: [[-a + e, -b + t], [-a + e, b - t]] };
  for (const k of Object.keys(defs)) { const ws = walls[k]; if (ws === false || (ws && ws.none)) { parts[k] = group(0, 0, 0, 0, g); continue; }
    const s = ws || {}; parts[k] = wall({ parent: g, from: defs[k][0], to: defs[k][1], h: s.h ?? h, t, below, outer: s.outer || defO, inner: s.inner || defI, openings: s.openings, skirting: s.skirting ?? skirting, cornice: s.cornice ?? cornice, trimColor: o.trimColor, threshold: o.threshold }); }
  parts.floor = o.floor === false ? group(0, 0, 0, 0, g) : floor({ parent: g, y: FLOOR_LIFT, w: w - 2 * t + .1, d: d - 2 * t + .1, t: Math.max(.05, below - .01) + FLOOR_LIFT, material: o.floor && o.floor.isMaterial ? o.floor : M.floorTile() });
  const cs = o.ceiling === undefined ? 'plain' : o.ceiling, c = typeof cs === 'string' ? { type: cs } : cs;
  parts.ceiling = c ? ceiling({ parent: g, w: w - 2 * t + .06, d: d - 2 * t + .06, ...c, y: c.y ?? h - .06 }) : group(0, 0, 0, 0, g);
  g.userData = { parts, size: { w, h, d }, inner: { w: w - 2 * t, d: d - 2 * t, h: (c && c.y) || h - .06 }, anchors: { centre: [0, 0, 0], front: [0, 0, b], back: [0, 0, -b], left: [-a, 0, 0], right: [a, 0, 0], top: [0, h, 0] } };
  return g;
}

// ============================================================ standalone openings ============================================================
/** Glazed shop front, origin at floor level under its centre line; outside = +z. */
export function shopfront(o = {}) { const g = root(o), { w = 6, h = 3.4 } = o; shopfrontParts(g, { ...o, w, h }); g.userData.size = { w, h: h + (g.userData.signSize ? g.userData.signSize.h : 0), d: .16 }; return g; }
/** Door in its frame (no wall). Origin at floor centre of the opening. leaf 'timber' | 'glass' | 'panel'; open 0..1 (1 = 90°). */
export function door(o = {}) { const g = root(o), { w = .9, h = 2.1, t = .12 } = o; doorParts(g, { ...o, w, h, t }); g.userData.size = { w, h, d: t + .03 }; g.userData.anchors = { centre: [0, 0, 0] }; return g; }
/** Window in its frame (no wall). Origin on the FLOOR under the window centre; the window sits `sill` above it. */
export function window(o = {}) { const g = root(o), { w = 1.2, h = 1.2, t = .12, sill = .9 } = o, og = group(0, sill, 0, 0, g); windowParts(og, { ...o, w, h, t, sill }); g.userData = { size: { w, h, d: t + .02 }, frame: og, anchors: { centre: [0, sill + h / 2, 0] } }; return g; }
/** Steel roller shutter with guides and head box. Origin at floor centre of the opening. open 0 (down) .. 1 (rolled up). */
export function rollerShutter(o = {}) { const g = root(o), { w = 3, h = 3 } = o; shutterParts(g, { ...o, w, h }); g.userData = { size: { w: w + .1, h: h + .34, d: .3 }, anchors: { centre: [0, 0, 0] } }; return g; }
/** Awning fixed to a wall. ORIGIN = centre of its top back edge ON THE WALL (give y = mounting height); projects toward +z and slopes down. style 'fabric' | 'striped' | 'metal' | 'glass'. */
export function awning(o = {}) {
  const g = root(o), { w = 4, depth = 1.2, style = 'fabric' } = o, drop = o.drop ?? (style === 'glass' ? .1 : style === 'metal' ? .3 : .45), color = o.color || '#881D4E';
  const sl = Math.hypot(depth, drop), a = Math.atan2(drop, depth), st = M.frameMetal(o.frame || '#3a3a3e'), B = new Batch(g, st), S = group(0, 0, 0, 0, g); S.rotation.x = a;
  const xs = []; const nb = Math.max(2, Math.round(w / 1.6) + 1); for (let i = 0; i < nb; i++) xs.push(-w / 2 + .06 + i * (w - .12) / (nb - 1));
  if (style === 'glass') { noShadow(mesh(UNIT(), M.glass({ tint: o.tint || '#a9d3d8', opacity: .42 }), 0, 0, sl / 2, S)).scale.set(w, .02, sl); B.add(w, .035, .03, 0, -drop, depth).add(w, .05, .04, 0, -.01, .02);
    for (const x of xs) { B.add(.012, .09, sl, x, -drop / 2 - .055, depth / 2, a, 0, 0); rod([x, .75, .02], [x, -drop * .72, depth * .72], .012, M.steel(), g); B.add(.06, .1, .02, x, .75, .01); } }
  else if (style === 'metal') { mbox(w, .012, sl, M.zinc(o.color || '#aeb3b7'), 0, 0, sl / 2, S); B.add(w, .06, .03, 0, -drop - .035, depth + .01);
    for (const x of xs) { B.add(.04, .04, sl, x, -drop / 2 - .028, depth / 2, a, 0, 0); rod([x, -.7, .02], [x, -drop * .8 - .04, depth * .8], .016, st, g); B.add(.05, .8, .02, x, -.35, .01); } }
  else { const fm = M.fabric(color, style === 'striped' ? (o.stripe || '#f6efe4') : null); mbox(w, .012, sl, fm, 0, 0, sl / 2, S); mbox(w, .2, .01, fm, 0, -drop - .095, depth + .002, g);
    for (const s of [-1, 1]) { const pts = [[0, 0], [depth, -drop], [depth, -drop - .19], [0, -.19]]; const sm = prism(pts, .008, sideCopy(fm), g); sm.rotation.y = -PI / 2; sm.position.x = s * (w / 2) + (s > 0 ? 0 : .008); }
    B.add(w, .03, .03, 0, -drop - .02, depth - .02).add(w, .03, .03, 0, -.03, .02);
    for (const x of xs) { B.add(.025, .025, sl, x, -drop / 2 - .022, depth / 2, a, 0, 0); B.add(.025, .025, depth, x, -drop - .19, depth / 2); B.add(.025, .2, .025, x, -drop - .1, depth - .02); } B.add(w, .025, .025, 0, -drop - .19, depth - .02); }
  B.done(); g.userData = { size: { w, h: drop + .2, d: depth }, anchors: { front: [0, -drop, depth] } }; return g;
}
/** Free-standing canopy: mono-pitch sheet roof on steel posts. Origin at ground centre; low edge on +z. */
export function canopy(o = {}) {
  const g = root(o), { w = 4, d = 3, h = 2.7, pitch = 6, overhang = .25 } = o, pm = M.frameMetal(o.color || '#3a3a3e'), B = new Batch(g, pm), rise = d * Math.tan(pitch * D2R);
  const nx = Math.max(2, Math.round(w / 3.5) + 1);
  for (let i = 0; i < nx; i++) { const x = -w / 2 + .05 + i * (w - .1) / (nx - 1); B.add(.1, h, .1, x, h / 2, d / 2 - .05).add(.1, h + rise, .1, x, (h + rise) / 2, -d / 2 + .05).add(.07, .12, Math.hypot(d, rise), x, h + rise / 2 - .06, 0, Math.atan2(rise, d), 0, 0); B.add(.16, .012, .16, x, .006, d / 2 - .05).add(.16, .012, .16, x, .006, -d / 2 + .05); }
  B.add(w, .12, .07, 0, h - .06, d / 2 - .05).add(w, .12, .07, 0, h + rise - .06, -d / 2 + .05); B.done();
  const S = group(0, h + rise / 2 + .01, 0, 0, g); S.rotation.x = Math.atan2(rise, d); mbox(w + 2 * overhang, .02, Math.hypot(d, rise) + 2 * overhang, o.material || M.zinc(), 0, .01, 0, S);
  new Batch(g, paint(o.fascia || '#f1ede6')).add(w + 2 * overhang, .14, .02, 0, h - overhang * Math.tan(pitch * D2R) - .05, d / 2 + overhang).done();
  g.userData = { size: { w: w + 2 * overhang, h: h + rise, d: d + 2 * overhang }, anchors: { centre: [0, 0, 0] } }; return g;
}

// ============================================================ roofs (origin = centre of the building footprint AT WALL-TOP height) ============================================================
const ridgeMat = (m) => paint(shade(m.userData.color || '#888', -.06), .7, m.metalness > .2 ? .4 : 0);
function slopeSlab(side, LL, t, sl, p, zc, yc, mats) { const s = mesh(mgeo(LL, t, sl), mats, 0, yc + (t / 2) * Math.cos(p), zc + (t / 2) * Math.sin(p), side); s.rotation.x = p; return s; }
/** Gable roof over a w × d footprint. ridgeAlong 'x' (gable ends face ±x) | 'z'. gable = material of the triangular wall infill (false = none). */
export function gableRoof(o = {}) {
  const g = root(o), { w = 8, d = 6, pitch = 25, overhang = .5, ridgeAlong = 'x', t = .09, wallT = .2, gutter = true } = o;
  const m = o.material || M.roofTile(), fm = paint(o.fascia || '#f1ede6'), sof = paint(o.soffit || '#e6e1d7', .8), R = group(0, 0, 0, ridgeAlong === 'z' ? PI / 2 : 0, g);
  const L = ridgeAlong === 'z' ? d : w, S = ridgeAlong === 'z' ? w : d, p = pitch * D2R, tan = Math.tan(p), half = S / 2 + overhang, rise = S / 2 * tan, sl = half / Math.cos(p) + .03, LL = L + 2 * overhang, ye = -overhang * tan;
  const B = new Batch(R, fm), G = new Batch(R, paint(o.gutter && o.gutter !== true ? o.gutter : '#d8d8d6', .5, .3));
  for (const s of [0, PI]) { const side = group(0, 0, 0, s, R); slopeSlab(side, LL, t, sl, p, half / 2, rise - half / 2 * tan, [fm, fm, m, sof, fm, fm]); }
  for (const s of [1, -1]) { B.add(LL, .2, .025, 0, ye - .03, s * (half + .012)); if (gutter) { G.add(LL, .09, .12, 0, ye + .0, s * (half + .085)); }
    for (const e of [1, -1]) B.add(.03, .2, sl, e * (LL / 2 + .015), rise - half / 2 * tan - .02, s * half / 2, s * p, 0, 0); }
  B.done(); G.done();
  const rc = mesh(new THREE.CylinderGeometry(.11, .11, LL + .04, 10), ridgeMat(m), 0, rise + t * .9, 0, R); rc.rotation.z = PI / 2;
  if (o.gable !== false) { const gm = o.gable || M.plaster('#e9e3d8'); for (const e of [1, -1]) { const tr = prism([[-S / 2, 0], [S / 2, 0], [0, rise]], wallT, gm, R); tr.rotation.y = -PI / 2; tr.position.x = e > 0 ? L / 2 : -L / 2 + wallT; } }
  g.userData = { size: { w: w + 2 * overhang, h: rise + t + .1, d: d + 2 * overhang }, rise, anchors: { ridge: [0, rise + t, 0], eave: [0, ye, (ridgeAlong === 'z' ? w : d) / 2 + overhang] } }; return g;
}
/** Hip roof (four slopes) over a w × d footprint. */
export function hipRoof(o = {}) {
  const g = root(o), { w = 8, d = 6, pitch = 25, overhang = .5, gutter = true } = o, m = sideCopy(o.material || M.roofTile()), fm = paint(o.fascia || '#f1ede6'), sof = paint(o.soffit || '#e6e1d7', .8);
  const turn = d > w, R = group(0, 0, 0, turn ? PI / 2 : 0, g), W = (turn ? d : w) + 2 * overhang, D = (turn ? w : d) + 2 * overhang, p = pitch * D2R, tan = Math.tan(p), cos = Math.cos(p);
  const ye = -overhang * tan + .02, yr = ye + D / 2 * tan, r = (W - D) / 2, a = W / 2, b = D / 2;
  mesh(polyGeo([
    [[-a, ye, b, -a, 0], [a, ye, b, a, 0], [r, yr, 0, r, b / cos], [-r, yr, 0, -r, b / cos]],
    [[a, ye, b, -b, 0], [a, ye, -b, b, 0], [r, yr, 0, 0, b / cos]],
    [[a, ye, -b, -a, 0], [-a, ye, -b, a, 0], [-r, yr, 0, r, b / cos], [r, yr, 0, -r, b / cos]],
    [[-a, ye, -b, -b, 0], [-a, ye, b, b, 0], [-r, yr, 0, 0, b / cos]]]), m, 0, 0, 0, R);
  const B = new Batch(R, fm), S = new Batch(R, sof), G = new Batch(R, paint('#d8d8d6', .5, .3)), rm = ridgeMat(m);
  for (const s of [1, -1]) { B.add(W, .2, .025, 0, ye - .08, s * (b + .012)).add(.025, .2, D, s * (a + .012), ye - .08, 0); S.add(W, .02, overhang, 0, ye - .17, s * (b - overhang / 2)).add(overhang, .02, D - 2 * overhang, s * (a - overhang / 2), ye - .17, 0);
    if (gutter) G.add(W + .2, .09, .12, 0, ye - .02, s * (b + .085)).add(.12, .09, D + .2, s * (a + .085), ye - .02, 0); }
  B.done(); S.done(); G.done();
  if (r > .05) rod([-r, yr + .03, 0], [r, yr + .03, 0], .1, rm, R); for (const sx of [1, -1]) for (const sz of [1, -1]) rod([sx * a, ye + .03, sz * b], [sx * r, yr + .03, 0], .08, rm, R);
  g.userData = { size: { w: w + 2 * overhang, h: yr + .1, d: d + 2 * overhang }, rise: yr, anchors: { ridge: [0, yr, 0] } }; return g;
}
/** Single-slope roof; LOW edge on +z (origin at the low wall-top height), rises toward −z. infill = material closing the wedge above the walls (false = none). */
export function monoRoof(o = {}) {
  const g = root(o), { w = 6, d = 4, pitch = 8, overhang = .4, t = .08, wallT = .2, gutter = true } = o, m = o.material || M.zinc(), fm = paint(o.fascia || '#f1ede6'), sof = paint(o.soffit || '#e6e1d7', .8);
  const ob = o.backOverhang ?? overhang, p = pitch * D2R, tan = Math.tan(p), rise = d * tan, sl = (d + overhang + ob) / Math.cos(p), LL = w + 2 * overhang, S = group(0, 0, 0, 0, g), zc = (overhang - ob) / 2, yc = rise / 2 - zc * tan;
  slopeSlab(S, LL, t, sl, p, zc, yc, [fm, fm, m, sof, fm, fm]);
  const B = new Batch(g, fm), ye = -overhang * tan, yt = rise + ob * tan;
  B.add(LL, .2, .025, 0, ye - .03, d / 2 + overhang + .012); if (ob > .01) B.add(LL, .2, .025, 0, yt - .03, -d / 2 - ob - .012);
  for (const e of [1, -1]) B.add(.03, .2, sl, e * (LL / 2 + .015), yc - .02, zc, p, 0, 0);
  if (gutter) B.add(LL, .09, .12, 0, ye, d / 2 + overhang + .085); B.done();
  if (o.infill !== false && rise > .05) { const im = o.infill || M.plaster('#e9e3d8'); for (const e of [1, -1]) { const tr = prism([[d / 2, 0], [-d / 2, rise], [-d / 2, 0]], wallT, im, g); tr.rotation.y = -PI / 2; tr.position.x = e > 0 ? w / 2 : -w / 2 + wallT; } mbox(w - 2 * wallT, rise, wallT, im, 0, rise / 2, -d / 2 + wallT / 2, g); }
  g.userData = { size: { w: LL, h: yt + t, d: d + overhang + ob }, rise, anchors: { high: [0, rise, -d / 2], low: [0, 0, d / 2] } }; return g;
}
/** Flat concrete roof with parapet; the parapet continues the wall face upward. */
export function flatRoof(o = {}) {
  const g = root(o), { w = 8, d = 6, parapet = .6, t = .22, pt = .15, overhang = 0 } = o, wm = o.wall || o.material || M.plaster('#e9e3d8'), top = o.top || M.concrete('#9d9a95'), cop = paint(o.coping || '#d9d5cd', .7);
  if (parapet > .02) { const ph = t + parapet, a = w / 2, b = d / 2, mats = [wm, wm, wm, wm, wm, wm];
    mbox(w - 2 * pt + .04, t, d - 2 * pt + .04, six(top, top, o.soffit || M.plaster('#f1eee8')), 0, t / 2, 0, g);
    for (const s of [1, -1]) { mesh(mgeo(w, ph, pt), mats, 0, ph / 2, s * (b - pt / 2), g); const sd = mesh(mgeo(d - 2 * pt, ph, pt), mats, s * (a - pt / 2), ph / 2, 0, g); sd.rotation.y = PI / 2; }
    new Batch(g, cop).add(w + .06, .05, pt + .06, 0, ph + .025, b - pt / 2).add(w + .06, .05, pt + .06, 0, ph + .025, -b + pt / 2).add(pt + .06, .05, d - 2 * pt - .06, a - pt / 2, ph + .025, 0).add(pt + .06, .05, d - 2 * pt - .06, -a + pt / 2, ph + .025, 0).done(); }
  else { mbox(w + 2 * overhang, t, d + 2 * overhang, six(wm, top, o.soffit || M.plaster('#f1eee8')), 0, t / 2, 0, g); new Batch(g, cop).add(w + 2 * overhang + .04, .05, d + 2 * overhang + .04, 0, t + .0, 0).done(); }
  g.userData = { size: { w: w + 2 * overhang, h: t + parapet + .05, d: d + 2 * overhang }, anchors: { top: [0, t, 0] } }; return g;
}
const papanCantik = (color) => cutMat('papan' + color, [256, 256], (g, w, h) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * .45);
  g.bezierCurveTo(w * .86, h * .5, w * .9, h * .78, w * .76, h * .74); g.bezierCurveTo(w * .66, h * .7, w * .62, h * .98, w * .5, h); g.bezierCurveTo(w * .38, h * .98, w * .34, h * .7, w * .24, h * .74); g.bezierCurveTo(w * .1, h * .78, w * .14, h * .5, 0, h * .45); g.closePath(); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(w / 2, h * .56, w * .075, 0, 7); g.fill(); for (const x of [.2, .8]) { g.beginPath(); g.arc(w * x, h * .34, w * .045, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, h * .12, w, 4); });
const tebarTex = (wood, trim) => cache('tebar' + wood + trim, () => canvasTex(512, 512, (g, w, h) => { fill(g, w, h, wood); const n = 17;
  for (let i = 0; i < n; i++) { const a0 = PI + i * PI / n, a1 = PI + (i + 1) * PI / n; g.fillStyle = i % 2 ? shade(wood, -.06) : shade(wood, .07); g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2 + Math.cos(a0) * w, h + Math.sin(a0) * w); g.lineTo(w / 2 + Math.cos(a1) * w, h + Math.sin(a1) * w); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(20,10,5,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2 + Math.cos(a0) * w, h + Math.sin(a0) * w); g.stroke(); }
  g.fillStyle = trim; g.beginPath(); g.arc(w / 2, h, w * .11, PI, 2 * PI); g.fill(); g.strokeStyle = shade(wood, -.15); g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h, w * .17, PI, 2 * PI); g.stroke(); g.fillStyle = shade(wood, -.12); g.fillRect(0, h - 14, w, 14); }));
/** Traditional Malay long gable roof: steep upper slopes, lower-pitch eave skirts, tebar layar gable panels, papan cantik carved eave fascia, finials. */
export function malayRoof(o = {}) {
  const g = root(o), { w = 9, d = 7, pitch = 40, overhang = .9, ridgeAlong = 'x', t = .07, gableOver = .55, wallT = .15 } = o;
  const m = o.material || M.zinc('#7d4033'), wood = o.wood || '#5e3d29', trim = o.trim || '#efe4cf', R = group(0, 0, 0, ridgeAlong === 'z' ? PI / 2 : 0, g);
  const L = ridgeAlong === 'z' ? d : w, S = ridgeAlong === 'z' ? w : d, p1 = pitch * D2R, p2 = (o.skirtPitch ?? pitch * .5) * D2R, zb = S * .3, half = S / 2 + overhang;
  const yb = (S / 2 - zb) * Math.tan(p2), yr = yb + zb * Math.tan(p1), ye = -overhang * Math.tan(p2), LL = L + 2 * gableOver, su = zb / Math.cos(p1) + .04, sl = (half - zb) / Math.cos(p2) + .1;
  const und = paint(shade(wood, -.05), .85), tm = paint(trim, .65), B = new Batch(R, tm), pc = papanCantik(trim);
  for (const s of [0, PI]) { const side = group(0, 0, 0, s, R);
    slopeSlab(side, LL, t, su, p1, zb / 2, yb + zb / 2 * Math.tan(p1), [und, und, m, und, und, und]);
    slopeSlab(side, LL, t, sl, p2, (zb + half) / 2 - .03, yb - (half - zb) / 2 * Math.tan(p2) + .012, [und, und, m, und, und, und]);
    cutPlane(pc, LL, .28, .42, 0, ye - .11, half + .02, side); }
  for (const s of [1, -1]) for (const e of [1, -1]) { const x = e * (LL / 2 + .016);
    B.add(.032, .22, su, x, yb + zb / 2 * Math.tan(p1) - .03, s * zb / 2, s * p1, 0, 0); B.add(.032, .22, sl, x, yb - (half - zb) / 2 * Math.tan(p2) - .03, s * ((zb + half) / 2 - .03), s * p2, 0, 0); }
  for (const e of [1, -1]) for (const sg of [1, -1]) B.add(.034, .15, 1.0, e * (LL / 2 + .016 + sg * .018), yr + .02, 0, sg * p1, 0, 0);   // silang gunting: barge boards cross above the ridge
  B.done();
  const rc = mesh(new THREE.CylinderGeometry(.1, .1, LL, 10), ridgeMat(m), 0, yr + t, 0, R); rc.rotation.z = PI / 2;
  const gm = o.gable || M.timber(wood), tb = cache('tebm' + wood + trim, () => new THREE.MeshStandardMaterial({ map: tebarTex(wood, trim), roughness: .8, side: THREE.DoubleSide }));
  for (const e of [1, -1]) { const tr = prism([[-S / 2, 0], [S / 2, 0], [zb, yb], [0, yr], [-zb, yb]], wallT, gm, R); tr.rotation.y = -PI / 2; tr.position.x = e > 0 ? L / 2 : -L / 2 + wallT;
    const x = e * (L / 2 + .025), geo = polyGeo([[[x, yb + .04, e * zb * .96, 0, 0], [x, yb + .04, -e * zb * .96, 1, 0], [x, yr - .08, 0, .5, 1]]]); mesh(geo, tb, 0, 0, 0, R);
    mbox(.1, .1, 2 * zb + .2, tm, e * (L / 2 + .05), yb, 0, R); }
  g.userData = { size: { w: (ridgeAlong === 'z' ? S : L) + 2 * (ridgeAlong === 'z' ? overhang : gableOver), h: yr + .7, d: (ridgeAlong === 'z' ? L : S) + 2 * (ridgeAlong === 'z' ? gableOver : overhang) }, rise: yr, anchors: { ridge: [0, yr, 0] } }; return g;
}

// ============================================================ timber-house and outdoor structure ============================================================
// rail run in frame F: from x = 0 to len, standing on y = 0
function railParts(F, len, o = {}) {
  const { h = 1, style = 'timber', posts = true } = o, wood = style === 'timber' || style === 'carved';
  const c = o.color || (wood ? '#7a5234' : style === 'steel' ? '#2b2b2e' : '#b4b8bc'), pm = wood ? paint(c, .7) : style === 'steel' ? M.frameMetal(c) : paint(c, .32, .9), B = new Batch(F, pm);
  const n = Math.max(1, Math.ceil(len / (style === 'glass' ? 1.3 : 1.6))), sp = len / n, ps = wood ? .09 : .045, ph = h + (wood ? .05 : 0);
  if (posts) for (let i = 0; i <= n; i++) B.add(ps, ph, ps, i * sp, ph / 2, 0);
  B.add(len + (wood ? .06 : 0), wood ? .05 : .04, wood ? .11 : .05, len / 2, h - .025, 0);
  if (style === 'glass') { const G = new Batch(F, M.glass({ opacity: .25 }), false); for (let i = 0; i < n; i++) G.add(sp - .1, h - .16, .012, (i + .5) * sp, (h - .16) / 2 + .08, 0); G.done(); }
  else { B.add(len, .04, wood ? .06 : .04, len / 2, .12, 0);
    if (style === 'carved') cutPlane(carvedMat(c), len, h - .19, .15, len / 2, .14 + (h - .19) / 2, 0, F);
    else { const bs = wood ? .035 : .016, k = Math.max(1, Math.round(len / (wood ? .12 : .11))); for (let i = 0; i < k; i++) B.add(bs, h - .19, bs, (i + .5) * len / k, .14 + (h - .19) / 2, 0); } }
  B.done();
}
const runFrame = (g, from, to, y = 0) => { const dx = to[0] - from[0], dz = to[1] - from[1]; return [group(from[0], y, from[1], Math.atan2(-dz, dx), g), Math.hypot(dx, dz)]; };
/** Railing / balustrade between two [x,z] points, standing on y. style 'timber' | 'steel' | 'glass' | 'carved' (Malay kekisi). */
export function railing(o = {}) { const g = root(o), { from = [-1.5, 0], to = [1.5, 0], h = 1 } = o, [F, len] = runFrame(g, from, to); railParts(F, len, o); g.userData = { size: { w: len, h, d: .1 }, anchors: {} }; return g; }
/** Posts on concrete footings with bearers and joists, for a raised timber floor. h = FINISHED FLOOR height (structure top is at h − floorT). */
export function stilts(o = {}) {
  const g = root(o), { w = 9, d = 7, h = 1.6, spacing = 2.5, post = .2, floorT = .15 } = o, B = new Batch(g, o.material || paint(o.color || '#6b4a32', .75)), FT = new Batch(g, paint('#b7b4ae', .9));
  const nx = Math.max(2, Math.round(w / spacing) + 1), nz = Math.max(2, Math.round(d / spacing) + 1), top = h - floorT, pos = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w / 2 + post / 2 + i * (w - post) / (nx - 1), z = -d / 2 + post / 2 + j * (d - post) / (nz - 1); pos.push([x, z]);
    B.add(post, top - .35 - .22, post, x, .22 + (top - .57) / 2, z); FT.add(post + .22, .22, post + .22, x, .11, z).add(post + .08, .06, post + .08, x, .25, z); }
  for (let j = 0; j < nz; j++) B.add(w, .2, .1, 0, top - .25, -d / 2 + post / 2 + j * (d - post) / (nz - 1));
  const nj = Math.max(2, Math.round(w / .6)); for (let i = 0; i <= nj; i++) B.add(.05, .15, d, -w / 2 + .025 + i * (w - .05) / nj, top - .075, 0);
  B.done(); FT.done(); g.userData = { size: { w, h: top, d }, posts: pos, anchors: { floor: [0, h, 0] } }; return g;
}
/** Straight flight. ORIGIN = bottom front edge centre on the ground; climbs toward −z and arrives at y = rise, z = −(steps−1)·run. style 'timber' | 'concrete' | 'steel'. */
export function stairs(o = {}) {
  const g = root(o), { w = 1.2, rise = 1.6, run = .27, style = 'timber' } = o, rl = o.railing ?? true, n = o.steps || Math.max(2, Math.round(rise / .17)), rh = rise / n, total = (n - 1) * run;
  const c = o.color || (style === 'concrete' ? '#b7b4ae' : style === 'steel' ? '#2b2b2e' : '#7a5234'), a = Math.atan2(rh, run), L = Math.hypot(total, rise - rh);
  if (style === 'concrete') { const cm = o.material || M.concrete(c); for (let i = 0; i < n - 1; i++) mbox(w, (i + 1) * rh, run, cm, 0, (i + 1) * rh / 2, -(i + .5) * run, g); }
  else { const B = new Batch(g, o.material || (style === 'steel' ? M.frameMetal(c) : paint(c, .7))), T = new Batch(g, style === 'steel' ? paint(o.tread || '#8a5f3c', .7) : paint(shade(c, .05), .7));
    for (let i = 0; i < n - 1; i++) T.add(w - .06, .045, run + .03, 0, (i + 1) * rh - .0225, -(i + .5) * run + .015);
    const tn = rh / run, yt = (u) => rh - .03 + u * tn, sp = [[-.03, 0], [-.03, Math.max(.04, yt(-.03))], [total, yt(total)], [total, Math.max(0, yt(total) - .26)]], u0 = (.29 - rh) / tn; if (u0 > 0 && u0 < total) sp.push([u0, 0]);   // side profile (u = distance up the flight, y)
    for (const s of [1, -1]) { const sm = prism(sp, .05, B.m, g); sm.rotation.y = PI / 2; sm.position.x = s > 0 ? w / 2 - .05 : -w / 2; }
    B.done(); T.done(); }
  if (rl) { const steel = style !== 'timber' || rl === 'steel', R = new Batch(g, steel ? M.frameMetal(style === 'concrete' ? '#2b2b2e' : c) : paint(shade(c, -.04), .7)), ps = steel ? .045 : .09, bs = steel ? .016 : .035;
    for (const s of [1, -1]) { const x = s * (w / 2 - ps / 2 - .003);
      R.add(steel ? .05 : .07, .05, L + .35, x, (rh + rise) / 2 + .92, -total / 2 + .02, a, 0, 0);
      R.add(ps, 1.0, ps, x, rh + .5, -run * .3).add(ps, 1.0, ps, x, rise - rh + .5 + rh, -total + run * .35);
      for (let i = 1; i < n - 1; i++) { R.add(bs, .9, bs, x, (i + 1) * rh + .45, -(i + .5) * run); if (!steel || true) R.add(bs, .9 + rh / 2, bs, x, (i + 1) * rh + .45 - rh / 4 + rh / 2, -(i + 1) * run); } }
    R.done(); }
  g.userData = { size: { w, h: rise, d: total }, steps: n, anchors: { top: [0, rise, -total], bottom: [0, 0, .5] } }; return g;
}
const SIDES = (w, d, i = .05) => ({ front: [[-w / 2 + i, d / 2 - i], [w / 2 - i, d / 2 - i]], back: [[w / 2 - i, -d / 2 + i], [-w / 2 + i, -d / 2 + i]], left: [[-w / 2 + i, -d / 2 + i], [-w / 2 + i, d / 2 - i]], right: [[w / 2 - i, d / 2 - i], [w / 2 - i, -d / 2 + i]] });
/** Raised timber deck (top at y = h) on posts, with edge boards. railing: null | style, on `sides` (array of 'front' | 'back' | 'left' | 'right'). */
export function deck(o = {}) {
  const g = root(o), { w = 4, d = 3, h = .45, sides = ['left', 'right', 'back'] } = o, color = o.color || '#96694a', em = paint(shade(color, -.1), .8), B = new Batch(g, em);
  mbox(w, .04, d, six(em, o.material || M.deckBoards(color, { along: 'x' })), 0, h - .02, 0, g);
  for (const s of [1, -1]) B.add(w, Math.min(.18, h - .04), .025, 0, h - .04 - Math.min(.18, h - .04) / 2, s * (d / 2 - .0125)).add(.025, Math.min(.18, h - .04), d - .05, s * (w / 2 - .0125), h - .04 - Math.min(.18, h - .04) / 2, 0);
  if (h > .3) { const nx = Math.max(2, Math.round(w / 1.8) + 1), nz = Math.max(2, Math.round(d / 1.8) + 1), FT = new Batch(g, paint('#b7b4ae', .9));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w / 2 + .1 + i * (w - .2) / (nx - 1), z = -d / 2 + .1 + j * (d - .2) / (nz - 1); B.add(.1, h - .1, .1, x, (h - .1) / 2 + .03, z); FT.add(.24, .06, .24, x, .03, z); }
    for (let j = 0; j < nz; j++) B.add(w - .06, .12, .05, 0, h - .1, -d / 2 + .1 + j * (d - .2) / (nz - 1)); FT.done(); }
  else B.add(w - .06, Math.max(.02, h - .05), d - .06, 0, Math.max(.02, h - .05) / 2, 0);
  B.done();
  if (o.railing) { const S = SIDES(w, d); for (const k of sides) { const [F, len] = runFrame(g, S[k][0], S[k][1], h); railParts(F, len, { h: o.railH || 1, style: o.railing, color: o.railColor }); } }
  g.userData = { size: { w, h, d }, anchors: { top: [0, h, 0], front: [0, h, d / 2] } }; return g;
}
/** Open timber pergola: posts, two beams along x, `slats` rafters along z. */
export function pergola(o = {}) {
  const g = root(o), { w = 4, d = 3, h = 2.6, slats = 12, post = .12 } = o, B = new Batch(g, o.material || paint(o.color || '#6b4a32', .7)), FT = new Batch(g, M.frameMetal('#3a3a3e'));
  const xs = w > 4.6 ? [-w / 2 + post / 2, 0, w / 2 - post / 2] : [-w / 2 + post / 2, w / 2 - post / 2];
  for (const x of xs) for (const z of [-d / 2 + post / 2, d / 2 - post / 2]) { B.add(post, h - .14, post, x, (h - .14) / 2, z); FT.add(post + .03, .1, post + .03, x, .05, z); }
  for (const z of [-d / 2 + post / 2, d / 2 - post / 2]) B.add(w + .6, .2, .07, 0, h - .14 - .0 + .0, z + .095).add(w + .6, .2, .07, 0, h - .14, z - .095);
  for (let i = 0; i < slats; i++) B.add(.045, .14, d + .7, -w / 2 - .2 + i * (w + .4) / Math.max(1, slats - 1), h + .03, 0);
  B.done(); FT.done(); g.userData = { size: { w: w + .6, h: h + .1, d: d + .7 }, anchors: { centre: [0, 0, 0] } }; return g;
}
/** Anjung / serambi: raised roofed porch. Its BACK edge (−z) goes against the house wall; floor at y = h; front stairs. */
export function verandah(o = {}) {
  const g = root(o), { w = 4, d = 2.4, h = 1.2, roofH = 2.3, pitch = 12, overhang = .5, stairsAt = 'front', stairW = 1.2 } = o, rs = o.railing === undefined ? 'carved' : o.railing;
  const wood = o.color || '#6b4630', trim = o.trim || '#efe4cf', B = new Batch(g, paint(wood, .7)), FT = new Batch(g, paint('#b7b4ae', .9)), tan = Math.tan(pitch * D2R), rise = d * tan;
  mbox(w, .05, d, six(paint(shade(wood, -.06), .8), o.floor || M.deckBoards(shade(wood, .1), { along: 'x' })), 0, h - .025, 0, g);
  B.add(w, .18, .03, 0, h - .14, d / 2 - .015); for (const s of [1, -1]) B.add(.03, .18, d, s * (w / 2 - .015), h - .14, 0);
  const xs = [-w / 2 + .07, w / 2 - .07], gap = stairsAt === 'front' && w > stairW + 1.4; if (gap) xs.push(-stairW / 2 - .09, stairW / 2 + .09);
  for (const x of xs) { B.add(.14, h + roofH - .22, .14, x, .22 + (h + roofH - .22) / 2, d / 2 - .07); FT.add(.34, .22, .34, x, .11, d / 2 - .07); }
  for (const s of [1, -1]) { B.add(.14, h + roofH + rise - .22, .14, s * (w / 2 - .07), .22 + (h + roofH + rise - .22) / 2, -d / 2 + .07); FT.add(.34, .22, .34, s * (w / 2 - .07), .11, -d / 2 + .07); B.add(.07, .14, Math.hypot(d, rise), s * (w / 2 - .07), h + roofH + rise / 2 - .07, 0, Math.atan2(rise, d), 0, 0); }
  B.add(w + .2, .14, .1, 0, h + roofH - .07, d / 2 - .07).add(w, .12, .08, 0, h - .11, 0); B.done(); FT.done();
  const roof = monoRoof({ parent: g, y: h + roofH, w, d, pitch, overhang, backOverhang: 0, material: o.material || M.zinc('#7d4033'), infill: false, gutter: false, fascia: trim, soffit: shade(wood, -.05) });
  cutPlane(papanCantik(trim), w + 2 * overhang, .26, .42, 0, h + roofH - overhang * tan - .24, d / 2 + overhang + .03, g);
  if (rs) { const run = (a, b) => { const [F, len] = runFrame(g, a, b, h); if (len > .3) railParts(F, len, { h: o.railH || .95, style: rs, color: wood }); }, i = .06;
    run([-w / 2 + i, -d / 2 + .14], [-w / 2 + i, d / 2 - i]); run([w / 2 - i, d / 2 - i], [w / 2 - i, -d / 2 + .14]);
    if (gap) { run([-w / 2 + i, d / 2 - i], [-stairW / 2 - .09, d / 2 - i]); run([stairW / 2 + .09, d / 2 - i], [w / 2 - i, d / 2 - i]); } else if (stairsAt !== 'front') run([-w / 2 + i, d / 2 - i], [w / 2 - i, d / 2 - i]); }
  let st = null; if (stairsAt === 'front') { const n = Math.max(2, Math.round(h / .17)), total = (n - 1) * .27; st = stairs({ parent: g, w: Math.min(stairW, w - .3), rise: h, z: d / 2 + total, color: wood }); }
  g.userData = { parts: { roof, stairs: st }, size: { w: w + 2 * overhang, h: h + roofH + rise, d: d + overhang }, anchors: { floor: [0, h, 0], door: [0, h, -d / 2], stairsBottom: st ? [0, 0, st.position.z + .5] : null } }; return g;
}
const meshMat = () => cache('chain', () => { const t = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#9aa0a3'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.closePath(); g.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .5, metalness: .5 }); });
function fenceParts(F, len, o = {}) {
  const { h = 1.2, style = 'picket', posts = true } = o;
  if (style === 'steel') { const B = new Batch(F, M.frameMetal(o.color || '#2b2b2e')), n = Math.max(1, Math.ceil(len / 2.4));
    if (posts) for (let i = 0; i <= n; i++) B.add(.05, h, .05, i * len / n, h / 2, 0);
    B.add(len, .04, .03, len / 2, .14, 0).add(len, .04, .03, len / 2, h - .12, 0); const k = Math.max(1, Math.round(len / .1)); for (let i = 0; i < k; i++) B.add(.016, h - .12, .016, (i + .5) * len / k, .12 + (h - .12) / 2, 0); B.done(); }
  else if (style === 'mesh') { const st = paint('#a9adb0', .4, .8), C = new Batch(F, st, true, UCYL()), n = Math.max(1, Math.ceil(len / 2.5));
    if (posts) for (let i = 0; i <= n; i++) C.add(.05, h + .04, .05, i * len / n, (h + .04) / 2, 0);
    C.add(.035, len, .035, len / 2, h - .02, 0, 0, 0, PI / 2).add(.025, len, .025, len / 2, .08, 0, 0, 0, PI / 2); C.done();
    const pl = cutPlane(meshMat(), len, h - .1, .07, len / 2, .06 + (h - .1) / 2, 0, F), uv = pl.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (h - .1) / .07); pl.castShadow = false; }
  else if (style === 'wall') { const m = o.material || M.plaster('#e9e3d8'), wh = Math.min(h, o.wallH ?? (h > 1.2 ? .8 : h)), n = Math.max(1, Math.ceil(len / 3)), C = new Batch(F, paint('#d9d5cd', .7));
    mbox(len, wh, .12, m, len / 2, wh / 2, 0, F); C.add(len, .04, .16, len / 2, wh + .02, 0);
    if (posts) for (let i = 0; i <= n; i++) { mbox(.3, h + .1, .3, m, i * len / n, (h + .1) / 2, 0, F); C.add(.36, .05, .36, i * len / n, h + .125, 0); }
    C.done();
    if (h > wh + .25) { const B = new Batch(F, M.frameMetal(o.color || '#2b2b2e')), k = Math.max(1, Math.round(len / .11)); B.add(len, .035, .03, len / 2, h - .08, 0).add(len, .035, .03, len / 2, wh + .12, 0); for (let i = 0; i < k; i++) B.add(.016, h - wh - .06, .016, (i + .5) * len / k, wh + .04 + (h - wh - .06) / 2, 0); B.done(); } }
  else if (style === 'bamboo') { const C = new Batch(F, paint(o.color || '#c4a563', .6), true, UCYL()), B = new Batch(F, paint('#4a3524', .8)), k = Math.max(1, Math.round(len / .055));
    for (let i = 0; i < k; i++) { const hh = h + (rnd() - .5) * .1; C.add(.045 + rnd() * .012, hh, .05, (i + .5) * len / k, hh / 2, 0); }
    B.add(len, .04, .075, len / 2, h * .25, 0).add(len, .04, .075, len / 2, h * .78, 0); C.done(); B.done(); }
  else { const B = new Batch(F, paint(o.color || '#f4f1ea', .6)), n = Math.max(1, Math.ceil(len / 2)), k = Math.max(1, Math.round(len / .115));
    if (posts) for (let i = 0; i <= n; i++) B.add(.09, h + .06, .09, i * len / n, (h + .06) / 2, -.055).add(.11, .03, .11, i * len / n, h + .075, -.055);
    B.add(len, .07, .035, len / 2, h * .28, -.027).add(len, .07, .035, len / 2, h * .76, -.027);
    for (let i = 0; i < k; i++) { const x = (i + .5) * len / k; B.add(.07, h - .1, .018, x, .05 + (h - .1) / 2, 0).add(.0495, .0495, .018, x, h - .05, 0, 0, 0, PI / 4); } B.done(); }
}
/** Fence between two [x,z] points. style 'picket' | 'steel' | 'mesh' | 'wall' (low masonry wall with piers + steel grille) | 'bamboo'. */
export function fence(o = {}) { const g = root(o), { from = [-3, 0], to = [3, 0], h = 1.2 } = o, [F, len] = runFrame(g, from, to); fenceParts(F, len, o); g.userData = { size: { w: len, h, d: .12 }, anchors: {} }; return g; }
/** Swing gate between two piers; origin at the ground centre of the opening. open 0..1 (1 = 90°, swings toward −z). */
export function gate(o = {}) {
  const g = root(o), { w = 3.6, h = 1.5, style = 'steel', open = 0, leaves = 2 } = o, masonry = style === 'steel' || style === 'wall', ls = style === 'wall' ? 'steel' : style, pivots = [];
  for (const s of [-1, 1]) { if (masonry) { const m = o.material || M.plaster('#e9e3d8'); mbox(.35, h + .2, .35, m, s * (w / 2 + .175), (h + .2) / 2, 0, g); new Batch(g, paint('#d9d5cd', .7)).add(.42, .06, .42, s * (w / 2 + .175), h + .23, 0).done(); }
    else new Batch(g, paint(o.color || (ls === 'picket' ? '#f4f1ea' : '#6b4a32'), .7)).add(.12, h + .15, .12, s * (w / 2 + .06), (h + .15) / 2, 0).done(); }
  const lw = (w - .04) / leaves - .01, fm = ls === 'steel' ? M.frameMetal(o.color || '#2b2b2e') : paint(o.color || (ls === 'picket' ? '#f4f1ea' : '#6b4a32'), .7);
  for (let i = 0; i < leaves; i++) { const sx = i === 0 ? 1 : -1, pv = group(-sx * (w / 2 - .02), .06, 0, sx * open * PI / 2, g), L = group(sx > 0 ? 0 : -lw, 0, 0, 0, pv), B = new Batch(L, fm), hh = h - .06;
    fenceParts(L, lw, { h: hh, style: ls, posts: false, color: o.color });
    B.add(.05, hh, .04, .025, hh / 2, 0).add(.05, hh, .04, lw - .025, hh / 2, 0);
    if (ls !== 'steel') B.add(.07, .035, Math.hypot(lw, hh * .48), lw / 2, hh * .52, -.03, 0, PI / 2, 0).add(.035, .07, Math.hypot(lw - .1, hh * .48), lw / 2, hh * .52, -.03, Math.atan2(hh * .48, lw - .1), PI / 2, 0);
    B.done(); pivots.push(pv); }
  g.userData = { size: { w: w + (masonry ? .7 : .24), h: h + .2, d: .35 }, leaves: pivots, anchors: { centre: [0, 0, 0] } }; return g;
}

// ============================================================ shipping container ============================================================
/** ISO container shell. Long axis = x, long "front" side on +z, cargo doors on the +x end. Outer size len × h × wid exactly (stackable, lines up side by side).
 *  INSIDE FLOOR IS AT y = 0.17. cut: { front: [{ at | c, w, h, sill, glazed, type }], back: [...], left: true | [...], right: true }. */
export function container(o = {}) {
  const g = root(o), { len = 6.06, h = 2.59, wid = 2.44, color = '#2f6f8f', cut = {}, doors = 'closed', floor: hasFloor = true, roof: hasRoof = true, doorOpen = 1.25 } = o;
  const cm = M.corrugated(color), im = o.lining || M.corrugated(o.inner || shade(color, .04)), fm = paint(shade(color, -.05), .55, .3), dk = paint('#1c1c1e', .6), FH = .17, a = len / 2, b = wid / 2, parts = {};
  const B = new Batch(g, fm), K = new Batch(g, paint(shade(color, -.12), .5, .4)), D = new Batch(g, dk, false);
  for (const sx of [1, -1]) for (const sz of [1, -1]) { B.add(.15, h - .24, .15, sx * (a - .08), h / 2, sz * (b - .08));
    for (const y of [.06, h - .06]) { K.add(.178, .12, .162, sx * (a - .089), y, sz * (b - .081)); D.add(.006, .06, .08, sx * (a - .001), y, sz * (b - .081)); D.add(.09, .06, .006, sx * (a - .089), y, sz * (b - .001)); } }
  for (const sz of [1, -1]) B.add(len - .32, .16, .08, 0, .08, sz * (b - .045)).add(len - .32, .08, .07, 0, h - .04, sz * (b - .04));
  for (const sx of [1, -1]) B.add(.1, .16, wid - .3, sx * (a - .055), .08, 0).add(.1, .11, wid - .3, sx * (a - .055), h - .055, 0);
  B.done(); K.done(); D.done();
  const y0 = .16, ph = h - .24, pt = .04;
  const side = (key, ox, oz, ry, plen, cuts) => { const F = group(ox, y0, oz, ry, g); parts[key] = F; if (cuts === true) return;
    const ops = (Array.isArray(cuts) ? cuts : []).map(c => { const type = c.type || (c.glazed ? 'glass' : 'open'); return { trim: type === 'open' ? shade(color, -.1) : undefined, ...c, type, at: c.at != null ? c.at - (len - plen) / 2 : undefined, sill: Math.max(0, (c.sill ?? 0)), h: Math.min(c.h ?? 2.1, ph - (c.sill ?? 0) - .05), frame: c.frame || '#26282b' }; });
    F.userData.openings = buildWall(F, { len: plen, h: ph, t: pt, outer: cm, inner: im, openings: ops }); };
  side('front', -a + .155, b - .035, 0, len - .31, cut.front); side('back', a - .155, -b + .035, PI, len - .31, cut.back);
  side('left', -a + .035, -b + .155, -PI / 2, wid - .31, cut.left);
  const hasDoors = doors !== 'none' && cut.right !== true;
  if (!hasDoors) side('right', a - .035, b - .155, PI / 2, wid - .31, cut.right); else parts.right = group(0, 0, 0, 0, g);
  parts.doors = group(0, 0, 0, 0, g);
  if (hasDoors) { const lw = (wid - .31) / 2 - .006, lh = h - .27, th = doors === 'open' ? clamp(doorOpen, 0, 3) * PI / 2 : 0, st = paint('#9da2a6', .4, .8);
    for (const s of [1, -1]) { const pv = group(a - .04, .15, s * (b - .155), s * (PI / 2 - th), parts.doors), f = s;   // leaf runs along local +x, outside face = local +z·s
      mesh(mgeo(lw, lh, .045), [fm, fm, fm, fm, s > 0 ? cm : im, s > 0 ? im : cm], lw / 2, lh / 2, 0, pv);
      const E = new Batch(pv, fm), R = new Batch(pv, st);
      E.add(lw, .07, .06, lw / 2, .035, 0).add(lw, .07, .06, lw / 2, lh - .035, 0).add(.06, lh, .06, .03, lh / 2, 0).add(.06, lh, .06, lw - .03, lh / 2, 0);
      for (const u of [.3, .72]) { R.add(.032, lh + .06, .032, lw * u, lh / 2, f * .05); for (const y of [.12, lh * .35, lh * .65, lh - .12]) E.add(.09, .05, .03, lw * u, y, f * .04); R.add(.2, .025, .02, lw * u - .08, 1.05 - u * .25, f * .07); E.add(.05, .08, .02, lw * u - .15, 1.05 - u * .25, f * .04); }
      for (const y of [.25, lh / 2, lh - .25]) E.add(.05, .12, .07, -.005, y, 0);
      E.done(); R.done(); } }
  parts.floor = group(0, 0, 0, 0, g); if (hasFloor) { const pm = paint('#3b3d40', .7); mbox(len - .1, .03, wid - .1, six(pm, o.floorMaterial || M.floorWood('ply', { along: 'x' }), pm), 0, FH - .015, 0, parts.floor); }
  parts.roof = group(0, 0, 0, 0, g); if (hasRoof) mbox(len - .12, .03, wid - .12, six(fm, cm, im), 0, h - .035, 0, parts.roof);
  g.userData = { parts, size: { w: len, h, d: wid }, inner: { w: len - .2, d: wid - .15, h: h - .24 }, floorY: FH, anchors: { floor: [0, FH, 0], doors: [a, FH, 0], top: [0, h, 0] } }; return g;
}

// ============================================================ small extras ============================================================
/** Rain downpipe on a wall: origin at the ground, pipe 0.06 off the wall plane (wall behind at z = 0, pipe on +z). */
export function downpipe(o = {}) {
  const g = root(o), { h = 3.6, r = .045 } = o, m = paint(o.color || '#e8e6e1', .5, .1), C = new Batch(g, m, true, UCYL()), B = new Batch(g, m);
  C.add(2 * r, h - .1, 2 * r, 0, (h - .1) / 2 + .1, r + .03).add(2 * r, .2, 2 * r, 0, .1, r + .09, .9, 0, 0); for (let y = .5; y < h; y += 1.4) B.add(2 * r + .04, .03, r + .05, 0, y, (r + .05) / 2);
  C.done(); B.done(); g.userData = { size: { w: .1, h, d: .15 }, anchors: {} }; return g;
}
/** Outdoor air-conditioner condenser on a wall bracket (generic, unbranded). Origin on the wall at the BOTTOM centre of the unit; projects +z. */
export function airconCompressor(o = {}) {
  const g = root(o), w = .82, h = .56, d = .3, B = new Batch(g, paint('#e9e8e4', .5, .1)), K = new Batch(g, paint('#3a3c3f', .6, .4)), C = new Batch(g, paint('#2a2c2f', .6, .3), false, UCYL());
  B.add(w, h, d, 0, h / 2, d / 2 + .08); K.add(.04, .04, d + .12, -w / 2 + .12, -.02, d / 2 + .04).add(.04, .04, d + .12, w / 2 - .12, -.02, d / 2 + .04).add(.04, .3, .04, -w / 2 + .12, -.17, .02).add(.04, .3, .04, w / 2 - .12, -.17, .02);
  C.add(.44, .012, .44, -.1, h / 2, d + .082, PI / 2, 0, 0); for (let i = 0; i < 7; i++) K.add(.46, .008, .008, -.1, h / 2 - .2 + i * .066, d + .09); K.add(.008, .46, .008, -.1, h / 2, d + .092);
  B.done(); K.done(); C.done(); g.userData = { size: { w, h, d: d + .1 }, anchors: {} }; return g;
}
export function resetCaches() { _c.clear(); }
