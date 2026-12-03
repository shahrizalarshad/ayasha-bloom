// lib/vehicles.js — delivery scooter (hero), kapcai motorcycle, cars (5 styles), van, bicycle, parked row, helmet.
// Imports ONLY from ./core.js (never from other lib files). Conventions: lib/API-core.md · Reference: lib/API-vehicles.md
// All vehicles: front = +z, origin = centre of the footprint on the ground, wheels touch y = 0. The vehicle's LEFT side is +x.
import { THREE, RoundedBoxGeometry, PLUM, CREAM, FONT_SANS, ASSETS, mat, root, canvasTex, texMat, textTex, panel, rnd, shade } from './core.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** Typical car colours in Malaysia. `car({ color })` accepts one of these names or any css colour. */
export const COLORS = { white: '#f1f1ec', silver: '#bfc4c8', grey: '#676c71', charcoal: '#2b3036', black: '#141516', red: '#ad1f28', blue: '#1d3763', maroon: '#5b1824', darkPurple: '#43205d', champagne: '#c7b596', sage: '#788e7e' };
const PLATES = ['WXY 4821', 'BPK 713', 'VDL 5560', 'BQA 2026', 'JTM 918', 'WA 3305 K', 'PKR 2241', 'BRN 6407', 'NDE 1173', 'VHB 8092'];

// ---------------------------------------------------------------- small geometry toolkit (everything is merged per material)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };   // 0 at a → 1 at b (a may be > b)
function prep(g) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
  if (!n.attributes.normal) n.computeVertexNormals();
  if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2));
  return n;
}
function put(parent, material, parts, shadow = true) {
  parts = parts.filter(Boolean); if (!parts.length) return null;
  const geo = parts.length > 1 ? mergeGeometries(parts.map(prep)) : parts[0];
  const m = new THREE.Mesh(geo, material); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
const gT = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
const gBox = (w, h, d, x, y, z, r = 0, rot = []) => gT(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)) : new THREE.BoxGeometry(w, h, d), x, y, z, ...rot);
const gBoxS = (w, h, d, x, y, z, sw = 6) => gT(new THREE.BoxGeometry(w, h, d, sw, 1, 1), x, y, z);     // box subdivided along x (for warping)
const gCylX = (r, len, x, y, z, seg = 16, r2 = r) => gT(new THREE.CylinderGeometry(r, r2, len, seg), x, y, z, 0, 0, Math.PI / 2);   // axis along x
const gSph = (r, x, y, z, sx = 1, sy = 1, sz = 1, seg = 14) => { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * .7)); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const _up = new THREE.Vector3(0, 1, 0);
function gTube(a, b, r, seg = 8, r2 = r) {
  const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), len = d.length(), g = new THREE.CylinderGeometry(r2, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g;
}
const gPath = (pts, r, seg = 8) => pts.slice(1).map((p, i) => gTube(pts[i], p, r, seg));
/** Closed 2D outline from [z, y, cornerRadius?] points (side view: z = forward, y = up). */
function outline(pts) {
  const s = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] || 0;
    if (!r) { i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); continue; }
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), ra = Math.min(r, da * .45), rb = Math.min(r, db * .45);
    const p1 = [p[0] + (a[0] - p[0]) / da * ra, p[1] + (a[1] - p[1]) / da * ra], p2 = [p[0] + (b[0] - p[0]) / db * rb, p[1] + (b[1] - p[1]) / db * rb];
    i ? s.lineTo(p1[0], p1[1]) : s.moveTo(p1[0], p1[1]); s.quadraticCurveTo(p[0], p[1], p2[0], p2[1]);
  }
  s.closePath(); return s;
}
/** Extrude a side-view outline across the vehicle (along x), total width `width`, centred on x = 0, rounded shoulders. */
function slab(shape, width, { bevel = .03, bevelT = bevel, steps = 1, seg = 3, curve = 6, x = 0 } = {}) {
  const depth = Math.max(.001, width - 2 * (bevel ? bevelT : 0));
  const g = new THREE.ExtrudeGeometry(shape, { depth, steps, curveSegments: curve, bevelEnabled: bevel > 0, bevelThickness: bevelT, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg });
  g.rotateY(-Math.PI / 2); g.translate(depth / 2 + x, 0, 0); return g;
}
function warp(g, fn) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; return g; }
const crease = (g, a = .65) => toCreasedNormals(g, a);
/** Part of a ring around the x axis (mudguards). sec = [[radius, x] …]; angle 0 = forward (+z), π/2 = up, π = rearward. */
function gArc(sec, cy, cz, a0, a1, n = 16) {
  const pos = [], idx = [], m = sec.length;
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); for (const [r, x] of sec) pos.push(x, cy + r * s, cz + r * c); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const p = i * m + j; idx.push(p, p + m, p + 1, p + 1, p + m, p + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const guard = (R, hw, lip = .05) => [[R - lip, -hw], [R - .012, -hw * .96], [R, -hw * .6], [R + .004, 0], [R, hw * .6], [R - .012, hw * .96], [R - lip, hw]];
/** Open-topped basket made of 5 panels (wire texture). */
function gBasket(w, h, d, x, y, z) {
  const P = (a, b) => new THREE.PlaneGeometry(a, b);
  return [gT(P(w, h), x, y, z + d / 2), gT(P(w, h), x, y, z - d / 2), gT(P(d, h), x + w / 2, y, z, 0, Math.PI / 2), gT(P(d, h), x - w / 2, y, z, 0, Math.PI / 2), gT(P(w, d), x, y - h / 2, z, -Math.PI / 2)];
}

// ---------------------------------------------------------------- materials and textures (cached, shared)
const CACHE = {};
const cm = (key, make) => CACHE[key] || (CACHE[key] = make());
const lum = (c) => { const k = new THREE.Color(c); return .2126 * k.r + .7152 * k.g + .0722 * k.b; };
/** Glossy paint with a clear coat (glossy, not mirror-like). */
const paint = (c, ds = false) => cm('paint' + c + ds, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: .38, metalness: .3, clearcoat: 1, clearcoatRoughness: .1, side: ds ? THREE.DoubleSide : THREE.FrontSide }));
const DS = THREE.DoubleSide;
const MAKE = {
  rubber: () => mat('#18181a', { roughness: .92, side: DS }),
  dark: () => mat('#1b1c1f', { roughness: .62 }),
  darkD: () => mat('#1b1c1f', { roughness: .62, side: DS }),
  seat: () => mat('#1d1b1c', { roughness: .5 }),
  saddle: () => mat('#5a3b28', { roughness: .6 }),
  metal: () => mat('#c2c6ca', { roughness: .28, metalness: .92, side: DS }),
  alloy: () => mat('#c9ccd0', { roughness: .32, metalness: .85, side: DS }),
  steel: () => mat('#8e9296', { roughness: .45, metalness: .7, side: DS }),
  blackRim: () => mat('#2a2b2e', { roughness: .4, metalness: .7, side: DS }),
  engine: () => mat('#5c6064', { roughness: .5, metalness: .65 }),
  exhaust: () => mat('#3b3c3f', { roughness: .38, metalness: .8 }),
  glass: () => new THREE.MeshPhysicalMaterial({ color: '#1b2834', roughness: .07, metalness: .35, clearcoat: 1, clearcoatRoughness: .06, specularIntensity: .75, side: DS }),
  mirror: () => mat('#dfe6ea', { roughness: .04, metalness: 1 }),
  under: () => mat('#0e0e0f', { roughness: .95 }),
  trim: () => mat('#131416', { roughness: .5 }),
  chrome: () => mat('#d5d8da', { roughness: .18, metalness: 1 }),
  lensOff: () => mat('#f4f7f9', { roughness: .07, metalness: .92 }),
  lensOn: () => mat('#ffffff', { emissive: '#fff0c8', emissiveIntensity: 3.2, roughness: .2 }),
  tailOff: () => mat('#8c1117', { roughness: .18, metalness: .25 }),
  tailOn: () => mat('#ff3b3b', { emissive: '#ff1e1e', emissiveIntensity: 2.4, roughness: .3 }),
  amber: () => mat('#e98a17', { roughness: .22, metalness: .1 }),
  dash: () => mat('#0d1418', { roughness: .15, emissive: '#3fb6d9', emissiveIntensity: .35 }),
  liner: () => mat('#232426', { roughness: .9 }),
  wire: () => { const t = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#2b2d30'; g.lineWidth = 5; for (let i = 0; i <= 10; i++) { const p = Math.min(w - 3, Math.max(3, i * w / 10)); g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); } g.lineWidth = 12; g.strokeRect(0, 0, w, h); }); return texMat(t, { alphaTest: .5, side: DS, roughness: .5, metalness: .5 }); },
};
const M = (name) => cm('m:' + name, MAKE[name]);
const plateTex = (t, two) => cm('plate' + t + two, () => { const L = String(t).split(' ');
  return textTex(two && L.length > 1 ? [L[0], { t: L.slice(1).join(' ') }] : String(t), { w: two ? 256 : 512, h: two ? 168 : 132, bg: '#0b0b0c', color: '#f5f5f3', weight: 700, pad: two ? .1 : .2, radius: 12, border: '#55575a', borderW: 3, lineGap: .1, spacing: 2 }); });

// ---------------------------------------------------------------- car face textures (lamps, grille, intake) — u: 0 = inner end → 1 = outer corner, v: 0 = bottom → 1 = top
const TEX = {
  head: () => canvasTex(512, 192, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.beginPath(); g.moveTo(56, 20); g.lineTo(w - 44, 6); g.quadraticCurveTo(w - 4, 6, w - 6, 46); g.lineTo(w - 22, h - 44); g.quadraticCurveTo(w - 30, h - 8, w - 74, h - 8); g.lineTo(34, h - 22); g.quadraticCurveTo(6, h - 26, 12, h - 54); g.lineTo(26, 44); g.quadraticCurveTo(30, 22, 56, 20); g.closePath();
    g.fillStyle = '#0d0e10'; g.fill(); g.save(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#aab3ba'); gr.addColorStop(.45, '#eef2f5'); gr.addColorStop(1, '#8c959c'); g.fillStyle = gr; g.fillRect(18, 16, w - 36, h - 44);
    for (const [cx, r] of [[.3 * w, .31 * h], [.6 * w, .27 * h]]) { const cy = .46 * h;
      g.fillStyle = '#15171a'; g.beginPath(); g.arc(cx, cy, r + 9, 0, 7); g.fill(); g.fillStyle = '#d9dee2'; g.beginPath(); g.arc(cx, cy, r + 3, 0, 7); g.fill();
      const rg = g.createRadialGradient(cx - r * .3, cy - r * .35, r * .05, cx, cy, r); rg.addColorStop(0, '#ffffff'); rg.addColorStop(.35, '#cfd9e2'); rg.addColorStop(1, '#5f6b76'); g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
    g.fillStyle = '#f09a22'; g.beginPath(); g.roundRect(.76 * w, .2 * h, .18 * w, .4 * h, 14); g.fill(); g.fillStyle = '#f7c06a'; g.beginPath(); g.roundRect(.79 * w, .27 * h, .12 * w, .14 * h, 8); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(34, h - 44, w - 110, 13, 6); g.fill();
    g.restore(); g.lineWidth = 7; g.strokeStyle = '#08090a'; g.stroke(); }),
  tail: () => canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 30); g.fillStyle = '#5e060b'; g.fill(); g.save(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d21c24'); gr.addColorStop(.5, '#a80f17'); gr.addColorStop(1, '#7e0a10'); g.fillStyle = gr; g.fillRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#f0444a'; g.beginPath(); g.roundRect(34, 40, w - 68, h * .26, 18); g.fill();
    g.fillStyle = 'rgba(60,0,4,.35)'; for (let y = 22; y < h - 20; y += 9) g.fillRect(18, y, w - 36, 2);
    g.fillStyle = '#e9ecee'; g.beginPath(); g.roundRect(30, h * .62, w * .36, h * .24, 10); g.fill();
    g.fillStyle = '#ef9a25'; g.beginPath(); g.roundRect(w * .54, h * .62, w * .34, h * .24, 10); g.fill();
    g.restore(); g.lineWidth = 8; g.strokeStyle = '#2a0305'; g.stroke(); }),
  grille: () => canvasTex(512, 160, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, 10); g.lineTo(w - 34, h - 10); g.lineTo(34, h - 10); g.closePath(); g.fillStyle = '#08090a'; g.fill(); g.save(); g.clip();
    for (let y = 26; y < h - 14; y += 24) { g.fillStyle = '#34383c'; g.fillRect(0, y, w, 11); g.fillStyle = '#6d7379'; g.fillRect(0, y, w, 3); }
    g.fillStyle = '#08090a'; for (let x = 60; x < w; x += 64) g.fillRect(x, 0, 5, h);
    g.restore(); g.lineWidth = 9; g.strokeStyle = '#c4c9cd'; g.lineJoin = 'round'; g.stroke(); }),
  intake: () => canvasTex(512, 96, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.beginPath(); g.moveTo(6, 8); g.lineTo(w - 6, 8); g.lineTo(w - 40, h - 8); g.lineTo(40, h - 8); g.closePath(); g.fillStyle = '#0a0a0b'; g.fill(); g.save(); g.clip();
    g.strokeStyle = '#2b2e31'; g.lineWidth = 3; for (let y = 24; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 20; x < w; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (const cx of [62, w - 62]) { g.fillStyle = '#0a0a0b'; g.fillRect(cx - 44, 0, 88, h); g.fillStyle = '#b9bfc4'; g.beginPath(); g.arc(cx, h * .47, 27, 0, 7); g.fill(); const rg = g.createRadialGradient(cx - 8, h * .4, 2, cx, h * .47, 22); rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, '#8b97a1'); g.fillStyle = rg; g.beginPath(); g.arc(cx, h * .47, 21, 0, 7); g.fill(); }
    g.restore(); }),
  // 2019 Perodua Myvi Gen 3 (M800) Advance sleek angular LED headlamps, chrome wing grille, AV bumper intake & horizontal LED tail lamps
  myviHead: () => canvasTex(512, 192, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.beginPath(); g.moveTo(14, h * .34); g.lineTo(w - 58, 12); g.quadraticCurveTo(w - 10, 10, w - 12, 54); g.lineTo(w - 30, h - 34); g.quadraticCurveTo(w - 42, h - 8, w - 92, h - 10); g.lineTo(28, h - 18); g.quadraticCurveTo(6, h - 24, 14, h * .34); g.closePath();
    g.fillStyle = '#0b0c0f'; g.fill(); g.save(); g.clip();
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2a2f36'); bg.addColorStop(.5, '#464e58'); bg.addColorStop(1, '#15181d'); g.fillStyle = bg; g.fillRect(10, 10, w - 20, h - 20);
    // Sharp twin LED reflector chambers
    for (const [cx, cw] of [[.26 * w, .24 * w], [.55 * w, .22 * w]]) {
      g.fillStyle = '#d4dce3'; g.beginPath(); g.roundRect(cx - cw / 2, h * .24, cw, h * .44, 12); g.fill();
      const rg = g.createLinearGradient(cx, h * .24, cx, h * .68); rg.addColorStop(0, '#ffffff'); rg.addColorStop(.5, '#dbe6f0'); rg.addColorStop(1, '#7a8896'); g.fillStyle = rg;
      g.beginPath(); g.roundRect(cx - cw / 2 + 6, h * .28, cw - 12, h * .36, 9); g.fill();
    }
    // Outer amber corner signal
    g.fillStyle = '#ee921c'; g.beginPath(); g.roundRect(.76 * w, h * .22, .18 * w, h * .38, 12); g.fill();
    // Signature crisp white LED DRL light guide blade along bottom
    g.fillStyle = '#f5fbff'; g.beginPath(); g.moveTo(22, h - 34); g.lineTo(w - 56, h - 26); g.lineTo(w - 46, h - 14); g.lineTo(20, h - 22); g.closePath(); g.fill();
    g.restore(); g.lineWidth = 6; g.strokeStyle = '#07080a'; g.stroke(); }),
  myviTail: () => canvasTex(320, 224, (g, w, h) => { g.clearRect(0, 0, w, h);
    g.beginPath(); g.roundRect(8, 10, w - 16, h - 20, 24); g.fillStyle = '#480408'; g.fill(); g.save(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d91c26'); gr.addColorStop(.52, '#a30d15'); gr.addColorStop(1, '#68070c'); g.fillStyle = gr; g.fillRect(14, 14, w - 28, h - 28);
    // Iconic horizontal Gen 3 upper & outer L-shaped LED ruby signature bar
    g.fillStyle = '#ff434a'; g.beginPath(); g.roundRect(22, 26, w - 44, h * .22, 10); g.fill();
    g.beginPath(); g.roundRect(w - 54, 26, 32, h * .62, 10); g.fill();
    // Crisp clear reverse + amber turn lens strip along lower inner section
    g.fillStyle = '#eef3f7'; g.beginPath(); g.roundRect(24, h * .58, w * .44, h * .24, 9); g.fill();
    g.fillStyle = '#f29a24'; g.beginPath(); g.roundRect(24 + w * .47, h * .58, w * .24, h * .24, 9); g.fill();
    g.restore(); g.lineWidth = 7; g.strokeStyle = '#250204'; g.stroke(); }),
  myviGrille: () => canvasTex(512, 160, (g, w, h) => { g.clearRect(0, 0, w, h);
    // Bold 2019 Myvi Gen 3 black upper grille + sweeping top chrome bar + Perodua emblem
    g.beginPath(); g.moveTo(8, 14); g.lineTo(w - 8, 14); g.lineTo(w - 36, h - 12); g.lineTo(36, h - 12); g.closePath();
    g.fillStyle = '#0e0f12'; g.fill(); g.save(); g.clip();
    // Fine gloss black horizontal grille bars
    for (let y = 52; y < h - 12; y += 22) { g.fillStyle = '#25272b'; g.fillRect(0, y, w, 9); }
    // Iconic thick chrome wing bar along top linking the headlamps
    const cg = g.createLinearGradient(0, 12, 0, 50); cg.addColorStop(0, '#eef2f5'); cg.addColorStop(.5, '#c2c8ce'); cg.addColorStop(1, '#8c949c');
    g.fillStyle = cg; g.fillRect(0, 14, w, 30);
    g.restore();
    // Central Perodua chrome oval emblem
    const cx = w / 2, cy = h * .48;
    g.fillStyle = '#111216'; g.beginPath(); g.ellipse(cx, cy, 44, 28, 0, 0, 7); g.fill();
    g.strokeStyle = '#e4e8ec'; g.lineWidth = 7; g.beginPath(); g.ellipse(cx, cy, 42, 26, 0, 0, 7); g.stroke();
    g.strokeStyle = '#d9dfe5'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx - 24, cy - 8); g.lineTo(cx, cy + 12); g.lineTo(cx + 24, cy - 8); g.stroke(); }),
  myviIntake: () => canvasTex(512, 128, (g, w, h) => { g.clearRect(0, 0, w, h);
    // Wide trapezoidal 2019 Myvi 1.5 AV lower intake + black C-shaped fog lamp bezels
    g.beginPath(); g.moveTo(32, 10); g.lineTo(w - 32, 10); g.lineTo(w - 8, h - 8); g.lineTo(8, h - 8); g.closePath();
    g.fillStyle = '#0a0b0d'; g.fill(); g.save(); g.clip();
    g.strokeStyle = '#26292e'; g.lineWidth = 4;
    for (let y = 26; y < h - 8; y += 18) { g.beginPath(); g.moveTo(96, y); g.lineTo(w - 96, y); g.stroke(); }
    for (const cx of [54, w - 54]) {
      g.fillStyle = '#111317'; g.fillRect(cx - 46, 0, 92, h);
      // Chrome ring + bright round fog lamp inside AV bezel
      g.fillStyle = '#cdd3d8'; g.beginPath(); g.arc(cx, h * .52, 26, 0, 7); g.fill();
      const rg = g.createRadialGradient(cx - 6, h * .46, 2, cx, h * .52, 20); rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, '#8f9ba6');
      g.fillStyle = rg; g.beginPath(); g.arc(cx, h * .52, 20, 0, 7); g.fill();
    }
    g.restore(); }),
};
const T = (name) => cm('t:' + name, TEX[name]);
const lampMat = (name, on, col) => cm('lm:' + name + on, () => { const m = texMat(T(name), { roughness: .16, metalness: .25, alphaTest: .5 }); if (on) { m.emissive = new THREE.Color(col); m.emissiveMap = T(name); m.emissiveIntensity = name.toLowerCase().includes('tail') ? 2.2 : 2.6; } return m; });
/** Ribbon that hugs a body side-profile run (run = [[z, y] …] ordered bottom → top) between heights ya..yb and across x from xa to xb, lifted `off` off the surface.
 *  sign = +1 nose, −1 tail. uv: u = 0 at xa → 1 at xb, v = 0 at ya → 1 at yb. */
function gSkin(run, ya, yb, xa, xb, sign, off = .004) {
  const nx = Math.max(2, Math.min(48, Math.ceil(Math.abs(xb - xa) / .04)));        // much finer across the car than the body's own steps, so the ribbon never dips into the plan-rounded corners
  const at = (y) => { for (let i = 0; i < run.length - 1; i++) { const a = run[i], b = run[i + 1]; if (a[1] <= y && b[1] > y) return [i, a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])]; } return null; };
  const A = at(ya), B = at(yb); if (!A || !B || B[0] < A[0]) return null;
  let P = [[A[1], ya]]; for (let i = A[0] + 1; i <= B[0]; i++) P.push(run[i]); P.push([B[1], yb]);
  P = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-4);
  const m = P.length, len = [0]; for (let j = 1; j < m; j++) len.push(len[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]));
  const pos = [], uv = [], idx = [], fl = (xb > xa) === (sign > 0);
  for (let j = 0; j < m; j++) { const a = P[Math.max(0, j - 1)], b = P[Math.min(m - 1, j + 1)], tz = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tz, ty) || 1;
    for (let i = 0; i <= nx; i++) { pos.push(xa + (xb - xa) * i / nx, P[j][1] - sign * tz / tl * off, P[j][0] + sign * ty / tl * off); uv.push(i / nx, len[j] / len[m - 1]); } }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; if (fl) idx.push(p, p + 1, q, p + 1, q + 1, q); else idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- wheels (geometry cached per size; a wheel = 2 draw calls)
function alloyShape(R, n) {
  const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false);
  for (let k = 0; k < n; k++) {
    const c = k / n * Math.PI * 2 + .3, wo = Math.PI / n - .16 * 5 / n, wi = Math.max(.05, Math.PI / n - .36 * 5 / n), ro = R * .84, ri = R * .32, pts = [];
    for (let j = 0; j <= 6; j++) { const a = c - wo + 2 * wo * j / 6; pts.push(new THREE.Vector2(Math.cos(a) * ro, Math.sin(a) * ro)); }
    for (let j = 0; j <= 2; j++) { const a = c + wi - 2 * wi * j / 2; pts.push(new THREE.Vector2(Math.cos(a) * ri, Math.sin(a) * ri)); }
    s.holes.push(new THREE.Path().setFromPoints(pts));
  }
  return s;
}
/** kind: 'car' (alloy face on the +x side, closed behind) · 'steel' (plain steel disc, vans) · 'scoot' (small alloy, open, with brake disc) · 'spoke' (wire spokes). */
function wheelGeo(kind, r, hw, rimR, n = 5) {
  const sq = kind === 'car' || kind === 'steel';
  const key = ['wheel', kind, r, hw, rimR, n].join('|'); if (CACHE[key]) return CACHE[key];
  const V = (a, b) => new THREE.Vector2(a, b);
  const tyre = new THREE.LatheGeometry([V(rimR - .012, -hw * .78), V(rimR + .012, -hw), V(r - hw * (sq ? .34 : .5), -hw), V(r - hw * (sq ? .07 : .14), -hw * (sq ? .9 : .76)), V(r, -hw * (sq ? .68 : .36)), V(r, hw * (sq ? .68 : .36)), V(r - hw * (sq ? .07 : .14), hw * (sq ? .9 : .76)), V(r - hw * (sq ? .34 : .5), hw), V(rimR + .012, hw), V(rimR - .012, hw * .78)], 36);
  tyre.rotateZ(Math.PI / 2);
  const face = (depth, x) => { const g = new THREE.ExtrudeGeometry(alloyShape(rimR, n), { depth, bevelEnabled: false, curveSegments: 28 }); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return g; };
  const barrel = (len, x, rr = rimR) => gT(new THREE.CylinderGeometry(rr, rr * .97, len, 32, 1, true), x, 0, 0, 0, 0, Math.PI / 2);
  let tyreParts = [tyre], rim = [];
  if (kind === 'car') { tyreParts.push(gCylX(rimR, .012, hw - .09, 0, 0, 28)); rim = [face(.022, hw - .052), barrel(.06, hw - .04), gCylX(rimR * .17, .03, hw - .028, 0, 0, 14), gCylX(rimR * .62, .008, hw - .075, 0, 0, 24)]; }
  else if (kind === 'steel') { tyreParts.push(gCylX(rimR, .012, hw - .09, 0, 0, 28)); rim = [gCylX(rimR * .96, .02, hw - .05, 0, 0, 28, rimR * .8), barrel(.06, hw - .04), gCylX(rimR * .3, .035, hw - .035, 0, 0, 14)]; for (let k = 0; k < 8; k++) rim.push(gCylX(rimR * .07, .03, hw - .04, Math.sin(k * Math.PI / 4) * rimR * .6, Math.cos(k * Math.PI / 4) * rimR * .6, 8)); }
  else if (kind === 'scoot') rim = [face(.02, -.01), barrel(hw * 1.6, 0), gCylX(.034, hw * 2 + .03, 0, 0, 0, 12), gCylX(rimR * .68, .004, hw * .95, 0, 0, 24), gCylX(rimR * .3, .02, hw * .8, 0, 0, 12)];
  else { // wire spokes
    rim = [barrel(hw * 1.7, 0, rimR), barrel(hw * 1.7, 0, rimR - .014), gCylX(.022, .11, 0, 0, 0, 10), gCylX(.05, .012, .036, 0, 0, 14), gCylX(.05, .012, -.036, 0, 0, 14), gCylX(n > 30 ? .03 : .07, .03, n > 30 ? 0 : .045, 0, 0, 16)];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, side = i % 2 ? 1 : -1, a2 = a + (i % 4 < 2 ? .5 : -.5); rim.push(gTube([side * .036, Math.sin(a2) * .045, Math.cos(a2) * .045], [0, Math.sin(a) * (rimR - .008), Math.cos(a) * (rimR - .008)], .0024, 4)); }
  }
  return (CACHE[key] = { tyre: mergeGeometries(tyreParts.map(prep)), rim: mergeGeometries(rim.map(prep)) });
}
function wheel(parent, wg, x, y, z, rimMat, ry = 0) {
  const w = new THREE.Group(); w.position.set(x, y, z); w.rotation.y = ry; parent.add(w);
  const spin = new THREE.Group(); w.add(spin);
  put(spin, M('rubber'), [wg.tyre]); put(spin, rimMat, [wg.rim]);
  w.userData.spin = spin; w.userData.baseRy = ry;
  return w;
}
/** Group whose children are in vehicle coordinates but turn about a raked steering axis through (pivotY, pivotZ). */
function steerRig(parent, pivotY, pivotZ, rake, steer) {
  const g1 = new THREE.Group(); g1.position.set(0, pivotY, pivotZ); g1.rotation.x = -rake; parent.add(g1);
  const gs = new THREE.Group(); gs.rotation.y = steer; g1.add(gs);
  const gu = new THREE.Group(); gu.rotation.x = rake; gs.add(gu);
  const ga = new THREE.Group(); ga.position.set(0, -pivotY, -pivotZ); gu.add(ga);
  ga.userData.steerPivot = gs;
  return ga;
}
const leanAnchors = (A, lean) => { if (!lean) return A; const s = Math.sin(lean), c = Math.cos(lean), out = {};
  for (const [k, v] of Object.entries(A)) out[k] = Array.isArray(v) ? [v[0] * c + v[1] * s, v[1] * c - v[0] * s, v[2]] : v; return out; };
function mirrors(metalParts, darkParts, glassParts, half, y0, z0, top = .25) {
  for (const s of [-1, 1]) { const hx = s * (half + .085), hy = y0 + top, hz = z0 - .03;
    metalParts.push(...gPath([[s * half, y0, z0], [s * (half + .03), y0 + top * .45, z0 - .01], [hx, hy - .02, hz]], .006, 6));
    darkParts.push(gSph(.05, hx, hy, hz, 1.15, .68, .3)); glassParts.push(gSph(.043, hx, hy, hz - .011, 1.15, .66, .16)); }
}

// ---------------------------------------------------------------- delivery scooter (hero object)
/** Modern step-through delivery scooter with rear rack and top box. See lib/API-vehicles.md. */
export function deliveryScooter(opts = {}) {
  const o = { color: '#f3f0e8', stand: 'side', headlight: false, light: false, steer: 0, box: {}, plate: 'BQA 2026', dynamic: false, ...opts };
  const g = root(o), lean = o.stand === 'side' ? .12 : 0, b = new THREE.Group(); b.rotation.z = -lean; g.add(b);
  const P = paint(o.color), PD = paint(o.color, true), body = [], dark = [], metal = [], engine = [], amber = [];
  const FA = [.24, .68], RA = [.24, -.62];                                   // axles [y, z]
  const wg = wheelGeo('scoot', .24, .056, .158, 5);
  const rearWheel = wheel(b, wg, 0, RA[0], RA[1], M('alloy'));
  // front apron + leg shield (fixed to the frame), plan-curved nose
  const apron = slab(outline([[.24, .21, .02], [.34, .21, .06], [.415, .33, .1], [.47, .5, .08], [.575, .63, .07], [.53, .82, .1], [.47, .95, .05], [.37, .95, .04], [.335, .8, .1], [.27, .42, .1], [.24, .32]]), .42, { bevel: .035, bevelT: .05, steps: 6, seg: 3 });
  const noseZ = (x, z) => z - sm(.36, .5, z) * .1 * (x / .21) ** 2;
  body.push(crease(warp(apron, (v) => { v.z = noseZ(v.x, v.z); })));
  dark.push(gBox(.33, .46, .02, 0, .6, .3, .008, [.15]), gBox(.12, .1, .03, 0, .52, .285, .012, [.15]));         // inner leg shield panel + glove pocket
  const lampG = (r, sy, sz, dz) => { const q = new THREE.SphereGeometry(r, 20, 12); q.scale(1.3, sy, sz); q.rotateX(-.23); q.translate(0, .725, .5535 + dz); return warp(q, (v) => { v.z -= .1 * (v.x / .21) ** 2; }); };   // sits ON the apron: tilted with it, wrapped round its plan curve
  dark.push(lampG(.082, .84, .26, 0), gBox(.1, .035, .02, 0, .615, .565, .008, [.6]));                                                           // headlamp bezel + horn slot
  for (const s of [-1, 1]) amber.push(gSph(.03, s * .135, .695, noseZ(.135, .56) - .012, 1.35, .7, .5));
  // foot board
  body.push(gBox(.4, .09, .5, 0, .25, .05, .035)); dark.push(gBox(.3, .012, .42, 0, .294, .05, .004), gBox(.28, .07, .5, 0, .185, .03, .02));
  // under-seat body and tail
  const rear = slab(outline([[-.13, .21], [-.36, .23, .08], [-.42, .47, .1], [-.62, .535, .2], [-.84, .6, .08], [-.94, .76, .04], [-.86, .8, .05], [-.5, .74, .1], [-.1, .705, .05], [-.035, .6, .08], [-.13, .3]]), .36, { bevel: .04, bevelT: .06, steps: 8, seg: 3 });
  body.push(crease(warp(rear, (v) => { v.x *= (1 - .5 * sm(-.55, -.94, v.z)) * (1 - .12 * sm(-.2, -.03, v.z)); })));
  const seat = slab(outline([[-.01, .705, .03], [0, .75, .04], [-.1, .778, .08], [-.4, .782, .06], [-.5, .84, .06], [-.8, .85, .05], [-.875, .82, .04], [-.86, .775, .03], [-.5, .72], [-.1, .69]]), .31, { bevel: .035, bevelT: .045, steps: 6, seg: 3 });
  put(b, M('seat'), [crease(warp(seat, (v) => { v.x *= (1 - .32 * sm(-.16, 0, v.z)) * (1 - .22 * sm(-.7, -.875, v.z)); }))]);
  // tail lamp, rear indicators, mudguard, plate
  const tailMat = o.dynamic ? M('tailOn').clone() : M(o.headlight ? 'tailOn' : 'tailOff');
  const headMat = o.dynamic ? M('lensOn').clone() : M(o.headlight ? 'lensOn' : 'lensOff');
  if (o.dynamic && !o.headlight) {
    tailMat.emissiveIntensity = 0;
    headMat.emissiveIntensity = 0;
  }
  put(b, tailMat, [gBox(.15, .05, .05, 0, .735, -.925, .018)], false);
  for (const s of [-1, 1]) amber.push(gSph(.028, s * .1, .695, -.9, 1.2, .7, .9));
  put(b, M('darkD'), [gArc(guard(.272, .07), RA[0], RA[1], 1.85, 2.65), gBox(.09, .16, .02, 0, .6, -.93, .006, [-.2])]);
  if (o.plate) panel(plateTex(o.plate, true), .2, .13, { parent: b, x: 0, y: .535, z: -.958, ry: Math.PI, rx: .2, depth: .008, edge: '#111' });
  // engine / transmission (left), swing arm + exhaust (right), rear shock
  engine.push(gBox(.09, .17, .5, .115, .27, -.42, .04), gCylX(.1, .03, .168, .27, -.3, 18), gCylX(.065, .03, .168, .25, -.61, 14), gBox(.04, .06, .42, -.1, .24, -.44, .02), gBox(.2, .16, .22, 0, .3, -.27, .04));
  put(b, M('exhaust'), [gTube([-.17, .29, -.38], [-.175, .35, -.8], .055, 14), gTube([-.175, .35, -.8], [-.176, .355, -.83], .03, 10), gTube([-.1, .24, -.2], [-.17, .29, -.38], .02, 8), gBox(.02, .07, .26, -.228, .325, -.6, .008, [-.14])]);
  metal.push(gTube([.13, .27, -.66], [.13, .56, -.6], .013), ...[0, 1, 2, 3, 4, 5].map(i => gTube([.13, .33 + i * .035, -.648 + i * .007], [.13, .345 + i * .035, -.645 + i * .007], .03, 10)));
  // rack + stand
  const rack = o.box || o.rack !== false;
  if (rack) { metal.push(gBox(.3, .014, .34, 0, .868, -.72, .005)); for (const s of [-1, 1]) metal.push(...gPath([[s * .16, .79, -.56], [s * .17, .862, -.66], [s * .17, .862, -.9], [s * .1, .77, -.92]], .011, 8)); }
  let kickstand = null;
  if (o.dynamic) {
    kickstand = put(b, M('metal'), [gTube([.12, .2, -.06], [.305, .045, -.15], .011), gBox(.055, .012, .035, .31, .04, -.15, .004)]);
    if (kickstand) kickstand.visible = o.stand === 'side';
  } else if (o.stand === 'side') metal.push(gTube([.12, .2, -.06], [.305, .045, -.15], .011), gBox(.055, .012, .035, .31, .04, -.15, .004));
  else if (o.stand === 'centre') { for (const s of [-1, 1]) metal.push(gTube([s * .09, .19, -.3], [s * .15, .012, -.37], .012)); metal.push(gTube([-.16, .012, -.37], [.16, .012, -.37], .012)); }
  else metal.push(gTube([.13, .17, -.06], [.15, .19, -.34], .011));
  // steering group: wheel, fork, mudguard, handlebar, cowl, dash, mirrors
  const st = steerRig(b, .62, .5438, .297, o.steer || 0), sPaint = [], sDark = [], sMetal = [], sGlass = [];
  const frontWheel = wheel(st, wg, 0, FA[0], FA[1], M('alloy'));
  for (const s of [-1, 1]) { sMetal.push(gTube([s * .078, .24, .68], [s * .078, .6, .57], .017, 10)); sDark.push(gTube([s * .078, .22, .686], [s * .078, .4, .631], .026, 10)); }
  put(st, PD, [gArc(guard(.274, .072), FA[0], FA[1], .3, 2.45)]);
  sDark.push(gTube([0, .9, .458], [0, 1, .4277], .04, 12));
  sPaint.push(gBox(.34, .1, .16, 0, 1.005, .435, .045));
  sDark.push(gBox(.2, .03, .1, 0, 1.052, .415, .012, [-.35]));
  put(st, M('dash'), [gBox(.13, .008, .06, 0, 1.068, .41, 0, [-.35])], false);
  sMetal.push(gCylX(.011, .7, 0, 1.02, .42, 10));
  for (const s of [-1, 1]) { sDark.push(gCylX(.018, .125, s * .28, 1.02, .42, 12), gBox(.05, .045, .05, s * .19, 1.02, .42, .012), gCylX(.02, .012, s * .348, 1.02, .42, 12)); sMetal.push(gTube([s * .2, 1.028, .452], [s * .335, 1.022, .472], .006, 6)); }
  mirrors(sDark, sDark, sGlass, .2, 1.04, .43, .17);
  put(st, P, sPaint); put(st, M('dark'), sDark); put(st, M('metal'), sMetal); put(st, M('mirror'), sGlass, false);
  // head lamp (in the apron)
  put(b, headMat, [lampG(.067, .8, .3, .007)], false);
  if (o.light) { const L = new THREE.SpotLight('#fff0cf', 40, 16, .5, .6, 1.4); L.position.set(0, .73, .6); L.target.position.set(0, 0, 6); b.add(L, L.target); }
  put(b, P, body); put(b, M('dark'), dark); put(b, M('metal'), metal); put(b, M('engine'), engine); put(b, M('amber'), amber, false);
  // delivery top box
  const A = { seat: [0, .78, -.25], grips: [0, 1.02, .42], feet: [0, .3, .1], boxTop: [0, .882, -.72], lamp: [0, .73, .57] };
  if (o.box) {
    const bx = { color: PLUM, label: 'logo', ...(o.box === true ? {} : o.box) }, bg = new THREE.Group(); bg.position.set(0, .876, -.72); b.add(bg);
    const bm = cm('boxm' + bx.color, () => mat(bx.color, { roughness: .55 })), lid = cm('boxl' + bx.color, () => mat(shade(bx.color, -.05), { roughness: .45 }));
    put(bg, bm, [gBox(.45, .35, .45, 0, .175, 0, .035)]); put(bg, lid, [gBox(.465, .11, .465, 0, .395, 0, .035)]);
    put(bg, M('dark'), [gBox(.456, .012, .456, 0, .338, 0), gBox(.07, .05, .012, 0, .345, .232, .005), gBox(.07, .02, .02, -.12, .34, -.232), gBox(.07, .02, .02, .12, .34, -.232)]);
    put(bg, cm('refl', () => mat('#d9d9d2', { roughness: .35, metalness: .3 })), [gBox(.3, .03, .004, 0, .055, -.226)], false);
    if (bx.label && bx.label !== 'none') {
      const t = cm('boxt' + bx.label + bx.color, () => boxLabelTex(bx.label, bx.color)), lm = texMat(t, { roughness: .5 }), Pn = () => new THREE.PlaneGeometry(.3, .25);
      put(bg, lm, [gT(Pn(), .2262, .185, 0, 0, Math.PI / 2), gT(Pn(), -.2262, .185, 0, 0, -Math.PI / 2), gT(Pn(), 0, .2, -.2262, 0, Math.PI)], false);
    }
    A.boxTop = [0, 1.33, -.72];
  }
  g.userData.size = { w: .7, h: o.box ? 1.33 : 1.24, d: 1.92 };
  g.userData.anchors = { ...leanAnchors(A, lean), gripHalf: .28 };
  g.userData.lean = lean;
  g.userData.scooter = {
    body: b,
    steerPivot: st.userData.steerPivot,
    frontWheel,
    rearWheel,
    wheelRadius: 0.24,
    kickstand,
    headMat,
    tailMat,
    setKickstand(down) {
      if (kickstand) kickstand.visible = Boolean(down);
    },
    setLights(on, night = false) {
      headMat.emissiveIntensity = on ? (night ? 4.0 : 2.2) : 0;
      tailMat.emissiveIntensity = on ? (night ? 2.8 : 1.4) : 0;
    },
  };
  return g;
}
function boxLabelTex(kind, color) {
  const light = lum(color) > .45, ink = light ? PLUM : CREAM;
  return canvasTex(600, 500, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const wm = light ? ASSETS.wordmark : ASSETS.wordmarkLight;
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'rider') {
      g.font = `700 150px ${FONT_SANS}`; try { g.letterSpacing = '14px'; } catch (e) {} g.fillText('RIDER', w / 2 + 7, h * .34);
      g.fillRect(w * .2, h * .56, w * .6, 5);
      try { g.letterSpacing = '5px'; } catch (e) {} g.font = `500 34px ${FONT_SANS}`; g.fillText('DELIVERY', w / 2, h * .66);
      try { g.letterSpacing = '0px'; } catch (e) {}
      if (wm) { const ww = w * .5, wh = ww * wm.naturalHeight / wm.naturalWidth; g.drawImage(wm, (w - ww) / 2, h * .74, ww, wh); }
    } else {
      const bd = ASSETS.logoBadge; if (bd) { const s = h * .56; g.drawImage(bd, (w - s) / 2, h * .04, s, s); }
      if (wm) { const ww = w * .82, wh = ww * wm.naturalHeight / wm.naturalWidth; g.drawImage(wm, (w - ww) / 2, h * .64, ww, wh); }
      else { g.font = `600 70px ${FONT_SANS}`; g.fillText('Ayasha Blooms', w / 2, h * .78); }
    }
  });
}

// ---------------------------------------------------------------- kapcai (underbone motorcycle)
/** Small underbone motorcycle ("kapcai") with thin spoked 17-inch wheels and an optional front basket. */
export function kapcai(opts = {}) {
  const o = { color: '#b3202a', shield: '#f1f1ec', stand: 'side', basket: true, headlight: false, steer: 0, plate: 'BPK 713', dynamic: false, ...opts };
  const g = root(o), lean = o.stand === 'side' ? .13 : 0, b = new THREE.Group(); b.rotation.z = -lean; g.add(b);
  const P = paint(o.color), body = [], dark = [], metal = [], engine = [], amber = [];
  const FA = [.285, .63], RA = [.285, -.6], wg = wheelGeo('spoke', .285, .037, .228, 28);
  const rearWheel = wheel(b, wg, 0, RA[0], RA[1], M('metal'));
  // underbone body cover: head stock → low step-through → under seat → tail
  const cov = slab(outline([[.34, .86, .03], [.37, .7, .04], [.24, .46, .06], [.04, .38, .08], [-.12, .4, .05], [-.22, .5, .08], [-.6, .55, .06], [-.9, .66, .03], [-.96, .76, .03], [-.8, .745, .04], [-.1, .71, .05], [.03, .58, .1], [.22, .76, .1]]), .17, { bevel: .03, bevelT: .04, steps: 10, seg: 3 });
  body.push(crease(warp(cov, (v) => { v.x *= (1 + .55 * sm(-.05, -.3, v.z)) * (1 - .45 * sm(-.75, -.96, v.z)); })));
  // leg shield (two swept-back wings)
  const sh = slab(outline([[.3, .34, .03], [.4, .42, .05], [.43, .7, .06], [.375, .88, .03], [.335, .88, .02], [.37, .7, .05], [.35, .46, .04], [.27, .37, .02]]), .46, { bevel: .012, bevelT: .02, steps: 10, seg: 2 });
  put(b, paint(o.shield), [crease(warp(sh, (v) => { v.z -= .13 * (v.x / .23) ** 2; }))]);
  const seat = slab(outline([[.03, .69, .02], [.02, .745, .04], [-.1, .762, .05], [-.72, .775, .04], [-.8, .75, .03], [-.78, .715], [-.1, .69]]), .27, { bevel: .03, bevelT: .04, steps: 6, seg: 3 });
  put(b, M('seat'), [crease(warp(seat, (v) => { v.x *= 1 - .3 * sm(-.12, .03, v.z); }))]);
  // engine (horizontal cylinder), covers, chain case, swing arm, foot pegs
  engine.push(gBox(.2, .19, .26, 0, .31, .0, .04), gCylX(.088, .25, 0, .3, -.03, 18), gTube([0, .33, .1], [0, .35, .3], .055, 14, .06));
  for (let i = 0; i < 4; i++) engine.push(gTube([0, .336 + i * .004, .15 + i * .04], [0, .337 + i * .004, .158 + i * .04], .075, 14));
  dark.push(gBox(.035, .1, .58, .09, .3, -.33, .03), gBox(.03, .05, .5, -.09, .285, -.36, .012), gTube([-.25, .3, -.02], [.25, .3, -.02], .013), gBox(.06, .02, .05, .24, .3, -.02, .006), gBox(.06, .02, .05, -.24, .3, -.02, .006));
  for (const s of [-1, 1]) { metal.push(gTube([s * .1, .3, -.6], [s * .105, .65, -.5], .012)); for (let i = 0; i < 7; i++) metal.push(gTube([s * .101, .38 + i * .034, -.577 + i * .0097], [s * .101, .394 + i * .034, -.573 + i * .0097], .027, 10)); }
  metal.push(gTube([-.13, .27, -.22], [-.145, .37, -.86], .042, 14, .05), gTube([-.06, .3, .22], [-.13, .25, -.22], .017), gTube([-.145, .37, -.86], [-.146, .374, -.885], .024, 10));
  // tail: grab rail, lamp, mudguard, plate
  metal.push(...gPath([[.11, .74, -.66], [.125, .805, -.93], [-.125, .805, -.93], [-.11, .74, -.66]], .011, 8));
  const tailMat = o.dynamic ? M('tailOn').clone() : M(o.headlight ? 'tailOn' : 'tailOff');
  const headMat = o.dynamic ? M('lensOn').clone() : M(o.headlight ? 'lensOn' : 'lensOff');
  if (o.dynamic && !o.headlight) {
    tailMat.emissiveIntensity = 0;
    headMat.emissiveIntensity = 0;
  }
  put(b, tailMat, [gBox(.12, .055, .04, 0, .715, -.965, .015)], false);
  const sigLMat = o.dynamic ? M('amber').clone() : M('amber');
  const sigRMat = o.dynamic ? M('amber').clone() : M('amber');
  if (o.dynamic) {
    sigLMat.emissive = new THREE.Color('#ff9800');
    sigLMat.emissiveIntensity = 0;
    sigRMat.emissive = new THREE.Color('#ff9800');
    sigRMat.emissiveIntensity = 0;
    put(b, sigLMat, [gSph(.026, .1, .69, -.93, 1.2, .75, .9)], false);
    put(b, sigRMat, [gSph(.026, -.1, .69, -.93, 1.2, .75, .9)], false);
  } else {
    for (const s of [-1, 1]) amber.push(gSph(.026, s * .1, .69, -.93, 1.2, .75, .9));
  }
  put(b, M('darkD'), [gArc(guard(.318, .052, .04), RA[0], RA[1], 1.75, 2.75), gBox(.08, .15, .016, 0, .6, -.955, .005, [-.15])]);
  if (o.plate) panel(plateTex(o.plate, true), .2, .13, { parent: b, x: 0, y: .545, z: -.975, ry: Math.PI, rx: .15, depth: .008, edge: '#111' });
  let kickstand = null;
  if (o.dynamic) {
    kickstand = put(b, M('metal'), [gTube([.1, .25, -.1], [.3, .045, -.2], .011), gBox(.05, .012, .035, .305, .04, -.2, .004)]);
    if (kickstand) kickstand.visible = o.stand === 'side';
  } else if (o.stand === 'side') {
    metal.push(gTube([.1, .25, -.1], [.3, .045, -.2], .011), gBox(.05, .012, .035, .305, .04, -.2, .004));
  } else if (o.stand === 'centre') {
    for (const s of [-1, 1]) metal.push(gTube([s * .09, .22, -.2], [s * .15, .012, -.28], .012)); metal.push(gTube([-.16, .012, -.28], [.16, .012, -.28], .012));
  }
  // steering group
  const st = steerRig(b, .66, .443, .42, o.steer || 0), sPaint = [], sDark = [], sMetal = [], sGlass = [];
  const frontWheel = wheel(st, wg, 0, FA[0], FA[1], M('metal'));
  for (const s of [-1, 1]) { sMetal.push(gTube([s * .072, .285, .63], [s * .072, .74, .427], .016, 10)); sDark.push(gTube([s * .072, .27, .637], [s * .072, .46, .552], .024, 10)); }
  put(st, paint(o.color, true), [gArc(guard(.318, .05, .035), FA[0], FA[1], .45, 2.35)]);
  sPaint.push(gBox(.27, .15, .17, 0, .93, .335, .055)); sDark.push(gSph(.08, 0, .925, .405, 1, 1, .4), gBox(.15, .03, .09, 0, 1.0, .31, .01, [-.3]));
  put(st, headMat, [gSph(.068, 0, .925, .414, 1, 1, .45)], false);
  if (o.dynamic) {
    put(st, sigLMat, [gSph(.027, .165, .93, .37, 1.3, .8, .7)], false);
    put(st, sigRMat, [gSph(.027, -.165, .93, .37, 1.3, .8, .7)], false);
  } else {
    put(st, M('amber'), [gSph(.027, .165, .93, .37, 1.3, .8, .7), gSph(.027, -.165, .93, .37, 1.3, .8, .7)], false);
  }
  sMetal.push(gCylX(.011, .68, 0, .985, .3, 10));
  for (const s of [-1, 1]) { sDark.push(gCylX(.018, .12, s * .27, .985, .3, 12), gBox(.045, .04, .045, s * .185, .985, .3, .01)); sMetal.push(gTube([s * .2, .992, .33], [s * .325, .988, .35], .006, 6)); }
  mirrors(sMetal, sDark, sGlass, .19, 1.0, .31, .17);
  put(st, P, sPaint); put(st, M('dark'), sDark); put(st, M('metal'), sMetal); put(st, M('mirror'), sGlass, false);
  if (o.basket) { put(b, M('wire'), gBasket(.32, .2, .22, 0, .78, .575), false); metal.push(...gPath([[.16, .88, .465], [.16, .88, .685], [-.16, .88, .685], [-.16, .88, .465], [.16, .88, .465]], .006, 6), gTube([.1, .68, .5], [.06, .6, .42], .008), gTube([-.1, .68, .5], [-.06, .6, .42], .008)); }
  let basketHelmet = null;
  let beam = null;
  if (o.dynamic) {
    if (o.basket) {
      basketHelmet = new THREE.Group();
      basketHelmet.position.set(0, .855, .575);
      basketHelmet.rotation.set(.18, .22, -.12);
      const hShell = new THREE.Mesh(new THREE.SphereGeometry(.108, 16, 12), paint(o.helmetColor || '#26262a'));
      hShell.scale.set(1, .94, 1.08);
      hShell.castShadow = true;
      basketHelmet.add(hShell);
      const hVisor = new THREE.Mesh(new THREE.CylinderGeometry(.11, .112, .055, 16, 1, true, -Math.PI * .38, Math.PI * .76), M('glass'));
      hVisor.position.set(0, -.01, .01);
      basketHelmet.add(hVisor);
      basketHelmet.visible = false;
      b.add(basketHelmet);
    }
    const bTex = cm('headlightBeamTex', () => canvasTex(128, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const gr = c.createRadialGradient(w / 2, h * 0.96, 4, w / 2, h * 0.48, h * 0.56);
      gr.addColorStop(0, 'rgba(255, 242, 200, 0.52)');
      gr.addColorStop(0.45, 'rgba(255, 232, 175, 0.22)');
      gr.addColorStop(1, 'rgba(255, 224, 150, 0)');
      c.fillStyle = gr;
      c.beginPath();
      c.moveTo(w * 0.36, h);
      c.lineTo(w * 0.64, h);
      c.lineTo(w, 0);
      c.lineTo(0, 0);
      c.closePath();
      c.fill();
    }));
    const bMat = cm('motoBeamMat', () => new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.72 }));
    beam = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.6), bMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.04, 2.35);
    beam.visible = false;
    g.add(beam);
  }
  put(b, P, body); put(b, M('dark'), dark); put(b, M('metal'), metal); put(b, M('engine'), engine); put(b, M('amber'), amber, false);
  g.userData.size = { w: .7, h: 1.2, d: 1.9 };
  g.userData.anchors = { ...leanAnchors({ seat: [0, .765, -.25], grips: [0, .985, .3], feet: [0, .3, -.02], basket: [0, .69, .575], pillion: [0, .775, -.6] }, lean), gripHalf: .27 };
  g.userData.lean = lean;
  g.userData.moto = {
    body: b,
    steerPivot: st.userData.steerPivot,
    frontWheel,
    rearWheel,
    wheelRadius: 0.285,
    kickstand,
    basketHelmet,
    beam,
    headMat,
    tailMat,
    setLights(on, night = false, ext = null) {
      headMat.emissiveIntensity = on ? (night ? 4.2 : 2.6) : 0;
      tailMat.emissiveIntensity = on ? (night ? 3.0 : 1.6) : 0;
      if (beam) beam.visible = Boolean(on && night);
      if (o.dynamic) {
        const sig = ext?.signal || 'none';
        const blink = ext?.blinkOn ?? false;
        sigLMat.emissiveIntensity = blink && (sig === 'left' || sig === 'hazard') ? 3.6 : 0;
        sigRMat.emissiveIntensity = blink && (sig === 'right' || sig === 'hazard') ? 3.6 : 0;
      }
    },
  };
  return g;
}

// ---------------------------------------------------------------- bicycle
/** City bicycle (step-through frame, mudguards, rear rack, chain guard, optional front basket). Leans on its kickstand by default. */
export function bicycle(opts = {}) {
  const o = { color: '#2f6f73', basket: true, stand: true, steer: 0, ...opts };
  const g = root(o), lean = o.stand ? .1 : 0, b = new THREE.Group(); b.rotation.z = -lean; g.add(b);
  const frame = [], metal = [], dark = [], FA = [.335, .52], RA = [.335, -.52], wg = wheelGeo('spoke', .335, .019, .305, 32);
  wheel(b, wg, 0, RA[0], RA[1], M('metal'));
  const BB = [0, .29, -.06], ST = [0, .78, -.2], HB = [0, .76, .385], HT = [0, .9, .334];
  frame.push(gTube(BB, ST, .017), gTube(HB, HT, .02), gTube([0, .78, .378], BB, .019), gTube([0, .86, .349], [0, .5, -.12], .015));
  for (const s of [-1, 1]) frame.push(gTube([s * .03, .29, -.08], [s * .055, .335, -.52], .01), gTube([s * .02, .74, -.19], [s * .055, .335, -.52], .008));
  metal.push(gTube(ST, [0, .9, -.234], .012), gCylX(.02, .1, 0, .29, -.06, 10), gCylX(.095, .005, -.05, .29, -.06, 24), gTube([-.06, .29, -.06], [-.07, .14, -.02], .008), gTube([.06, .29, -.06], [.07, .44, -.1], .008));
  dark.push(gBox(.09, .02, .06, -.12, .14, -.02, .006), gBox(.09, .02, .06, .12, .44, -.1, .006), gBox(.014, .1, .46, -.062, .34, -.28, .006));
  put(b, M('saddle'), [gBox(.17, .055, .26, 0, .925, -.235, .025), gBox(.07, .04, .1, 0, .925, -.1, .018)]);
  put(b, M('darkD'), [gArc(guard(.362, .03, .025), RA[0], RA[1], .9, 3.0, 20)]);
  // rear rack + stand
  metal.push(gBox(.13, .012, .36, 0, .72, -.56, .004)); for (const s of [-1, 1]) metal.push(gTube([s * .06, .715, -.7], [s * .06, .335, -.52], .006), gTube([s * .06, .715, -.4], [s * .02, .7, -.21], .006));
  if (o.stand) metal.push(gTube([.03, .28, -.2], [.2, .025, -.3], .009));
  // steering group: fork, wheel, mudguard, stem, bars, basket
  const st = steerRig(b, .83, .36, .35, o.steer || 0), sFrame = [], sMetal = [], sDark = [];
  wheel(st, wg, 0, FA[0], FA[1], M('metal'));
  for (const s of [-1, 1]) sFrame.push(gTube([s * .055, .335, .52], [s * .04, .74, .392], .011));
  sFrame.push(gBox(.11, .03, .04, 0, .745, .39, .01));
  put(st, M('darkD'), [gArc(guard(.362, .03, .025), FA[0], FA[1], .55, 2.5, 18)]);
  sMetal.push(gTube(HT, [0, 1.0, .298], .012), gTube([0, 1.0, .298], [0, 1.02, .36], .012), ...gPath([[-.27, 1.03, .2], [-.2, 1.03, .34], [0, 1.02, .37], [.2, 1.03, .34], [.27, 1.03, .2]], .011, 8), gSph(.03, .08, 1.06, .34, 1, .8, 1, 10));
  for (const s of [-1, 1]) sDark.push(gTube([s * .27, 1.03, .2], [s * .28, 1.03, .1], .016, 10));
  if (o.basket) { put(st, M('wire'), gBasket(.34, .22, .26, 0, .98, .56), false); sMetal.push(...gPath([[.17, 1.09, .43], [.17, 1.09, .69], [-.17, 1.09, .69], [-.17, 1.09, .43], [.17, 1.09, .43]], .006, 6), gTube([0, .88, .5], [0, .78, .4], .007)); }
  put(st, paint(o.color), sFrame); put(st, M('metal'), sMetal); put(st, M('dark'), sDark);
  put(b, paint(o.color), frame); put(b, M('metal'), metal); put(b, M('dark'), dark);
  g.userData.size = { w: .58, h: o.basket ? 1.1 : 1.06, d: 1.72 };
  g.userData.anchors = { ...leanAnchors({ seat: [0, .955, -.235], grips: [0, 1.03, .15], feet: [0, .29, -.06], basket: [0, .88, .56], rack: [0, .726, -.56] }, lean), gripHalf: .275 };
  g.userData.lean = lean;
  return g;
}

// ---------------------------------------------------------------- helmet
/** Loose open-face helmet. Origin = centre of its bottom rim (put it on a seat, a counter or a shelf). */
export function helmet(opts = {}) {
  const o = { color: PLUM, visor: true, ...opts }, g = root(o), R = .135, cy = .092;
  const S = (r, ps, pl, ts, tl) => { const s = new THREE.SphereGeometry(r, 24, 12, ps, pl, ts, tl); s.scale(1, .97, 1.12); s.translate(0, cy, -.005); return s; };
  put(g, paint(o.color, true), [S(R, 0, Math.PI * 2, 0, 1.72), S(R, Math.PI / 2 + .95, Math.PI * 2 - 1.9, 1.72, .62)]);
  put(g, cm('helmIn', () => mat('#26262a', { roughness: .95, side: DS })), [S(R - .012, 0, Math.PI * 2, 0, 1.7), S(R - .012, Math.PI / 2 + .97, Math.PI * 2 - 1.94, 1.7, .62)]);
  const dark = [];
  if (o.visor) { const pk = new THREE.RingGeometry(.128, .178, 20, 1, Math.PI / 2 - .8, 1.6); pk.rotateX(Math.PI / 2); pk.scale(1, 1, 1.12); pk.rotateX(.22); pk.translate(0, cy + .058, -.005); put(g, M('darkD'), [pk]); }
  { const rim = new THREE.TorusGeometry(R * Math.sin(1.72) + .0005, .0032, 6, 36); rim.rotateX(Math.PI / 2); rim.scale(1, 1, 1.12); rim.translate(0, cy + R * .97 * Math.cos(1.72), -.005); dark.push(rim); }
  dark.push(gBox(.012, .07, .02, .1, .03, .05, .004), gBox(.012, .07, .02, -.1, .03, .05, .004));
  put(g, M('dark'), dark);
  g.userData.size = { w: .27, h: .225, d: o.visor ? .35 : .3 }; g.userData.anchors = { top: [0, .225, 0] };
  return g;
}

// ---------------------------------------------------------------- cars and van
const STYLES = {
  //        length  width    height   wheelbase front o/h  wheel r  tyre w    clearance bonnet h cowl h   cowl→nose   screen run shoulder h  (offsets from the REAR end ↓)
  hatch:  { L: 3.9, W: 1.7, H: 1.5, wb: 2.45, fo: .78, wr: .29, tw: .185, gc: .17, hb: .74, hc: .95, cowlD: 1.0, ws: .62, hr: .98, roofRear: .5, rearBase: .13, pill: [2.05, 3.05], taper: .84, n: 5 },
  myvi:   { L: 3.9, W: 1.735, H: 1.475, wb: 2.5, fo: .76, wr: .295, tw: .185, gc: .155, hb: .73, hc: .94, cowlD: .96, ws: .72, hr: .96, roofRear: .62, rearBase: .16, pill: [2.04, 3.0], taper: .8, avKit: true, n: 8 },
  sedan:  { L: 4.6, W: 1.8, H: 1.45, wb: 2.7, fo: .9, wr: .31, tw: .205, gc: .16, hb: .7, hc: .9, cowlD: 1.25, ws: .72, hr: .98, deck: .78, roofRear: 1.5, rearBase: .78, pill: [2.3], taper: .84, n: 7 },
  suv:    { L: 4.6, W: 1.85, H: 1.7, wb: 2.72, fo: .9, wr: .36, tw: .225, gc: .22, hb: .93, hc: 1.08, cowlD: 1.15, ws: .58, hr: 1.12, roofRear: .38, rearBase: .12, pill: [2.25, 3.25], taper: .86, rails: true, clad: true, n: 6 },
  mpv:    { L: 4.75, W: 1.8, H: 1.75, wb: 2.9, fo: .85, wr: .33, tw: .205, gc: .18, hb: .84, hc: 1.0, cowlD: .8, ws: .85, hr: 1.05, roofRear: .3, rearBase: .1, pill: [1.95, 3.0], taper: .88, rails: true, n: 5 },
  pickup: { L: 5.2, W: 1.85, H: 1.8, wb: 3.1, fo: .9, wr: .38, tw: .245, gc: .25, hb: 1.0, hc: 1.12, cowlD: 1.25, ws: .55, hr: 1.14, roofRear: 1.95, rearBase: 1.83, pill: [2.35], doorEnd: 3.32, taper: .88, bed: true, clad: true, n: 6 },
  van:    { L: 4.9, W: 1.9, H: 2.0, wb: 3.0, fo: .85, wr: .34, tw: .205, gc: .2, hb: .96, hc: 1.12, cowlD: .68, ws: .5, hr: 1.15, roofRear: .14, rearBase: .05, pill: [1.6], doorEnd: 2.8, nWin: 1, taper: .95, steel: true, n: 5 },
};
function carGeo(style) {
  const key = 'car|' + style; if (CACHE[key]) return CACHE[key];
  const S = STYLES[style], { L, W, H, wb, fo, wr, tw, gc, hb, hc, hr } = S;
  const F = L / 2, R = -F, hw = W / 2, zf = F - fo, zr = zf - wb, ra = wr + .055, zc = F - S.cowlD, hd = S.deck ? hr : hr, zd = S.deck ? R + S.deck : null;
  // ---- lower body: side profile with wheel arches, extruded across the car, nose and tail rounded in plan
  const pts = [[R + .12, gc + .04, .06]];
  const arch = (zA) => { const d = Math.asin((wr - gc) / ra); for (let k = 0; k <= 12; k++) { const a = Math.PI + d - k / 12 * (Math.PI + 2 * d); pts.push([zA + ra * Math.cos(a), wr + ra * Math.sin(a), k === 0 || k === 12 ? .05 : 0]); } };
  arch(zr); arch(zf);
  pts.push([F - .12, gc + .03, .06], [F, gc + .15, .1], [F - .01, hb - .2, .08], [F - .15, hb - .01, .2], [(F - .15 + zc) / 2, (hb + hc) / 2 + .03, .4], [zc, hc, .05]);
  if (S.deck) pts.push([zd, hd, .08], [R + .1, hd - .02, .12], [R, hd - .26, .15]); else pts.push([R + .14, hr, .14], [R, hr - .24, .2]);
  pts.push([R, gc + .2, .08]);
  const bodyWarp = (v) => { const u = Math.abs(v.x / hw) ** 2.4, tf = sm(F - .36, F - .02, v.z), tr = sm(R + .3, R, v.z); v.z += -tf * .25 * u + tr * .14 * u; };
  const shp = outline(pts), body = crease(warp(slab(shp, W, { bevel: .03, bevelT: .09, steps: 10, seg: 4, curve: 6 }), bodyWarp), .6);
  // the flat side caps: one clean normal per side, tilted linearly with height (and a little with z) = a door skin that reads as gently barrelled, no smudges from the triangulation
  { const p = body.attributes.position, nn = body.attributes.normal, ym = (gc + hr) / 2 + .06, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (Math.abs(Math.abs(x) - hw) > 2e-4) continue; v.set(Math.sign(x), .5 * (p.getY(i) - ym), .035 * p.getZ(i)).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } }
  // nose and tail runs of the profile (bottom → top) for the parts that hug the body: lamps, grille, intake, seams
  const cyc = shp.getPoints(6).map(q => [q.x, q.y]); if (Math.hypot(cyc[0][0] - cyc.at(-1)[0], cyc[0][1] - cyc.at(-1)[1]) < 1e-6) cyc.pop();
  const runOf = (i0, ok) => { const n = cyc.length; let a = i0, b = i0, c = 0; while (c++ < n && ok(cyc[((a - 1) % n + n) % n])) a--; c = 0; while (c++ < n && ok(cyc[(b + 1) % n])) b++; const out = []; for (let i = a; i <= b; i++) out.push(cyc[(i % n + n) % n]); return out; };
  let iF = 0, iR = 0; cyc.forEach((q, i) => { if (q[0] > cyc[iF][0]) iF = i; if (q[0] < cyc[iR][0]) iR = i; });
  const runF = runOf(iF, q => q[0] > zf + ra + .005), runR = runOf(iR, q => q[0] < zr - ra - .005).reverse();
  const skF = (ya, yb, xa, xb, off) => gSkin(runF, ya, yb, xa, xb, 1, off), skR = (ya, yb, xa, xb, off) => gSkin(runR, ya, yb, xa, xb, -1, off);
  // ---- glasshouse: narrower, tapering toward the roof (tumblehome), windscreen curved in plan
  const hwc = hw - .04, cF = [zc + .05, hc - .05], cRF = [zc - S.ws, H], cRR = [R + S.roofRear, H - .015], cRB = [R + S.rearBase, hr - .05];
  const zFront = (y) => cF[0] + (cRF[0] - cF[0]) * (y - cF[1]) / (cRF[1] - cF[1]), zRear = (y) => cRB[0] + (cRR[0] - cRB[0]) * (y - cRB[1]) / (cRR[1] - cRB[1]);
  const cabWarp = (v) => { const ty = clamp((v.y - cF[1]) / (H - cF[1]), 0, 1.05), u = (v.x / hwc) ** 2, df = zFront(v.y) - v.z, dr = v.z - zRear(v.y);
    v.z += -(1 - sm(0, .4, df)) * .09 * u + (1 - sm(0, .3, dr)) * .05 * u; v.x *= 1 - (1 - S.taper) * ty; };
  const cabin = crease(warp(slab(outline([cF, [...cRF, .2], [(cRF[0] + cRR[0]) / 2, H + .012, .7], [...cRR, .2], cRB]), hwc * 2, { bevel: .04, bevelT: .06, steps: 6, seg: 3, curve: 6 }), cabWarp), .6);
  // ---- glass: side windows between the pillars, windscreen, rear screen
  const glass = [], y0 = Math.max(hc, hr) + .045, y1 = H - .125;
  const bnd = [(y) => zFront(y) - .1, ...S.pill.map(p => F - p), (y) => zRear(y) + .1];
  for (let i = 0; i < (S.nWin || bnd.length - 1); i++) {
    const A = bnd[i], B = bnd[i + 1], za = (y) => (typeof A === 'function' ? A(y) : A - .035), zb = (y) => (typeof B === 'function' ? B(y) : B + .035);
    if (za(y1) - zb(y1) < .14) continue;
    const sh = outline([[za(y0), y0, .03], [za(y1), y1, .06], [zb(y1), y1, .06], [zb(y0), y0, .03]]);
    for (const s of [-1, 1]) { const w = new THREE.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: false, curveSegments: 4 }); w.rotateY(-Math.PI / 2); w.translate(s > 0 ? hwc + .006 : -hwc + .002, 0, 0); glass.push(w); }
  }
  const screen = (base, top, ya, yb, sign) => { const dz = top[0] - base[0], dy = top[1] - base[1], len = Math.hypot(dz, dy), nz = sign * dy / len * .008, ny = Math.abs(dz) / len * .008, zl = (y) => base[0] + dz * (y - base[1]) / dy, hx = hwc - .1, pos = [], idx = [];
    for (let i = 0; i <= 10; i++) { const x = -hx + 2 * hx * i / 10; pos.push(x, ya + ny, zl(ya) + nz, x, yb + ny, zl(yb) + nz); }
    for (let i = 0; i < 10; i++) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  glass.push(screen(cF, cRF, hc + .05, H - .15, 1));
  if (!S.noRearGlass) glass.push(screen(cRB, cRR, hr + .07, H - .15, -1));
  const glassGeo = mergeGeometries(glass.map(prep)); warp(glassGeo, cabWarp); glassGeo.computeVertexNormals();
  // ---- dark trim on the body: door seams, sills, grille, lower intake, rear valance
  const trim = [], chrome = [], zA = zf - ra - .06, zE = S.doorEnd ? F - S.doorEnd : zr + ra + .05, seams = [zA, F - S.pill[0], zE];
  for (const s of [-1, 1]) {
    for (const z of seams) trim.push(gBox(.006, hc - gc - .2, .009, s * hw, (hc + gc) / 2 + .03, z));
    trim.push(gBox(.014, S.clad ? .15 : .08, zf - zr - 2 * ra - .02, s * (hw - .001), gc + (S.clad ? .09 : .065), (zf + zr) / 2, .005));
    for (const z of [seams[1], seams[2]]) chrome.push(gBox(.024, .028, .14, s * (hw + .004), hc - .13, z + .13, .01));
    if (style === 'van') trim.push(gBox(.006, .012, 1.3, s * hw, hc - .1, zE - .7));
  }
  // ---- nose: grille between the lamps, lower intake with fog lamps, bonnet shut line, wipers (all hug the body)
  const big = S.clad || style === 'van', tall = style === 'van' || S.bed, xo = hw - .05, grille = [], intake = [], lampF = [], lampR = [];
  const isMyvi = style === 'myvi';
  const hy0 = hb - (isMyvi ? .205 : .215), hy1 = hb - .04, lw = style === 'sedan' || style === 'hatch' || isMyvi ? .51 : .44;
  for (const s of [-1, 1]) lampF.push(skF(hy0, hy1, s * (xo - lw), s * xo, .006));
  grille.push(skF(hb - (big ? .34 : isMyvi ? .2 : .2), hb - (isMyvi ? .045 : .06), -(xo - lw - .02), xo - lw - .02, .005));
  intake.push(skF(gc + (isMyvi ? .06 : .075), gc + (isMyvi ? .235 : .215), -W * (isMyvi ? .41 : .37), W * (isMyvi ? .41 : .37), .005));
  if (S.clad) trim.push(skF(gc + .05, gc + .29, -xo, xo, .003), skR(gc + .06, gc + .33, -xo, xo, .003));          // dark plastic bumpers
  else trim.push(skR(gc + .06, gc + (isMyvi ? .21 : .19), -W * (isMyvi ? .4 : .36), W * (isMyvi ? .4 : .36), .004));  // rear valance / diffuser
  trim.push(skF(hb - .028, hb - .021, -(xo - .02), xo - .02, .003));                                                  // bonnet leading edge
  { const ya = hc + .075, zl = (y) => cF[0] + (cRF[0] - cF[0]) * (y - cF[1]) / (cRF[1] - cF[1]), wp = [gTube([-.66 * hwc, ya, zl(ya) + .022], [-.04, ya + .05, zl(ya + .05) + .022], .008, 6), gTube([.06, ya, zl(ya) + .022], [.7 * hwc, ya + .05, zl(ya + .05) + .022], .008, 6)];
    for (const w of wp) trim.push(warp(w, cabWarp)); }
  // ---- tail: lamps, garnish above the plate, bumper seam, tailgate / boot shut lines
  const ty0 = hr - (S.deck ? .36 : tall ? .62 : isMyvi ? .33 : .44), ty1 = hr - (S.deck ? .12 : isMyvi ? .12 : .15), tw2 = S.deck ? .5 : tall ? .2 : isMyvi ? .45 : .34;
  for (const s of [-1, 1]) lampR.push(skR(ty0, ty1, s * (xo - tw2), s * xo, .006));
  chrome.push(skR(gc + .555, gc + .59, -.3, .3, .005));
  trim.push(skR(gc + .345, gc + .352, -xo, xo, .003));
  if (style === 'van') trim.push(skR(gc + .36, hr - .02, -.004, .004, .003));
  else for (const s of [-1, 1]) trim.push(skR(S.deck ? ty0 - .02 : gc + .36, hr - (S.deck ? .03 : .06), s * (xo - tw2 - .012), s * (xo - tw2 - .005), .003));
  // ---- extras: mirrors, roof rails, pickup bed, or 2019 Perodua Myvi 1.5 Advance aero kit
  const pbits = [], refR = [], badgeLParts = [], badgeRParts = [], zM = zFront(hc + .09) - .2;
  for (const s of [-1, 1]) { pbits.push(gBox(.17, .11, .085, s * (hw + .045), hc + .09, zM, .035)); trim.push(gBox(.1, .03, .05, s * (hw - .02), hc + .05, zM, .01)); }
  if (S.avKit) {
    // 2019 Myvi Advance Gen 3 OEM body-colored rear roof spoiler + sculpted shark-fin antenna + side aero skirts
    pbits.push(gBox(W * .71, .042, .22, 0, H - .034, R + .53, .014, [-.04]));
    pbits.push(slab(outline([[R + .96, H + .004], [R + .81, H + .072, .016], [R + .76, H + .065, .01], [R + .78, H + .004]]), .036, { bevel: .006, bevelT: .01, steps: 1, seg: 2 }));
    for (const s of [-1, 1]) {
      pbits.push(gBox(.036, .072, zf - zr - 2 * ra + .04, s * (hw + .005), gc + .035, (zf + zr) / 2, .014));
      // Body-hugging warped red rear bumper reflectors
      refR.push(skR(gc + .155, gc + .19, s * (hw - .28), s * (hw - .14), .007));
    }
    // Body-hugging warped tailgate chrome decals (viewer-left +X = MYVI, viewer-right -X = 1.5 AV)
    badgeLParts.push(skR(gc + .385, gc + .435, .60, .36, .007));
    badgeRParts.push(skR(gc + .385, gc + .435, -.36, -.60, .007));
    // Subdivided Front Advance chin lip splitter (curves seamlessly with bodyWarp) + ASA 2.0 stereo camera pod behind top-center windscreen
    trim.push(gBoxS(W * .86, .030, .11, 0, gc + .035, F - .07, 14));
    trim.push(gBox(.19, .052, .08, 0, H - .145, zFront(H - .145) - .04, .012));
  }
  if (S.rails) for (const s of [-1, 1]) { const x = s * (hwc * S.taper - .13), z1 = cRF[0] - .2, z2 = cRR[0] + .12; chrome.push(gTube([x, H + .045, z1], [x, H + .045, z2], .013, 8), gBox(.03, .05, .06, x, H + .02, z1 + .05, .01), gBox(.03, .05, .06, x, H + .02, z2 - .05, .01), gBox(.03, .05, .06, x, H + .02, (z1 + z2) / 2, .01)); }
  let liner = null;
  if (S.bed) { const z1 = cRB[0] - .06, z2 = R + .08, zm = (z1 + z2) / 2, len = z1 - z2; liner = gBox(W - .3, .02, len - .08, 0, hr - .004, zm);
    for (const s of [-1, 1]) pbits.push(gBox(.07, .045, len, s * (hw - .115), hr + .02, zm, .015)); pbits.push(gBox(W - .16, .045, .07, 0, hr + .02, z2 + .035, .015), gBox(W - .16, .045, .07, 0, hr + .02, z1 - .035, .015)); }
  // ---- body-hugging warped turn-signal & reverse overlays aligned with TEX.head / TEX.tail compartments
  const fH = hy1 - hy0, tH = ty1 - ty0;
  const sigFL = skF(hy0 + fH * .40, hy0 + fH * .80, xo - lw + lw * .76, xo - lw + lw * .94, .0085);
  const sigFR = skF(hy0 + fH * .40, hy0 + fH * .80, -(xo - lw + lw * .76), -(xo - lw + lw * .94), .0085);
  const sigRL = skR(ty0 + tH * .14, ty0 + tH * .38, xo - tw2 + tw2 * .54, xo - tw2 + tw2 * .88, .0085);
  const sigRR = skR(ty0 + tH * .14, ty0 + tH * .38, -(xo - tw2 + tw2 * .54), -(xo - tw2 + tw2 * .88), .0085);
  const revL = skR(ty0 + tH * .14, ty0 + tH * .38, xo - tw2 + tw2 * .12, xo - tw2 + tw2 * .48, .0085);
  const revR = skR(ty0 + tH * .14, ty0 + tH * .38, -(xo - tw2 + tw2 * .12), -(xo - tw2 + tw2 * .48), .0085);
  const merged = (a, w) => { a = a.filter(Boolean); if (!a.length) return null; const m = mergeGeometries(a.map(prep)); if (w) { warp(m, bodyWarp); m.computeVertexNormals(); } return m; };
  const skins = (a) => { a = a.filter(Boolean); if (!a.length) return null; const m = a.length > 1 ? mergeGeometries(a) : a[0]; warp(m, bodyWarp); m.computeVertexNormals(); return m; };   // indexed → smooth normals
  const under = gBox(W - 2 * (tw + .07), wr + ra - gc, zf - zr + 2 * ra + .2, 0, gc + .03 + (wr + ra - gc) / 2, (zf + zr) / 2);
  return (CACHE[key] = { S, F, R, hw, zf, zr, zc, hwc, body, cabin, glass: glassGeo, trim: merged(trim, true), chrome: merged(chrome, true), lampF: skins(lampF), lampR: skins(lampR), refR: skins(refR), badgeL: skins(badgeLParts), badgeR: skins(badgeRParts), sigL: skins([sigFL, sigRL]), sigR: skins([sigFR, sigRR]), rev: skins([revL, revR]), grille: skins(grille), intake: skins(intake), pbits: merged(pbits, false), liner, under,
    wheel: wheelGeo(S.steel ? 'steel' : 'car', wr, tw / 2, wr * .66, S.n), seams, zE });
}
function buildCar(style, o) {
  const C = carGeo(style), { S, F, R, hw } = C, g = root(o), col = COLORS[o.color] || o.color, P = paint(col);
  const isMyvi = style === 'myvi';
  put(g, P, [C.body]); put(g, P, [C.cabin]); put(g, M('glass'), [C.glass], false); put(g, M('under'), [C.under]);
  put(g, M('trim'), [C.trim]); put(g, M('chrome'), [C.chrome], false); put(g, P, [C.pbits]); if (C.liner) put(g, M('liner'), [C.liner]);
  const headTexName = isMyvi ? 'myviHead' : 'head';
  const tailTexName = isMyvi ? 'myviTail' : 'tail';
  const grilleTexName = isMyvi ? 'myviGrille' : 'grille';
  const intakeTexName = isMyvi ? 'myviIntake' : 'intake';
  const headMat = o.dynamic ? lampMat(headTexName, true, '#fff3d6').clone() : lampMat(headTexName, !!o.lightsOn, '#fff3d6');
  const tailMat = o.dynamic ? lampMat(tailTexName, true, '#ff2a2a').clone() : lampMat(tailTexName, !!o.lightsOn, '#ff2a2a');
  if (o.dynamic && !o.lightsOn) {
    headMat.emissiveIntensity = 0;
    tailMat.emissiveIntensity = 0;
  }
  put(g, headMat, [C.lampF], false); put(g, tailMat, [C.lampR], false);
  put(g, cm('grilleM|' + grilleTexName, () => texMat(T(grilleTexName), { roughness: .32, metalness: .58, alphaTest: .5 })), [C.grille], false);
  put(g, cm('intakeM|' + intakeTexName, () => texMat(T(intakeTexName), { roughness: .5, metalness: .3, alphaTest: .5 })), [C.intake], false);
  if (S.avKit) {
    // High-mount LED 3rd brake light strip on rear spoiler + body-hugging rear reflectors + flush metallic MYVI / 1.5 AV badges
    const refMat = cm('myviRefMat', () => mat('#c4161e', { roughness: .16, metalness: .35 }));
    put(g, M('tailOff'), [gBox(.32, .016, .014, 0, S.H - .039, R + .42, .004)], false);
    if (C.refR) put(g, refMat, [C.refR], false);
    const badgeLMat = cm('myviBadgeLM', () => texMat(textTex('MYVI', { w: 256, h: 64, bg: null, color: '#e6ebf0', weight: 700, pad: .12, spacing: 6 }), { transparent: true, alphaTest: .25, roughness: .22, metalness: .78 }));
    const badgeRMat = cm('myviBadgeRM', () => texMat(textTex('1.5 AV', { w: 256, h: 64, bg: null, color: '#e6ebf0', weight: 700, pad: .12, spacing: 4 }), { transparent: true, alphaTest: .25, roughness: .22, metalness: .78 }));
    if (C.badgeL) put(g, badgeLMat, [C.badgeL], false);
    if (C.badgeR) put(g, badgeRMat, [C.badgeR], false);
  }
  const wx = hw - S.tw / 2 - .014, rimM = M(S.steel ? 'steel' : (o.rims === 'black' ? 'blackRim' : 'alloy'));
  const frontWheels = [], rearWheels = [];
  for (const s of [-1, 1]) {
    const fw = wheel(g, C.wheel, s * wx, S.wr, C.zf, rimM, (s > 0 ? 0 : Math.PI) + (o.steer || 0));
    const rw = wheel(g, C.wheel, s * wx, S.wr, C.zr, rimM, s > 0 ? 0 : Math.PI);
    fw.userData.baseRy = s > 0 ? 0 : Math.PI;
    fw.userData.spinSign = s > 0 ? 1 : -1;
    rw.userData.spinSign = s > 0 ? 1 : -1;
    frontWheels.push(fw);
    rearWheels.push(rw);
  }
  const plate = o.plate === undefined ? PLATES[Math.floor(rnd() * PLATES.length)] : o.plate;
  if (plate) { const t = plateTex(plate, false); panel(t, .42, .11, { parent: g, x: 0, y: S.gc + .3, z: F + .003, depth: .012, edge: '#111' }); panel(t, .42, .11, { parent: g, x: 0, y: S.gc + .47, z: R - .004, ry: Math.PI, depth: .01, edge: '#111' }); }
  let sigLMat = null;
  let sigRMat = null;
  let revMat = null;
  let sigLMesh = null;
  let sigRMesh = null;
  let revMesh = null;
  let beam = null;
  if (o.dynamic) {
    sigLMat = mat('#ffaa18', { emissive: '#ff9d00', emissiveIntensity: 3.6, roughness: .18, side: DS });
    sigRMat = mat('#ffaa18', { emissive: '#ff9d00', emissiveIntensity: 3.6, roughness: .18, side: DS });
    revMat = mat('#f5f8fc', { emissive: '#ffffff', emissiveIntensity: 3.2, roughness: .18, side: DS });
    sigLMesh = put(g, sigLMat, [C.sigL], false);
    sigRMesh = put(g, sigRMat, [C.sigR], false);
    revMesh = put(g, revMat, [C.rev], false);
    if (sigLMesh) sigLMesh.visible = false;
    if (sigRMesh) sigRMesh.visible = false;
    if (revMesh) revMesh.visible = false;

    const bTex = cm('carBeamTex', () => canvasTex(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      for (const cx of [w * 0.32, w * 0.68]) {
        const gr = c.createRadialGradient(cx, h * 0.96, 6, cx, h * 0.45, h * 0.56);
        gr.addColorStop(0, 'rgba(255, 245, 210, 0.48)');
        gr.addColorStop(0.45, 'rgba(255, 236, 185, 0.2)');
        gr.addColorStop(1, 'rgba(255, 226, 160, 0)');
        c.fillStyle = gr;
        c.fillRect(0, 0, w, h);
      }
    }));
    const bMat = cm('carBeamMat', () => new THREE.MeshBasicMaterial({ map: bTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.78 }));
    beam = new THREE.Mesh(new THREE.PlaneGeometry(S.W * 1.65, 5.2), bMat);
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.045, F + 2.45);
    beam.visible = false;
    g.add(beam);
  }
  g.userData.size = { w: S.W, h: S.H + (S.rails ? .06 : 0), d: S.L }; g.userData.style = style; g.userData.color = col;
  g.userData.anchors = { driver: { x: -(hw + .55), z: C.zc - .9, ry: Math.PI / 2 }, passenger: { x: hw + .55, z: C.zc - .9, ry: -Math.PI / 2 }, rear: { x: 0, z: R - .6, ry: 0 }, front: { x: 0, z: F + .6, ry: Math.PI }, roof: [0, S.H, C.zc - S.ws - .5], bed: S.bed ? [0, S.hr + .01, (R + S.rearBase + R) / 2] : null };
  g.userData.car = {
    frontWheels,
    rearWheels,
    wheelRadius: S.wr,
    headMat,
    tailMat,
    sigLMat,
    sigRMat,
    revMat,
    beam,
    setLights(on, brake = false, night = false, ext = null) {
      headMat.emissiveIntensity = on ? (night ? 3.2 : 1.5) : 0;
      tailMat.emissiveIntensity = brake ? 3.2 : on ? (night ? 2.4 : 1.0) : 0;
      if (beam) beam.visible = Boolean(on && night);
      if (sigLMat && sigRMat) {
        const sig = ext?.signal || 'none';
        const blink = ext?.blinkOn ?? false;
        const leftOn = Boolean(blink && (sig === 'left' || sig === 'hazard'));
        const rightOn = Boolean(blink && (sig === 'right' || sig === 'hazard'));
        sigLMat.emissiveIntensity = leftOn ? 3.6 : 0;
        sigRMat.emissiveIntensity = rightOn ? 3.6 : 0;
        if (sigLMesh) sigLMesh.visible = leftOn;
        if (sigRMesh) sigRMesh.visible = rightOn;
      }
      if (revMat) {
        const revOn = Boolean(ext?.reverse);
        revMat.emissiveIntensity = revOn ? 3.4 : 0;
        if (revMesh) revMesh.visible = revOn;
      }
    },
  };
  return g;
}
/** Car. style: 'hatch' | 'myvi' | 'sedan' | 'suv' | 'mpv' | 'pickup'. color: a COLORS name or css colour. */
export function car(opts = {}) {
  const o = { style: 'hatch', color: 'white', lightsOn: false, steer: 0, rims: 'alloy', ...opts };
  return buildCar(STYLES[o.style] && o.style !== 'van' ? o.style : 'hatch', o);
}
/** Panel van (courier). label: optional generic text on both sides, e.g. 'KURIER'. */
export function van(opts = {}) {
  const o = { color: '#f4f4f2', label: null, labelColor: '#c8452c', stripe: true, lightsOn: false, steer: 0, ...opts }, g = buildCar('van', o), C = carGeo('van'), { S, hw, R } = C;
  if (o.label) { const t = textTex(String(o.label), { w: 1024, h: 220, bg: null, color: o.labelColor, weight: 700, pad: .08, spacing: 10 }), m = texMat(t, { transparent: true, alphaTest: .3, roughness: .5 }), zc = (C.zE + R) / 2 + .1;
    put(g, m, [gT(new THREE.PlaneGeometry(1.5, .32), hw + .003, .9, zc, 0, Math.PI / 2), gT(new THREE.PlaneGeometry(1.5, .32), -hw - .003, .9, zc, 0, -Math.PI / 2)], false); }
  if (o.stripe) put(g, cm('stripe' + o.labelColor, () => mat(o.labelColor, { roughness: .5 })), [gBox(.004, .045, S.L - 1.3, hw + .001, 1.04, -.35), gBox(.004, .045, S.L - 1.3, -hw - .001, 1.04, -.35)], false);
  return g;
}
/** A row of assorted parked cars side by side along x (centred on the origin), each facing +z. */
export function parkedRow(opts = {}) {
  const o = { n: 6, spacing: 2.5, styles: ['hatch', 'sedan', 'suv', 'mpv', 'hatch', 'pickup', 'sedan'], colors: Object.keys(COLORS), seed: 7, jitter: 1, gaps: 0, lightsOn: false, ...opts };
  const g = root(o); let s = (Math.abs(Math.floor(o.seed)) * 7919 + 13) % 2147483647 || 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cars = []; let maxD = 0, maxH = 0;
  for (let i = 0; i < o.n; i++) {
    const style = o.styles[Math.floor(r() * o.styles.length)], color = o.colors[Math.floor(r() * o.colors.length)], dz = (r() - .5) * .35 * o.jitter, ry = (r() - .5) * .05 * o.jitter, dx = (r() - .5) * .16 * o.jitter, pl = PLATES[Math.floor(r() * PLATES.length)], skip = r() < o.gaps;
    if (skip) continue;
    const c = style === 'van' ? van({ parent: g, x: (i - (o.n - 1) / 2) * o.spacing + dx, z: dz, ry, plate: pl, lightsOn: o.lightsOn }) : car({ parent: g, style, color, x: (i - (o.n - 1) / 2) * o.spacing + dx, z: dz, ry, plate: pl, lightsOn: o.lightsOn });
    cars.push(c); maxD = Math.max(maxD, c.userData.size.d); maxH = Math.max(maxH, c.userData.size.h);
  }
  g.userData.size = { w: o.n * o.spacing, h: maxH, d: maxD + .4 }; g.userData.cars = cars;
  g.userData.anchors = { slots: Array.from({ length: o.n }, (_, i) => [(i - (o.n - 1) / 2) * o.spacing, 0, 0]) };
  return g;
}
export function resetCaches() {
  for (const key of Object.keys(CACHE)) delete CACHE[key];
}
