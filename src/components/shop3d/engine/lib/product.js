// lib/product.js — THE PRODUCT + the four order-flow stations: brick flowers, bouquets, flower boxes, kit boxes,
// stock bay (STOK KIT), assembly bench (PASANG), wrapping station (BALUT), ready bay (SIAP), order tags, paper bags.
// Imports ONLY from ./core.js. Conventions: lib/API-core.md · reference: lib/API-product.md
import { THREE, RoundedBoxGeometry, PLUM, PLUM_DARK, PETAL, BLUSH, GOLD, CREAM, INK, FONT_SERIF, FONT_SANS, ASSETS, mat, glow, mesh, box, root, canvasTex, texMat, textTex, rnd, shade, planks } from './core.js';

// =====================================================================================================================
// small maths + batching helpers (many coloured parts → ONE vertex-coloured mesh)
// =====================================================================================================================
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), I4 = new THREE.Matrix4(), PI = Math.PI;
const TRS = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
const ALIGN = (pos, dir, s = 1, roll = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()); if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, roll)); return new THREE.Matrix4().compose(pos, q, V(s, s, s)); };
const prng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // local deterministic generator (cached builds must not depend on call order)
const pick = (arr, r = rnd()) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const _v = V(), _col = new THREE.Color(), _nm = new THREE.Matrix3();

let _G;
const G = () => _G || (_G = {
  box: new THREE.BoxGeometry(1, 1, 1), rbox: new RoundedBoxGeometry(1, 1, 1, 2, .2),
  cyl5: new THREE.CylinderGeometry(1, 1, 1, 5), cyl6: new THREE.CylinderGeometry(1, 1, 1, 6), cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  cyl12: new THREE.CylinderGeometry(1, 1, 1, 12), cyl20: new THREE.CylinderGeometry(1, 1, 1, 20),
  cone: new THREE.CylinderGeometry(.38, 1, 1, 10, 1, true), sph: new THREE.SphereGeometry(1, 8, 6), sphLo: new THREE.SphereGeometry(1, 6, 4),
  petal: new THREE.SphereGeometry(1, 4, 3, PI / 2 - .85, 1.7, .9, 1.3).translate(0, 0, -1),
  petalHi: new THREE.SphereGeometry(1, 6, 5, PI / 2 - .85, 1.7, .9, 1.3).translate(0, 0, -1),
  torus: new THREE.TorusGeometry(1, .2, 5, 12), arc: new THREE.TorusGeometry(1, .085, 5, 10, PI),
});

class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, m, color) {
    const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, I = geo.index, cnt = I ? I.count : P.count;
    _col.set(color); _nm.getNormalMatrix(m);
    for (let i = 0; i < cnt; i++) { const k = I ? I.getX(i) : i;
      _v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize(); this.n.push(_v.x, _v.y, _v.z);
      if (C) this.c.push(_col.r * C.getX(k), _col.g * C.getY(k), _col.b * C.getZ(k)); else this.c.push(_col.r, _col.g, _col.b); }
    return this;
  }
  merge(b, m = I4) {
    _nm.getNormalMatrix(m);
    for (let i = 0; i < b.p.length; i += 3) {
      _v.set(b.p[i], b.p[i + 1], b.p[i + 2]).applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      _v.set(b.n[i], b.n[i + 1], b.n[i + 2]).applyMatrix3(_nm).normalize(); this.n.push(_v.x, _v.y, _v.z);
      this.c.push(b.c[i], b.c[i + 1], b.c[i + 2]); }
    return this;
  }
  box(w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(G().box, TRS(x, y, z, rx, ry, rz, w, h, d), c); }
  rbox(w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(G().rbox, TRS(x, y, z, rx, ry, rz, w, h, d), c); }
  cyl(r, h, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, geo = G().cyl12) { return this.add(geo, TRS(x, y, z, rx, ry, rz, r, h, r), c); }
  sph(sx, sy, sz, c, x = 0, y = 0, z = 0, geo = G().sph) { return this.add(geo, TRS(x, y, z, 0, 0, 0, sx, sy, sz), c); }
  seg(p0, p1, r, c, geo = G().cyl5) { const d = p1.clone().sub(p0), L = d.length() || 1e-4; return this.add(geo, new THREE.Matrix4().compose(p0.clone().add(p1).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(r, L, r)), c); }
  get empty() { return !this.p.length; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
  mesh(material, parent, shadow = true) { if (this.empty) return null; const m = new THREE.Mesh(this.geo(), material); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; }
}
const geoMesh = (geo, material, parent, shadow = true) => { const m = new THREE.Mesh(geo, material); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; };

let _M;
const MM = () => _M || (_M = {
  plastic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, side: THREE.DoubleSide }),
  paper: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }),
  satin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .32, side: THREE.DoubleSide }),
  tulle: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide, transparent: true, opacity: .6, depthWrite: false }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .65, side: THREE.DoubleSide }),
  paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }),
  far: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }),
  ceramic: mat('#f4f1ec', { roughness: .25 }),
  partI: new THREE.MeshStandardMaterial({ roughness: .3 }),
  bulb: glow('#ffe2b0', 4),
});
const _wood = new Map();
const woodMat = (c, rep = [1, 1]) => { const k = c + rep.map(v => v.toFixed(1)).join(); if (!_wood.has(k)) _wood.set(k, texMat(planks(shade(c, .02), shade(c, -.03), rep), { roughness: .62 })); return _wood.get(k); };

/** Grid surface: fn(u, v) → [x, y, z, brightness]. Smooth normals, vertex "color" = brightness (multiplied by the batch colour). */
function gridGeo(nu, nv, fn) {
  const pos = [], col = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const r = fn(i / nu, j / nv), k = r[3] ?? 1; pos.push(r[0], r[1], r[2]); col.push(k, k, k); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Box whose +z face (and optionally −z face) shows the whole texture; all other faces take the colour of the texture's corner pixel. One draw call. */
function printedGeo(w, h, d, back = false) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 24; i++) if (!(i >= 16 && i < 20) && !(back && i >= 20)) uv.setXY(i, .004, .004);
  return g;
}
const _cardMat = new Map();
function card(tex, w, h, o = {}) {
  let m = _cardMat.get(tex.uuid + (o.glow || ''));
  if (!m) { m = texMat(tex, { roughness: o.rough ?? .6 }); if (o.glow) { m.emissive = new THREE.Color('#fff'); m.emissiveMap = tex; m.emissiveIntensity = o.glow; } _cardMat.set(tex.uuid + (o.glow || ''), m); }
  const geo = printedGeo(w, h, o.t ?? .004, !!o.back);
  geo.userData.disposable = true;
  const c = mesh(geo, m, o.x || 0, o.y || 0, o.z || 0, o.parent);
  c.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); if (o.shadow === false) c.castShadow = false; return c;
}
const _signTex = new Map();
function stationTex(text, sub, aspect = 4, bg = PLUM, fg = CREAM, subColor = BLUSH) {
  const k = [text, sub, aspect.toFixed(2), bg].join('|');
  if (!_signTex.has(k)) _signTex.set(k, textTex([{ t: text, spacing: 16 }, ...(sub ? [{ t: sub, size: .36, color: subColor, font: FONT_SERIF, italic: true, weight: 500 }] : [])],
    { w: 1024, h: Math.round(1024 / aspect), bg, color: fg, weight: 700, pad: .17, border: shade(bg, .16), borderW: 6 }));
  return _signTex.get(k);
}

// =====================================================================================================================
// brick flower heads (local frame: base at the origin, facing +y)
// =====================================================================================================================
const GRN = '#3f9a3c', GRN_D = '#2c7434', SAGE = '#8fbaa3', YEL = '#f7c61f', WHITE = '#f8f6f1';
function daisy(b, c1, c2, d, { n = 14, len = .016, wid = .0062, rad = .011, rings = 2 } = {}) {
  const g = G(), sp = d > 1 ? g.sph : g.sphLo; if (d === 0) { n = Math.ceil(n * .6); rings = 1; wid *= 1.5; }
  b.cyl(.004, .008, GRN_D, 0, -.003, 0, 0, 0, 0, g.cyl6);
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const a = (i + k * .5) / n * 2 * PI, rr = rad + len * (k ? .62 : .82);
    b.add(sp, TRS(Math.sin(a) * rr, .004 + k * .0045, Math.cos(a) * rr, -.18 - k * .3, a, 0, wid, .0026, len * (k ? .86 : 1)), shade(c1, k ? .05 : -.02)); }
  b.cyl(rad, .009, c2, 0, .0055, 0, 0, 0, 0, d ? g.cyl12 : g.cyl6);
  if (d) { b.cyl(.003, .003, shade(c2, .07), 0, .0115, 0, 0, 0, 0, g.cyl6); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; b.cyl(.0026, .003, shade(c2, .07), Math.sin(a) * rad * .62, .0115, Math.cos(a) * rad * .62, 0, 0, 0, g.cyl6); } }
}
const HEADS = {
  rose(b, c1, c2, d) {
    const g = G(), pg = d > 1 ? g.petalHi : g.petal;
    const rings = d === 0 ? [[3, .009, .2, .017, .015], [5, .021, .8, .022, .010]]
      : d === 1 ? [[3, .0075, .1, .015, .017], [4, .015, .45, .019, .0135], [6, .0235, .9, .022, .009]]
        : [[3, .007, .05, .014, .018], [4, .013, .35, .017, .015], [6, .019, .65, .02, .012], [8, .026, 1.0, .022, .008]];
    b.cyl(.005, .008, GRN_D, 0, -.002, 0, 0, 0, 0, g.cyl6); b.cyl(.0075, .024, shade(c1, -.06), 0, .013, 0, 0, 0, 0, g.cyl8);
    rings.forEach(([n, rr, tilt, s, y], k) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + k * .9; b.add(pg, TRS(Math.sin(a) * rr, y, Math.cos(a) * rr, tilt, a, 0, s), shade(c1, (k - 1) * .035)); } });
    if (d) { b.cyl(.0034, .004, shade(c1, .07), 0, .027, 0, 0, 0, 0, g.cyl6); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + .3; b.add(g.sphLo, TRS(Math.sin(a) * .014, .001, Math.cos(a) * .014, .5, a, 0, .006, .002, .011), GRN); } }
  },
  gerbera(b, c1, c2, d) { daisy(b, c1, c2 || '#5a2d16', d, { n: 15, len: .017, wid: .0058, rad: .0115, rings: 2 }); },
  cornflower(b, c1, c2, d) { daisy(b, c1, c2 || '#27307e', d, { n: 9, len: .013, wid: .0046, rad: .006, rings: 2 }); },
  daisy(b, c1, c2, d) { daisy(b, c1, c2 || YEL, d, { n: 10, len: .011, wid: .005, rad: .006, rings: 1 }); },
  blossom(b, c1, c2, d) {
    const g = G(); b.cyl(.0035, .008, GRN_D, 0, -.003, 0, 0, 0, 0, g.cyl6);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; b.add(d > 1 ? g.sph : g.sphLo, TRS(Math.sin(a) * .0105, .004, Math.cos(a) * .0105, -.4, a, 0, .0088, .0034, .0105), c1); }
    b.cyl(.0046, .007, c2 || YEL, 0, .0055, 0, 0, 0, 0, g.cyl8); if (d) b.cyl(.0028, .003, shade(c2 || YEL, .06), 0, .0105, 0, 0, 0, 0, g.cyl6);
  },
  pom(b, c1, c2, d) {
    const g = G(); b.cyl(.0045, .008, GRN_D, 0, -.003, 0, 0, 0, 0, g.cyl6); b.add(g.sphLo, TRS(0, .009, 0, 0, 0, 0, .019, .0135, .019), shade(c1, -.07));
    const rings = d === 0 ? [[0, 1], [.8, 6]] : [[0, 1], [.55, 6], [1.08, 10]];
    for (const [th, n] of rings) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + th * 2, dir = V(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a));
      b.add(g.cyl6, new THREE.Matrix4().compose(V(dir.x * .0185, .009 + dir.y * .0135, dir.z * .0185), new THREE.Quaternion().setFromUnitVectors(UP, dir), V(.0056, .007, .0056)), shade(c1, (i % 2 ? .04 : -.01))); }
  },
  tulip(b, c1, c2, d) {
    const g = G(); b.cyl(.0045, .008, GRN_D, 0, -.003, 0, 0, 0, 0, g.cyl6); b.add(d > 1 ? g.sph : g.sphLo, TRS(0, .015, 0, 0, 0, 0, .0125, .016, .0125), shade(c1, -.03));
    for (let i = 0; i < (d ? 4 : 3); i++) { const a = i / (d ? 4 : 3) * 2 * PI; b.add(g.petal, TRS(Math.sin(a) * .008, .019, Math.cos(a) * .008, .22, a, 0, .0155), shade(c1, .03)); }
    if (d) b.cyl(.003, .004, c2 || '#f28a1e', 0, .031, 0, 0, 0, 0, g.cyl6);
  },
  lavender(b, c1, c2, d) {
    const g = G(), n = d ? 7 : 4, st = d ? .0125 : .021; b.cyl(.0022, .03, GRN_D, 0, .013, 0, 0, 0, 0, g.cyl5);
    for (let i = 0; i < n; i++) { const r = .0078 * (1 - i / n * .5), y = .03 + i * st; b.cyl(r, st * .78, i % 2 ? (c2 || shade(c1, .08)) : c1, Math.sin(i * 2.1) * .0012, y, Math.cos(i * 2.1) * .0012, 0, i * .7, 0, g.cyl6);
      if (d) b.cyl(r * .45, .003, shade(c1, .1), Math.sin(i * 2.1) * .0012, y + st * .5, Math.cos(i * 2.1) * .0012, 0, 0, 0, g.cyl6);
      if (d > 1) for (const s of [-1, 1]) b.add(g.sphLo, TRS(s * r * 1.1, y, 0, 0, i * 1.3, 0, .004), shade(c1, .05)); }
  },
  babys(b, c1, c2, d) {
    const g = G(), n = d ? 9 : 5, R = prng(71);
    for (let i = 0; i < n; i++) { const th = .15 + R() * .85, a = i * 2.4, p = V(Math.sin(th) * Math.cos(a) * .03, .012 + Math.cos(th) * .034, Math.sin(th) * Math.sin(a) * .03);
      if (d) b.seg(V(0, -.004, 0), p, .0011, '#6aa25c'); b.add(g.sphLo, TRS(p.x, p.y, p.z, 0, 0, 0, d ? .0052 : .008), i % 4 === 3 ? shade(c1, -.05) : c1);
      if (d > 1) b.cyl(.0022, .002, c1, p.x, p.y + .0052, p.z, 0, 0, 0, g.cyl6); }
  },
  bell(b, c1, c2, d) {
    const g = G(), pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(V(Math.sin(t * 1.5) * .05, t * .11 - t * t * .03, 0)); }
    for (let i = 0; i < 5; i++) b.seg(pts[i], pts[i + 1], .0018, GRN_D);
    for (let i = 1; i <= (d ? 5 : 3); i++) { const p = pts[Math.min(5, d ? i : i * 2 - 1)]; b.add(g.cone, TRS(p.x + .004, p.y - .01, (i % 2 ? .006 : -.006), 0, 0, -.2, .0082, .013, .0082), i % 2 ? c1 : shade(c1, .07)); if (d) b.cyl(.0028, .003, shade(c1, -.06), p.x + .003, p.y - .002, (i % 2 ? .006 : -.006), 0, 0, 0, g.cyl6); }
  },
  leaf(b, c1, c2, d) { b.add(G().sphLo, TRS(0, .03, 0, 0, 0, 0, .012, .034, .0022), c1 || GRN); },
  blade(b, c1, c2, d) { b.add(G().sphLo, TRS(0, .075, 0, 0, 0, .06, .011, .078, .002), c1 || GRN); b.add(G().sphLo, TRS(.006, .05, 0, 0, .5, -.25, .008, .05, .002), shade(c1 || GRN, -.05)); },
  fern(b, c1, c2, d) {
    const g = G(), n = d ? 7 : 4; b.seg(V(0, 0, 0), V(0, .13, .012), .0017, GRN_D);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const y = .025 + i * (.1 / n), L = .03 * (1 - i / n * .55); b.add(g.sphLo, TRS(s * L * .8, y + L * .45, y * .09, 0, 0, -s * 1.05, .0042, L, .0016), i % 2 ? (c1 || GRN) : shade(c1 || GRN, -.04)); }
  },
  euc(b, c1, c2, d) {
    const g = G(), n = d ? 5 : 3; b.seg(V(0, 0, 0), V(.01, .14, 0), .0016, shade(c1 || SAGE, -.12));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const y = .03 + i * (.105 / n); b.add(g.sphLo, TRS(s * .0125 + y * .07, y, s * .003, .5, s * .4, -s * .55, .0115 - i * .001, .0018, .0115 - i * .001), i % 2 ? (c1 || SAGE) : shade(c1 || SAGE, .04)); }
    b.add(g.sphLo, TRS(.01, .145, 0, 0, 0, 0, .007, .01, .002), c1 || SAGE);
  },
};
const _heads = new Map();
function head(type, c1, c2, d) { const k = [type, c1, c2, d].join('|'); if (!_heads.has(k)) { const b = new Batch(); (HEADS[type] || HEADS.blossom)(b, c1, c2, d); _heads.set(k, b); } return _heads.get(k); }
/** Names of the brick flower head types. */
export const FLOWER_TYPES = Object.keys(HEADS);

// =====================================================================================================================
// product specs (palette + flower mix follow the real product photos). entry = [type, colour, colour2, count, scale]
// =====================================================================================================================
const SPECS = {
  'thumbelina-bouquet': { wrap: ['#f1ece3', '#fffdf8'], tulle: null, bow: '#d98aa6', hs: .8, seed: 3,
    heads: [['rose', '#f07a2c', 0, 3], ['rose', '#f3b08a', 0, 3], ['rose', '#e986ad', 0, 2], ['pom', '#7a3fa3', 0, 3], ['blossom', YEL, '#f07a2c', 2], ['blossom', '#f4a7c3', YEL, 2], ['rose', '#d9342b', 0, 1], ['pom', '#f2c230', 0, 1], ['daisy', WHITE, YEL, 2]],
    tall: [['lavender', '#8a56c2', '#a77bdc', 2], ['euc', SAGE, 0, 3], ['blade', '#7fbf9c', 0, 2]], fill: [['babys', WHITE, 0, 2]], leaves: 6 },
  'wild-flower-bouquet': { wrap: ['#e2177b', '#f291bd'], tulle: '#ffffff', bow: '#f08fb9', skirt: '#f6a9c9', hs: 1, seed: 5,
    heads: [['gerbera', '#f28a1e', '#5a2d16', 1, 1.3], ['gerbera', '#d81b74', '#3a1830', 1, 1.35], ['gerbera', '#f7b41e', '#5a2d16', 1, 1.0], ['tulip', '#f7c81e', '#f28a1e', 3, 1.2], ['cornflower', '#3b5fd0', '#27307e', 4, 1.2], ['blossom', '#f4a7c3', WHITE, 3, 1.1], ['pom', '#7b4cc0', 0, 2, .85], ['daisy', WHITE, YEL, 2, 1.1]],
    tall: [['lavender', '#7b4cc0', '#9a6ddb', 5, 1.15], ['fern', GRN, 0, 4]], fill: [['babys', WHITE, 0, 3]], leaves: 5 },
  'rose-bouquet': { wrap: ['#2c2b31', '#45444b'], tulle: '#ffffff', bow: '#f2b3c8', hs: 1, seed: 7,
    heads: [['rose', '#c8102e', 0, 5, 1.3], ['rose', '#de5cae', 0, 3, 1.22]],
    tall: [['babys', WHITE, 0, 3, 1.1]], fill: [['babys', WHITE, 0, 5, 1.15]], leaves: 5 },
  'pink-bouquet': { wrap: ['#f2a7c0', '#f7c3d4'], tulle: '#ffffff', bow: '#cf6f90', hs: .9, seed: 11,
    heads: [['rose', '#ee8db2', 0, 3], ['rose', '#8a1040', 0, 2], ['pom', '#a31651', 0, 2], ['rose', '#f6bfa2', 0, 2], ['tulip', '#e86aa6', '#f7c61f', 2], ['blossom', '#f9d3df', YEL, 2], ['daisy', WHITE, YEL, 1]],
    tall: [['euc', SAGE, 0, 3], ['lavender', '#d05a9a', '#e584b6', 2]], fill: [['babys', WHITE, 0, 3]], leaves: 5 },
  'flower-bouquet': { wrap: ['#2c2b31', '#2c2a86'], tulle: null, bow: '#262c94', hs: .9, seed: 13,
    heads: [['rose', '#f6b79a', 0, 4, 1.1], ['pom', '#7d4fb3', 0, 2, 1.1], ['blossom', '#f07a2c', YEL, 2], ['daisy', WHITE, YEL, 3], ['pom', '#d6408c', 0, 1], ['blossom', '#b99be0', WHITE, 2]],
    tall: [['blade', '#3da66a', 0, 4], ['lavender', '#c73d92', '#de6fb0', 2], ['fern', GRN, 0, 2]], fill: [['babys', WHITE, 0, 2]], leaves: 5 },
  'wild-flower-box': { box: ['#f4c3cf', .11, .2], tulle: '#ffffff', bow: '#d77a9c', hs: 1, seed: 17,
    heads: [['gerbera', '#d81b74', '#3a1830', 1, 1.25], ['tulip', '#f7c81e', '#f28a1e', 3, 1.15], ['cornflower', '#3b5fd0', '#27307e', 3, 1.05], ['gerbera', '#f28a1e', '#5a2d16', 1, .95], ['blossom', '#b99be0', WHITE, 2]],
    tall: [['lavender', '#7b4cc0', '#9a6ddb', 3, 1.15], ['lavender', '#c73d92', '#de6fb0', 2, 1.1], ['fern', GRN, 0, 3], ['bell', '#6f9be0', 0, 1]], fill: [['babys', WHITE, 0, 2]], leaves: 4 },
  'petite-flower-box': { box: ['#f6bfd0', .085, .16], tulle: '#ffffff', bow: '#d2698f', hs: .95, seed: 19,
    heads: [['gerbera', '#ee6fae', '#f5b3d2', 1, 1.4], ['pom', YEL, 0, 2], ['blossom', YEL, '#f28a1e', 3], ['blossom', '#f7c9a6', YEL, 1]],
    tall: [['bell', '#6f9be0', 0, 3, 1.1], ['fern', GRN, 0, 2, .9]], fill: [], leaves: 3 },
};
/** The five bouquet variants and the two flower-box variants (same names as ASSETS.products[i].name). */
export const BOUQUETS = ['thumbelina-bouquet', 'wild-flower-bouquet', 'rose-bouquet', 'pink-bouquet', 'flower-bouquet'];
export const BOXES = ['wild-flower-box', 'petite-flower-box'];
const specOf = (v, list) => SPECS[v] && list.includes(v) ? v : (list.find(n => n.startsWith(String(v || '~'))) || list[0]);

function arrange(b, spec, look, d, A) {
  const R = prng(977 + look * 131 + spec.seed * 17), items = [], piv = A.gather, hs = (spec.hs || 1) * (A.hs || 1), mult = A.mult || 1;
  for (const [type, c1, c2, n, sc = 1] of spec.heads) { const nn = type === 'gerbera' ? n : Math.max(1, Math.round(n * mult)); for (let i = 0; i < nn; i++) items.push({ type, c1, c2, sc, k: R() }); }
  items.sort((p, q) => (q.sc > 1.19) - (p.sc > 1.19) || p.k - q.k);
  const tp = A.pivot || piv, tiltM = new THREE.Matrix4().makeTranslation(tp.x, tp.y, tp.z).multiply(new THREE.Matrix4().makeRotationX(A.tilt)).multiply(new THREE.Matrix4().makeTranslation(-tp.x, -tp.y, -tp.z));
  if (A.under) {   // dark foliage mass under the heads: gaps between flowers show leaves, not bare stems or the inside of the wrap
    b.add(G().sph, tiltM.clone().multiply(TRS(A.C.x, A.C.y - .014, A.C.z, 0, 0, 0, A.Rx * .84, A.Ry * .74, A.Rx * .84)), '#1c4a25');
    const nl = d ? 26 : 12; for (let i = 0; i < nl; i++) { const th = A.thMax * Math.sqrt((i + .5) / nl) * .92, ph = i * 2.39996 + .7, q = V(A.C.x + Math.sin(th) * Math.cos(ph) * (A.Rx - .004), A.C.y + Math.cos(th) * (A.Ry - .004), A.C.z + Math.sin(th) * Math.sin(ph) * (A.Rx - .004)).applyMatrix4(tiltM);
      b.add(G().sphLo, ALIGN(q, q.clone().sub(piv), 1, i * 1.7).multiply(TRS(0, 0, 0, 1.25, 0, 0, .017, .03, .003)), i % 3 ? GRN : (i % 3 === 1 ? GRN_D : '#58ad4c')); }
  }
  const place = (type, c1, c2, th, ph, out, sc, lean) => {
    const p = V(A.C.x + Math.sin(th) * Math.cos(ph) * (A.Rx + out), A.C.y + Math.cos(th) * (A.Ry + out), A.C.z + Math.sin(th) * Math.sin(ph) * (A.Rx + out)).applyMatrix4(tiltM);
    const dir = p.clone().sub(piv).normalize().lerp(V(0, 1, .3).normalize(), lean).normalize();
    b.merge(head(type, c1, c2, d), ALIGN(p, dir, sc, R() * 6.3));
    if (d > 0 || A.stems) b.seg(piv, p.clone().addScaledVector(dir, -.003), .0027, GRN_D);
  };
  const N = items.length;
  items.forEach((it, i) => place(it.type, it.c1, it.c2, A.thMax * Math.sqrt((i + .3) / N), i * 2.39996 + look * 1.3 + 1.57, (R() - .5) * .014, it.sc * hs, .3));
  const expand = (list) => { const o = []; for (const [type, c1, c2, n, sc = 1] of list || []) for (let i = 0; i < n; i++) o.push({ type, c1, c2, sc, k: R() }); return o.sort((p, q) => p.k - q.k); };
  const tall = expand(spec.tall); tall.forEach((t, i) => place(t.type, t.c1, t.c2, A.thMax * (.6 + R() * .34), -1.57 + ((i + .5) / tall.length - .5) * A.tallSpread + (R() - .5) * .25, .004, t.sc * (A.tall || 1), .55));
  const fill = expand(spec.fill); fill.forEach((t, i) => place(t.type, t.c1, t.c2, A.thMax * (.95 + R() * .1), 1.57 + ((i + .5) / fill.length - .5) * 2.6, .004, t.sc, .15));
  for (let i = 0; i < (spec.leaves || 0); i++) place(i % 3 === 2 ? 'blade' : 'leaf', i % 2 ? GRN : GRN_D, 0, A.thMax * 1.1, i / spec.leaves * 2 * PI + .4 + look, -.012, 1.1, 0);
}
function wrapSheet(b, color, o) {
  const { a0 = 0, a1 = 2 * PI, y0 = .03, y1 = .3, r0 = .047, R = .18, ruf = .05, nr = 6, ph = 0, pts = 0, ptAmp = .16, flare = .02, lift = 0, seg = 36, rows = 7, dark = .32, e0 = null, e1 = null, p = 1.15, pleat = .05, crk = .05 } = o;
  const full = Math.abs(a1 - a0) > 6.2;
  b.add(gridGeo(seg, rows, (u, v) => {
    const a = a0 + (a1 - a0) * u, sm = u * u * (3 - 2 * u);
    const edge = full ? 1 : e0 != null ? e0 + (e1 - e0) * sm : .76 + .24 * Math.pow(Math.sin(PI * u), .45);
    const tri = pts ? Math.pow(1 - Math.abs(((u * pts) % 1) - .5) * 2, 1.4) : .5, wv = Math.sin(a * nr + ph) + .45 * Math.sin(a * nr * 2.7 + ph * 1.7);
    const rim = y0 + (y1 - y0) * edge * (1 + ptAmp * (tri - .5)) * (1 + lift * Math.cos(a));
    const y = y0 + (rim - y0) * v, t = Math.abs((y - y0) / (y1 - y0)), pl = pleat ? Math.sin(a * 17) * Math.pow(1 - v, 1.5) : 0;
    const cn = Math.sin(a * 23 + v * 7 + ph) * Math.sin(a * 9 - v * 11 + ph * 2) + .6 * Math.sin(a * 41 - v * 5 + ph);   // fine creases
    const rr = (r0 + (R - r0) * Math.pow(t, p)) * (1 + ruf * v * wv + pleat * pl + crk * .1 * cn * v) + flare * v * v * v * (1 + .5 * wv);
    return [Math.sin(a) * rr, y + ruf * .1 * v * wv - flare * .5 * Math.pow(v, 6), -Math.cos(a) * rr, 1 - dark * (1 - v) * (1 - v) + .06 * v * wv * Math.min(1, ruf * 12) + 1.4 * pleat * pl + crk * cn * Math.min(1, v * 3)];
  }), I4, color);
}
function ribbonGeo(n, fn) { return gridGeo(n, 1, (u, v) => { const [p, wd, hw] = fn(u); return [p.x + wd.x * hw * (v * 2 - 1), p.y + wd.y * hw * (v * 2 - 1), p.z + wd.z * hw * (v * 2 - 1), .84 + .16 * Math.sin(u * 7 + 1)]; }); }
function bow(b, color, { x = 0, y = .04, z = .055, w = .16, rib = .036, tails = .14, s = 1 } = {}) {
  for (const sd of [-1, 1]) {
    b.add(ribbonGeo(16, (t) => { const sn = Math.sin(PI * t); return [V(sd * (w / 2) * Math.pow(sn, .8), .012 * sn - .014 * sn * sn + .004 * Math.sin(2 * PI * t), .03 * Math.sin(2 * PI * t) + .014 * sn), V(sd * -.22 * Math.sin(2 * PI * t), 1, 0), rib / 2 * (.62 + .5 * sn)]; }), TRS(x, y, z, 0, 0, sd * .22, s), color);
    const L = tails * (sd > 0 ? 1 : .86);
    b.add(ribbonGeo(9, (t) => [V(sd * (.012 + .05 * Math.pow(t, 1.15)), -L * t, .008 + .012 * Math.sin(t * 4 + sd) * t), V(1, sd * .3, 0).normalize(), rib / 2 * (.72 + .3 * t)]), TRS(x, y, z, 0, 0, 0, s), shade(color, -.03));
  }
  b.add(G().sph, TRS(x, y, z + .007 * s, 0, 0, 0, .0125 * s, .015 * s, .011 * s), shade(color, .03));
}

const _bq = new Map();
function buildBouquet(variant, stage, d, look) {
  const k = [variant, stage, d, look].join('|'); if (_bq.has(k)) return _bq.get(k);
  const sp = SPECS[variant], plastic = new Batch(), paper = new Batch(), tulle = new Batch(), satin = new Batch(), loose = stage === 'loose';
  const q = d === 0 ? .55 : 1, SG = (n) => Math.round(n * q);
  arrange(plastic, sp, look, d, loose ? { C: V(0, .2, -.012), Rx: .105, Ry: .085, tilt: .08, gather: V(0, .045, 0), thMax: 1.15, tallSpread: 3.6, stems: true, hs: 1.1, mult: d ? 1.2 : 1 }
    // wrapped: a wide dome that slopes down toward the front (back flowers high, front flowers low and resting on the front rim of the paper)
    : { C: V(0, .226, 0), Rx: .144, Ry: .072, tilt: .42, pivot: V(0, .226, 0), gather: V(0, .07, 0), thMax: 1.27, tallSpread: 3.9, stems: false, hs: 1.3, mult: d ? 1.75 : 1.25, tall: .84, under: true });
  if (loose) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; plastic.seg(V(Math.sin(a) * .004, .05, Math.cos(a) * .004), V(Math.sin(a) * .011, -.12, Math.cos(a) * .011), .0032, i % 2 ? GRN_D : GRN); }
    plastic.cyl(.0145, .014, '#c9a273', 0, 0, 0, 0, 0, 0, G().cyl8);
  } else {
    const [c1, c2] = sp.wrap, dk = new THREE.Color(c1).getHSL({}).l < .25 ? .1 : .28, hi = d > 1 ? 1.35 : 1;
    // a = 0 is the back (−z), a = ±π the front. Goblet profile (p < 1): opens quickly above the tie, then rises steeply. High at the back, low in front.
    wrapSheet(paper, c1, { a0: -2.0, a1: 2.0, y1: .385, R: .168, p: .8, pts: 3, nr: 4, ruf: .04, seg: SG(48 * hi), rows: SG(8), dark: dk, flare: .016 });                                          // tall back sheet
    wrapSheet(paper, c2, { a0: -1.65, a1: 1.65, y1: .345, r0: .044, R: .15, p: .8, pts: 2, ruf: .05, nr: 5, ph: 1, flare: .012, seg: SG(38 * hi), rows: SG(7), dark: dk });                       // inner back sheet
    wrapSheet(paper, c1, { a0: .95, a1: 3.52, y1: .33, e0: 1.0, e1: .53, r0: .05, R: .174, p: .8, pts: 1, ptAmp: .2, ruf: .045, nr: 4, ph: 2, flare: .02, seg: SG(38 * hi), rows: SG(7), dark: dk });      // right side sheet, crossing low in front
    wrapSheet(paper, c1, { a0: -.95, a1: -3.4, y1: .33, e0: 1.0, e1: .53, r0: .053, R: .181, p: .8, pts: 1, ptAmp: .2, ruf: .045, nr: 4, ph: 4, flare: .02, seg: SG(38 * hi), rows: SG(7), dark: dk });     // left side sheet (outermost)
    wrapSheet(paper, c2, { a0: 2.15, a1: 4.13, y1: .33, e0: .63, e1: .63, r0: .044, R: .167, p: .8, pts: 1, ptAmp: .16, ruf: .025, nr: 6, ph: 3, flare: .003, crk: .02, seg: SG(26 * hi), rows: SG(6), dark: dk });           // inner front collar in the second colour
    wrapSheet(paper, c1, { y0: -.1, y1: .05, r0: .043, R: .0485, ruf: .03, nr: 7, seg: SG(20), rows: 2, dark: 0, flare: 0, pleat: .035, crk: .02 });
    paper.cyl(.043, .003, shade(c1, -.04), 0, -.0985, 0);
    // tulle: a ruffled bowl around the FRONT 250° of the dome only (the back is hidden by the flowers), rim following the slope of the dome
    const TU = { a0: .95, a1: 2 * PI - .95, y0: .07, p: .65, lift: .25, pleat: 0, crk: .03, dark: .1 };
    if (sp.tulle && d > 0) {
      wrapSheet(tulle, sp.tulle, { ...TU, y1: .262, r0: .04, R: .118, ruf: .09, nr: 9, seg: 56, rows: 5, flare: .022, e0: 1, e1: 1 });
      wrapSheet(tulle, sp.tulle, { ...TU, y1: .255, r0: .038, R: .114, ruf: .12, nr: 13, ph: 2, seg: 56, rows: 4, flare: .022, e0: 1, e1: 1 });
      if (d > 1) wrapSheet(tulle, sp.tulle, { ...TU, y1: .243, r0: .036, R: .106, ruf: .14, nr: 7, ph: 4, seg: 56, rows: 4, flare: .02, e0: 1, e1: 1 });
    } else if (sp.tulle) wrapSheet(paper, sp.tulle, { ...TU, y1: .262, r0: .04, R: .12, ruf: .09, nr: 9, seg: 22, rows: 3, flare: .022, e0: 1, e1: 1 });
    if (sp.skirt && d > 0) wrapSheet(tulle, sp.skirt, { y0: .04, y1: -.1, r0: .05, R: .085, ruf: .13, nr: 8, seg: 30, rows: 3, dark: 0, flare: .01, pleat: 0 });
    bow(satin, sp.bow, { w: .19, rib: .046, tails: .145 });
  }
  let res;
  if (d === 0) { const all = new Batch().merge(plastic).merge(paper).merge(satin); res = { far: all.geo() }; }
  else res = { plastic: plastic.geo(), paper: paper.empty ? null : paper.geo(), tulle: tulle.empty ? null : tulle.geo(), satin: satin.empty ? null : satin.geo() };
  _bq.set(k, res); return res;
}
function addBuilt(g, res) {
  const M = MM();
  if (res.far) return void geoMesh(res.far, M.far, g);
  geoMesh(res.plastic, M.plastic, g); if (res.paper) geoMesh(res.paper, M.paper, g); if (res.satin) geoMesh(res.satin, M.satin, g);
  if (res.tulle) geoMesh(res.tulle, M.tulle, g, false).renderOrder = 2;
}

const _stemGeo = new Map();
/** One brick flower on a green stem with two leaves (to hold, to stand in a jar, to lay on a bench). Origin = bottom of the stem, upright.
 *  o: { type = 'rose' (see FLOWER_TYPES), color = '#c8102e', color2, len = .28, detail = 1 } + placement keys. */
export function flowerStem(opts = {}) {
  const o = { type: 'rose', color: '#c8102e', color2: 0, len: .28, detail: 1, ...opts }, g = root(o), k = [o.type, o.color, o.color2, o.len, o.detail].join('|');
  if (!_stemGeo.has(k)) { const b = new Batch(); b.seg(V(0, 0, 0), V(0, o.len, 0), .003, GRN_D);
    b.add(G().sphLo, TRS(.014, o.len * .45, 0, 0, 0, -.9, .009, .026, .002), GRN); b.add(G().sphLo, TRS(-.013, o.len * .62, .004, 0, .6, .95, .008, .023, .002), GRN);
    b.merge(head(o.type, o.color, o.color2, o.detail), TRS(0, o.len, 0)); _stemGeo.set(k, b.geo()); }
  geoMesh(_stemGeo.get(k), MM().plastic, g);
  g.userData.size = { w: .07, h: o.len + .04, d: .07 }; g.userData.anchors = { grip: [0, o.len * .3, 0], head: [0, o.len, 0] }; return g;
}

let _standGeo;
/** Low ceramic holder that keeps a wrapped bouquet upright on a shelf / table. Origin = centre of its base.
 *  o: { color = '#f4f1ec' } · anchors.item = [0, .112, 0] (where the bouquet's grip origin goes). */
export function bouquetStand(opts = {}) {
  const o = { color: '#f4f1ec', ...opts }, g = root(o);
  _standGeo ||= new THREE.LatheGeometry([[0, 0], [.058, 0], [.062, .004], [.062, .056], [.059, .061], [.054, .058], [.053, .012], [0, .012]].map(p => new THREE.Vector2(p[0], p[1])), 24);
  geoMesh(_standGeo, o.color === '#f4f1ec' ? MM().ceramic : mat(o.color, { roughness: .25 }), g);
  g.userData.size = { w: .124, h: .061, d: .124 }; g.userData.anchors = { item: [0, .112, 0] }; return g;
}

/** Brick-flower bouquet. Origin = the grip (hand-held contract): bottom of the wrapped handle is at y = −0.10, top of the flowers about y = +0.44, front = +z. About 0.42 wide.
 *  o: { variant = 'thumbelina-bouquet' | 'wild-flower-bouquet' | 'rose-bouquet' | 'pink-bouquet' | 'flower-bouquet' (short forms 'rose', 'pink', … work),
 *       stage = 'wrapped' | 'loose', detail = 1 (0 far / 1 normal / 2 hero), look = 0 | 1 | 2 (arrangement; random when omitted),
 *       stand = false (true: add a ceramic holder; the origin is then the centre of the holder's base) } + placement keys. */
export function bouquet(opts = {}) {
  const o = { variant: BOUQUETS[0], stage: 'wrapped', detail: 1, stand: false, ...opts }, g = root(o);
  const variant = specOf(o.variant, BOUQUETS), look = o.look ?? Math.floor(rnd() * 3), d = Math.max(0, Math.min(2, o.detail | 0));
  let inner = g;
  if (o.stand) { bouquetStand({ parent: g }); inner = new THREE.Group(); inner.position.y = .112; g.add(inner); }
  addBuilt(inner, buildBouquet(variant, o.stage === 'loose' ? 'loose' : 'wrapped', d, look % 3));
  const y0 = o.stand ? .112 : 0;
  g.userData.variant = variant; g.userData.size = { w: o.stage === 'loose' ? .3 : .42, h: o.stand ? .56 : .54, d: .38 };
  g.userData.anchors = { grip: [0, y0, 0], base: [0, y0 - .1, 0], top: [0, y0 + .44, 0], tag: [.07, y0 + .05, .07] }; return g;
}

const _boxTex = new Map(), _fb = new Map();
/** Round hat box with brick flowers standing in it, lid tucked under the box, satin bow on the front. Origin = centre of the bottom face.
 *  o: { variant = 'wild-flower-box' (Ø .22 × .20, about .45 tall with flowers) | 'petite-flower-box' (Ø .17 × .16, about .36 tall), detail = 1, look, color (box colour override) } */
export function flowerBox(opts = {}) {
  const o = { variant: BOXES[0], detail: 1, ...opts }, g = root(o), variant = specOf(o.variant, BOXES), sp = SPECS[variant];
  const [c0, r, h] = sp.box, col = o.color || c0, look = (o.look ?? Math.floor(rnd() * 3)) % 3, d = Math.max(0, Math.min(2, o.detail | 0)), M = MM();
  if (!_boxTex.has(col)) _boxTex.set(col, texMat(canvasTex(1024, 256, (c, w, hh) => {
    c.fillStyle = col; c.fillRect(0, 0, w, hh); const gr = c.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(120,40,70,.10)'); c.fillStyle = gr; c.fillRect(0, 0, w, hh);
    c.fillStyle = shade(col, -.08); c.fillRect(0, hh - 44, w, 44); c.fillStyle = '#c9a24a'; c.fillRect(0, hh - 47, w, 3);
    c.fillStyle = '#b98a2e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 44px ${FONT_SERIF}`; try { c.letterSpacing = '10px'; } catch (e) {}
    for (const x of [w * .25, w * .75]) c.fillText('AYASHA BLOOMS', x, hh - 86); try { c.letterSpacing = '0px'; } catch (e) {}
  }), { roughness: .7 }));
  const body = geoMesh(new THREE.CylinderGeometry(r, r * .97, h, 40, 1, true), _boxTex.get(col), g); body.position.y = h / 2; body.rotation.y = PI / 2;
  const k = [variant, d, look, col].join('|');
  if (!_fb.has(k)) {
    const plastic = new Batch(), paper = new Batch(), tulle = new Batch(), satin = new Batch();
    paper.cyl(r * .975, .004, shade(col, -.05), 0, .002, 0, 0, 0, 0, G().cyl20); paper.cyl(r + .004, .034, shade(col, -.03), 0, .017, 0, 0, 0, 0, G().cyl20);
    paper.cyl(r * .985, .004, '#3b5a35', 0, h - .03, 0, 0, 0, 0, G().cyl20);
    wrapSheet(d ? tulle : paper, sp.tulle, { y0: h - .03, y1: h + .05, r0: r * .75, R: r + .028, ruf: .13, nr: 9, seg: 40, rows: 3, dark: .1, flare: .006 });
    if (d) wrapSheet(tulle, sp.tulle, { y0: h - .03, y1: h + .035, r0: r * .6, R: r + .012, ruf: .15, nr: 11, ph: 2, seg: 40, rows: 2, dark: .1, flare: .004 });
    arrange(plastic, sp, look, d, { C: V(0, h + .012, 0), Rx: r * 1.16, Ry: .1, tilt: .1, gather: V(0, h - .07, 0), thMax: 1.24, tallSpread: 4.2, stems: true, hs: 1.2, mult: d ? 1.5 : 1.1, tall: 1.1, under: true });
    bow(satin, sp.bow, { y: h * .74, z: r + .006, w: r * 1.55, rib: .034, tails: h * .7 });
    _fb.set(k, d ? { plastic: plastic.geo(), paper: paper.geo(), tulle: tulle.geo(), satin: satin.geo() } : { far: new Batch().merge(plastic).merge(paper).merge(satin).geo() });
  }
  addBuilt(g, _fb.get(k));
  g.userData.variant = variant; g.userData.size = { w: 2 * r + .08, h: h + .27, d: 2 * r + .08, boxR: r, boxH: h };
  g.userData.anchors = { grip: [0, 0, 0], top: [0, h + .27, 0], tag: [r + .03, 0, r * .6] }; return g;
}

// =====================================================================================================================
// kit boxes (one atlas texture + one material per product; 1 draw call per box, instanced in the stock bays)
// =====================================================================================================================
const KW = .38, KH = .26, KD = .09, KSIZE = { S: .8, M: 1, L: 1.2 };
const INFO = { 'thumbelina-bouquet': ['Thumbelina', 'Bouquet', 'BOUQUET', 612], 'wild-flower-bouquet': ['Wild Flower', 'Bouquet', 'BOUQUET', 748], 'wild-flower-box': ['Wild Flower', 'Box', 'FLOWER BOX', 520],
  'rose-bouquet': ['Rose', 'Bouquet', 'BOUQUET', 486], 'pink-bouquet': ['Pink', 'Bouquet', 'BOUQUET', 655], 'flower-bouquet': ['Flower', 'Bouquet', 'BOUQUET', 702], 'petite-flower-box': ['Petite', 'Flower Box', 'FLOWER BOX', 298] };
/** Product names in kit-box order (index = `product` option of kitBox). */
export const PRODUCTS = Object.keys(INFO);
const productIndex = (p) => typeof p === 'number' ? ((p % PRODUCTS.length) + PRODUCTS.length) % PRODUCTS.length : Math.max(0, PRODUCTS.findIndex(n => n === p || n.startsWith(String(p || '~'))));
const BRICKS = ['#e04f7f', '#f28cb1', '#f7c61f', '#f28a1e', '#3f9a3c', '#7b4cc0', '#3b5fd0', '#f8f6f1', '#c8102e', '#8fbaa3'];
const _kitMat = [];
let _kitGeo;
function kitGeo() {
  if (_kitGeo) return _kitGeo;
  const g = new THREE.BoxGeometry(KW, KH, KD), uv = g.attributes.uv;
  const set = (face, r, rot) => { for (let i = 0; i < 4; i++) { const k = face * 4 + i; let u = uv.getX(k), v = uv.getY(k); if (rot) [u, v] = [v, 1 - u]; uv.setXY(k, (r[0] + u * (r[2] - r[0])) / 2048, 1 - (r[3] - v * (r[3] - r[1])) / 1024); } };
  set(0, [1024, 700, 1536, 877], true); set(1, [1024, 700, 1536, 877], true); set(2, [0, 700, 1024, 862]); set(3, [0, 862, 1024, 1024]); set(4, [0, 0, 1024, 700]); set(5, [1024, 0, 2048, 700]);
  return (_kitGeo = g);
}
function kitMat(pi) {
  if (_kitMat[pi]) return _kitMat[pi];
  const name = PRODUCTS[pi], [n1, n2, bm, pcs] = INFO[name], P = ASSETS.products.find(p => p.name === name) || ASSETS.products[pi % Math.max(1, ASSETS.products.length)];
  const accent = [PLUM, '#c2176c', '#b65a7c', '#2a2226', '#c75a85', '#2b2a86', '#c9668f'][pi];
  const tex = canvasTex(2048, 1024, (c) => {
    const T = (t, x, y, font, color, align = 'left', sp = 0, maxW = 0) => { c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; try { c.letterSpacing = sp + 'px'; } catch (e) {} if (maxW && c.measureText(t).width > maxW) { c.save(); c.translate(x, y); c.scale(maxW / c.measureText(t).width, 1); c.fillText(t, 0, 0); c.restore(); } else c.fillText(t, x, y); try { c.letterSpacing = '0px'; } catch (e) {} };
    c.fillStyle = CREAM; c.fillRect(0, 0, 2048, 1024);
    // ---- FRONT (0,0)-(1024,700)
    const gr = c.createLinearGradient(0, 0, 1024, 700); gr.addColorStop(0, '#fffaf4'); gr.addColorStop(1, '#f6e3e6'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 700);
    c.save(); c.beginPath(); c.roundRect(30, 26, 396, 594, 16); c.clip(); if (P?.img) c.drawImage(P.img, 30, 26, 396, 594); else { c.fillStyle = BLUSH; c.fillRect(30, 26, 396, 594); } c.restore();
    c.strokeStyle = accent; c.lineWidth = 5; c.beginPath(); c.roundRect(30, 26, 396, 594, 16); c.stroke();
    if (ASSETS.wordmark) c.drawImage(ASSETS.wordmark, 462, 30, 468, 104);
    T(n1, 466, 232, `700 ${n1.length > 9 ? 96 : 112}px ${FONT_SERIF}`, PLUM_DARK, 'left', 0, 530); T(n2, 468, 330, `italic 500 82px ${FONT_SERIF}`, accent, 'left', 0, 530);
    c.fillStyle = GOLD; c.fillRect(468, 384, 120, 6);
    T(`BRICK ${bm} SET`, 468, 428, `700 30px ${FONT_SANS}`, INK, 'left', 4, 520); T('Brick flower building kit', 468, 470, `400 28px ${FONT_SANS}`, '#6b5560', 'left', 0, 520);
    c.fillStyle = GOLD; c.beginPath(); c.roundRect(466, 520, 330, 76, 38); c.fill(); T(`${pcs} PIECES`, 631, 560, `700 32px ${FONT_SANS}`, INK, 'center', 1, 290);
    c.fillStyle = accent; c.beginPath(); c.arc(920, 558, 52, 0, 7); c.fill(); T('8+', 920, 560, `700 46px ${FONT_SANS}`, '#fff', 'center');
    c.fillStyle = PLUM; c.fillRect(0, 640, 1024, 60); T('BUILD IT YOURSELF  ·  FLOWERS THAT LAST FOREVER', 512, 671, `600 25px ${FONT_SANS}`, CREAM, 'center', 3, 960);
    // ---- BACK (1024,0)-(2048,700)
    c.fillStyle = '#fbeef0'; c.fillRect(1024, 0, 1024, 700); c.fillStyle = PLUM; c.fillRect(1024, 0, 1024, 84); T('CONTENTS', 1064, 44, `700 34px ${FONT_SANS}`, CREAM, 'left', 5);
    if (ASSETS.logoMark) c.drawImage(ASSETS.logoMark, 1946, 8, 68, 68);
    const R = prng(31 + pi * 7);
    for (let i = 0; i < 10; i++) { const x = 1064 + (i % 5) * 122, y = 126 + Math.floor(i / 5) * 128; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, y, 106, 110, 10); c.fill();
      c.fillStyle = BRICKS[(i + pi) % BRICKS.length]; c.beginPath(); c.roundRect(x + 22, y + 26, 62, 36, 6); c.fill(); c.beginPath(); c.arc(x + 38, y + 24, 9, 0, 7); c.arc(x + 68, y + 24, 9, 0, 7); c.fill(); T(`${8 + Math.floor(R() * 60)}×`, x + 53, y + 88, `600 24px ${FONT_SANS}`, INK, 'center'); }
    ['Pasang', 'Susun', 'Balut'].forEach((s, i) => { const x = 1740 + i * 0, y = 150 + i * 92; c.fillStyle = accent; c.beginPath(); c.arc(1724, y, 30, 0, 7); c.fill(); T(String(i + 1), 1724, y + 2, `700 32px ${FONT_SANS}`, '#fff', 'center'); T(s, 1770, y - 12, `700 30px ${FONT_SANS}`, INK); T(['Assemble', 'Arrange', 'Wrap'][i], 1770, y + 20, `italic 500 26px ${FONT_SERIF}`, '#6b5560'); });
    T('Set ini mengandungi kepingan bata kecil. Tidak sesuai untuk kanak-kanak bawah 3 tahun.', 1064, 440, `400 22px ${FONT_SANS}`, '#6b5560', 'left', 0, 900);
    T('Contains small brick parts. Not suitable for children under 3 years.', 1064, 472, `italic 500 24px ${FONT_SERIF}`, '#6b5560', 'left', 0, 900);
    c.fillStyle = '#fff'; c.fillRect(1064, 520, 250, 130); c.fillStyle = INK; let bx = 1080; while (bx < 1296) { const bw = 2 + Math.floor(R() * 5); c.fillRect(bx, 532, bw, 88); bx += bw + 2 + Math.floor(R() * 4); } T(`9 55${pi}12 30${pcs} 7`, 1189, 636, `500 18px ${FONT_SANS}`, INK, 'center');
    if (ASSETS.wordmark) c.drawImage(ASSETS.wordmark, 1560, 540, 430, 96); T('Bangi, Selangor  ·  ayashablooms.com', 1775, 664, `500 22px ${FONT_SANS}`, PLUM, 'center');
    // ---- long side A (0,700)-(1024,862): plum band
    c.fillStyle = PLUM; c.fillRect(0, 700, 1024, 162); if (ASSETS.wordmarkLight) c.drawImage(ASSETS.wordmarkLight, 24, 728, 432, 96);
    T(`${n1} ${n2}`, 1000, 762, `700 56px ${FONT_SERIF}`, CREAM, 'right', 0, 500); T(`${pcs} pcs`, 1000, 822, `500 26px ${FONT_SANS}`, BLUSH, 'right', 2);
    // ---- long side B (0,862)-(1024,1024): light band with accent
    c.fillStyle = '#fff7f1'; c.fillRect(0, 862, 1024, 162); c.fillStyle = accent; c.fillRect(0, 862, 26, 162); c.fillRect(0, 1010, 1024, 14);
    T(`${n1} ${n2}`, 56, 922, `700 62px ${FONT_SERIF}`, PLUM_DARK, 'left', 0, 620); T(`${bm} BRICK SET  ·  BRICK FLOWER KIT`, 58, 978, `600 24px ${FONT_SANS}`, INK, 'left', 3, 620);
    if (ASSETS.logoBadge) c.drawImage(ASSETS.logoBadge, 880, 878, 116, 116);
    // ---- short end (1024,700)-(1536,877)
    c.fillStyle = accent; c.fillRect(1024, 700, 512, 177); if (ASSETS.logoBadge) c.drawImage(ASSETS.logoBadge, 1046, 730, 116, 116);
    T(n1, 1184, 766, `700 54px ${FONT_SERIF}`, '#fff', 'left', 0, 330); T(n2, 1184, 822, `italic 500 40px ${FONT_SERIF}`, '#fff', 'left', 0, 330);
    c.fillStyle = '#e7d8c4'; c.fillRect(1536, 700, 512, 324);
  });
  return (_kitMat[pi] = texMat(tex, { roughness: .5 }));
}
const _bagMat = [];
function partBag(parent, i, x, y, z, ry, s = 1) {
  if (!_bagMat[i]) { const R = prng(53 + i * 13), fam = [['#e04f7f', '#f28cb1', '#f7c0d4'], ['#3f9a3c', '#2c7434', '#8fbaa3'], ['#f7c61f', '#f28a1e', '#f6b79a'], ['#7b4cc0', '#3b5fd0', '#b99be0'], ['#f8f6f1', '#e9e2d6', '#f28cb1']][i % 5];
    _bagMat[i] = texMat(canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#eef0f2'; c.fillRect(0, 0, w, h); for (let k = 0; k < 150; k++) { c.fillStyle = pick(fam, R()); c.save(); c.translate(R() * w, R() * h); c.rotate(R() * 3); c.fillRect(-7, -4, 14, 8); c.restore(); }
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); }), { roughness: .18 }); }
  const m = mesh(G().rbox, _bagMat[i], x, y, z, parent); m.scale.set(.115 * s, .034 * s, .085 * s); m.rotation.y = ry; return m;
}
/** Retail kit box (S .30×.21×.07 · M .38×.26×.09 · L .46×.31×.11), printed with the real product photo and logo.
 *  Default: standing upright, printed front toward +z, origin = centre of the bottom face.
 *  o: { product = 0 (index 0–6 or name, see PRODUCTS), size = 'M', flat = false (lying, front face up, top of the print toward −z),
 *       open = false (lying open: tray with bags of brick parts + booklet, lid propped behind it) } */
export function kitBox(opts = {}) {
  const o = { product: 0, size: 'M', flat: false, open: false, ...opts }, g = root(o), s = KSIZE[o.size] || 1, pi = productIndex(o.product);
  const w = KW * s, h = KH * s, d = KD * s;
  if (o.open) {
    const b = new Batch(), cb = '#eadcc6', t = .004;
    b.box(w, t, h, cb, 0, t / 2, 0); for (const sz of [-1, 1]) b.box(w, d, t, sz > 0 ? shade(cb, .03) : cb, 0, d / 2, sz * (h / 2 - t / 2)); for (const sx of [-1, 1]) b.box(t, d, h, cb, sx * (w / 2 - t / 2), d / 2, 0);
    b.mesh(MM().paint, g);
    const P = [[-.11, .05, .2], [.02, -.05, -.3], [.12, .05, .5], [-.1, -.06, 1.2], [.04, .055, -.1]];
    P.forEach(([x, z, ry], i) => { const m = partBag(g, i, x * s, d * .32 + i * .008 * s, z * s, ry, s); m.rotation.z = (i - 2) * .06; });
    const lid = mesh(kitGeo(), kitMat(pi), 0, h / 2 * Math.cos(.3) + .002, -h / 2 - .035 * s - h / 2 * Math.sin(.3), g); lid.scale.set(s, s, s * .4); lid.rotation.x = -.3;
    g.userData.size = { w, h: h, d: h + .14 * s };
  } else {
    const m = mesh(kitGeo(), kitMat(pi), 0, o.flat ? d / 2 : h / 2, 0, g); m.scale.setScalar(s); if (o.flat) m.rotation.x = -PI / 2;
    g.userData.size = o.flat ? { w, h: d, d: h } : { w, h, d };
  }
  g.userData.product = PRODUCTS[pi]; g.userData.anchors = { grip: [0, 0, 0], top: [0, g.userData.size.h, 0] }; return g;
}
/** Instanced kit boxes: list = [{ p, x, y, z, ry, flat }] (y = bottom of the box). At most 7 draw calls whatever the count. */
function kitInstances(parent, list) {
  const by = new Map(); for (const it of list) { if (!by.has(it.p)) by.set(it.p, []); by.get(it.p).push(it); }
  for (const [p, arr] of by) { const im = new THREE.InstancedMesh(kitGeo(), kitMat(p), arr.length); im.castShadow = im.receiveShadow = true;
    arr.forEach((it, i) => im.setMatrixAt(i, TRS(it.x, it.y + (it.flat ? KD / 2 : KH / 2), it.z, it.flat ? -PI / 2 : 0, it.ry || 0, 0))); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); parent.add(im); }
}
/** A neat pile of flat kit boxes (size M). o: { n = 4, product (index / name; mixed when omitted), jitter = .05 }. Origin = floor centre. */
export function kitStack(opts = {}) {
  const o = { n: 4, jitter: .05, ...opts }, g = root(o), list = [], p0 = o.product == null ? null : productIndex(o.product);
  for (let i = 0; i < o.n; i++) list.push({ p: p0 ?? Math.floor(rnd() * 7), x: (rnd() - .5) * .02, y: i * KD, z: (rnd() - .5) * .02, ry: (rnd() - .5) * 2 * o.jitter, flat: true });
  kitInstances(g, list); g.userData.size = { w: KW, h: o.n * KD, d: KH }; g.userData.anchors = { top: [0, o.n * KD, 0] }; return g;
}

// =====================================================================================================================
// hand-over items
// =====================================================================================================================
const _tagTex = new Map();
/** Order tag card (true size .10 × .062 m, upright in the x–y plane, text toward +z). Origin = centre of the card's bottom edge.
 *  o: { no = 'AB-1042', name = 'Farah', method = 'PICKUP' | 'HANTAR', time = '3:00 PM', lean = 0 (radians, leans back), string = false (loop of twine on top) } */
export function orderTag(opts = {}) {
  const o = { no: 'AB-1042', name: 'Farah', method: 'PICKUP', time: 'Today', lean: 0, string: false, ...opts }, g = root(o);
  const cour = /^(kurier|courier)/i.test(o.method), del = /^(hantar|deliver)/i.test(o.method);
  const badge = cour ? 'COURIER' : del ? 'DELIVERY' : 'PICKUP';
  const k = [o.no, o.name, badge, o.time].join('|'), col = cour ? '#1e7874' : del ? '#c8962a' : PLUM;
  if (!_tagTex.has(k)) {
    if (_tagTex.size >= 60) {
      const oldestKey = _tagTex.keys().next().value;
      const oldTex = _tagTex.get(oldestKey);
      _tagTex.delete(oldestKey);
      if (oldTex) {
        const cm = _cardMat.get(oldTex.uuid);
        if (cm) { cm.dispose?.(); _cardMat.delete(oldTex.uuid); }
        oldTex.dispose?.();
      }
    }
    _tagTex.set(k, canvasTex(512, 320, (c, w, h) => {
    c.fillStyle = '#fffaf2'; c.fillRect(0, 0, w, h); c.fillStyle = col; c.fillRect(8, 8, w - 16, 84); c.strokeStyle = col; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = del ? INK : CREAM; c.font = `700 44px ${FONT_SANS}`; try { c.letterSpacing = '3px'; } catch (e) {}
    c.fillText(badge, 28, 52); try { c.letterSpacing = '0px'; } catch (e) {}
    c.fillStyle = INK; c.font = `700 92px ${FONT_SANS}`; c.fillText(o.no, 28, 152);
    c.font = `700 62px ${FONT_SERIF}`; c.fillStyle = INK; c.fillText(o.name, 28, 232, 300); c.font = `700 38px ${FONT_SANS}`; c.fillStyle = PLUM_DARK; c.textAlign = 'right'; c.fillText(o.time, w - 28, 236);
    c.fillStyle = col; c.fillRect(28, 276, w - 56, 4); if (ASSETS.logoMark) c.drawImage(ASSETS.logoMark, w - 104, 104, 80, 80);
  }));
  }
  const piv = new THREE.Group(); piv.rotation.x = -o.lean; g.add(piv);
  card(_tagTex.get(k), .1, .062, { parent: piv, y: .031, t: .0015, shadow: false, back: true });
  if (o.string) { const s = mesh(G().torus, MM().ceramic, -.038, .066, 0, piv); s.scale.setScalar(.011); s.castShadow = false; }
  g.userData.size = { w: .1, h: .062, d: .002 }; g.userData.anchors = { grip: [0, .062, 0] }; return g;
}
const _bagTex = new Map(), BAG = { S: [.2, .25, .1], M: [.26, .32, .12], L: [.32, .4, .14] };
/** Paper carrier bag with the real logo and rope handles. Origin = top of the handle loop (hand-held contract); the bag hangs below it.
 *  o: { size = 'M' (S .20×.25×.10 · M .26×.32×.12 · L .32×.40×.14), color = '#fbf5ee' (use '#c9a273' for kraft, PLUM for a dark bag),
 *       fill = true (blush tissue paper peeking out), stand = false (true: origin at the centre of the bag's base, for shelves / counters) } */
export function paperBag(opts = {}) {
  const o = { size: 'M', color: '#fbf5ee', fill: true, stand: false, ...opts }, g = root(o), [w, h, d] = BAG[o.size] || BAG.M, hr = w * .19;
  const dark = new THREE.Color(o.color).getHSL({}).l < .45, k = o.color + (o.size || 'M');
  if (!_bagTex.has(k)) _bagTex.set(k, canvasTex(512, Math.round(512 * h / w), (c, cw, ch) => {
    c.fillStyle = o.color; c.fillRect(0, 0, cw, ch); c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(0, 0, cw, ch * .09); c.fillRect(cw * .5 - 1, 0, 2, ch);
    const b = ASSETS.logoBadge, wm = dark ? ASSETS.wordmarkLight : ASSETS.wordmark;
    if (b) c.drawImage(b, cw * .31, ch * .2, cw * .38, cw * .38); if (wm) c.drawImage(wm, cw * .14, ch * .2 + cw * .44, cw * .72, cw * .16);
    c.fillStyle = dark ? CREAM : PLUM; c.textAlign = 'center'; c.font = `italic 500 ${cw * .058}px ${FONT_SERIF}`; c.fillText('Brick blooms, crafted with love', cw / 2, ch * .2 + cw * .7);
    c.fillStyle = dark ? GOLD : PLUM; c.fillRect(cw * .3, ch * .92, cw * .4, 3);
  }));
  const inner = new THREE.Group(); inner.position.y = o.stand ? 0 : -(h + hr + .004); g.add(inner);
  const bodyGeo = printedGeo(w, h, d, true); bodyGeo.userData.disposable = true;
  const tex = _bagTex.get(k); mesh(bodyGeo, _cardMat.get(tex.uuid) || (_cardMat.set(tex.uuid, texMat(tex, { roughness: .8 })), _cardMat.get(tex.uuid)), 0, h / 2, 0, inner);
  const b = new Batch(); b.box(w - .006, .003, d - .006, shade(o.color, dark ? -.05 : -.25), 0, h - .004, 0);
  for (const sz of [-1, 1]) b.add(G().arc, TRS(0, h - .004, sz * (d / 2 - .012), sz * -.12, 0, 0, hr, hr * 1.08, hr), dark ? '#e9dcc8' : '#b9925e');
  const pm = b.mesh(MM().paper, inner); if (pm?.geometry) pm.geometry.userData.disposable = true;
  if (o.fill) { const tb = new Batch(); wrapSheet(tb, '#f9d5e0', { y0: h - .06, y1: h + .045, r0: d * .28, R: d * .47, ruf: .2, nr: 6, seg: 24, rows: 3, dark: .12, flare: 0, pleat: 0, pts: 4, ptAmp: .5, a0: .001, a1: 6.25 }); const fm = tb.mesh(MM().paper, inner); fm.scale.x = w / d * .8; if (fm?.geometry) fm.geometry.userData.disposable = true; }
  g.userData.size = { w, h: h + hr, d }; g.userData.anchors = { grip: [0, o.stand ? h + hr + .004 : 0, 0], base: [0, o.stand ? 0 : -(h + hr + .004), 0] }; return g;
}
/** Small acrylic table sign holder with a printed card. Origin = centre of its base. o: { text = 'SIAP', sub = 'Ready', w = .3, h = .16, bg = PLUM } */
export function tableSign(opts = {}) {
  const o = { text: 'READY', sub: 'Pick up', w: .3, h: .16, bg: PLUM, ...opts }, g = root(o);
  const b = new Batch(); b.box(o.w + .02, .008, .07, '#e8ecef', 0, .004, 0); b.box(o.w + .012, o.h + .012, .003, '#dfe6ea', 0, o.h / 2 + .012, -.006, -.16); b.mesh(MM().ceramic, g);
  card(stationTex(o.text, o.sub, o.w / o.h, o.bg), o.w, o.h, { parent: g, y: o.h / 2 + .013, z: -.002, rx: -.16, t: .003 });
  g.userData.size = { w: o.w + .02, h: o.h + .02, d: .07 }; g.userData.anchors = { top: [0, o.h + .02, 0] }; return g;
}

// =====================================================================================================================
// stations
// =====================================================================================================================
const NAMES = ['Farah', 'Aiman', 'Siti', 'Hafiz', 'Nurul', 'Mei Ling', 'Priya', 'Daniel', 'Aina', 'Zul', 'Amira', 'Kavita', 'Izzah', 'Wei Jie', 'Haziq', 'Sarah'];
let _tagNo = 1042;
const nextTag = (extra = {}) => { const i = _tagNo++; return { no: 'AB-' + i, name: NAMES[i % NAMES.length], method: i % 3 === 0 ? 'HANTAR' : 'PICKUP', time: `${1 + (i * 7) % 9}:${['00', '30', '15', '45'][i % 4]} PM`, ...extra }; };

/** STOK KIT: steel boltless shelving bay with timber boards, full of kit boxes. Origin = floor centre, back (−z) goes against the wall.
 *  o: { w = 1.2, d = .5, h = 2.2, levels = 5, fill = .9 (0–1), sign = true, signText = 'STOK KIT', signSub = 'Kit stock',
 *       metal = '#3a444f', beam = metal, board = '#d7b889', products = [0…6] (which kits to mix) } */
export function stockBay(opts = {}) {
  const o = { w: 1.2, d: .5, h: 2.2, levels: 5, fill: .9, sign: true, signText: 'KIT STOCK', signSub: 'Brick kit boxes', metal: '#3a444f', board: '#d7b889', ...opts }, g = root(o);
  const { w, d, h } = o, bm = new Batch(), beam = o.beam || o.metal, px = w / 2 - .025, pz = d / 2 - .025, top = h - (o.sign ? .24 : .02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bm.box(.05, h, .05, o.metal, sx * px, h / 2, sz * pz); bm.box(.075, .006, .075, '#22262b', sx * px, .003, sz * pz); }
  const y0 = .13, n = Math.max(2, o.levels), step = (top - .36 - y0) / (n - 1), levels = [], wm = woodMat(o.board, [w / 1.6, .5]);
  for (let i = 0; i < n; i++) { const y = y0 + i * step; levels.push(y);
    box(w - .11, .024, d - .012, wm, 0, y - .012, 0, g);
    for (const sz of [-1, 1]) bm.box(w - .1, .05, .028, beam, 0, y - .049, sz * (pz + .001)); for (const sx of [-1, 1]) bm.box(.028, .04, d - .1, o.metal, sx * px, y - .044, 0); }
  for (const sx of [-1, 1]) for (let i = 0; i < n - 1; i++) bm.seg(V(sx * px, levels[i], (i % 2 ? 1 : -1) * (pz - .02)), V(sx * px, levels[i + 1] - .06, (i % 2 ? -1 : 1) * (pz - .02)), .009, o.metal, G().cyl6);
  bm.seg(V(-px, levels[0], -pz - .02), V(px, levels[n - 1], -pz - .02), .008, o.metal, G().cyl6); bm.seg(V(px, levels[0], -pz - .02), V(-px, levels[n - 1], -pz - .02), .008, o.metal, G().cyl6);
  bm.box(w - .1, .04, .028, o.metal, 0, h - .02, -pz); bm.mesh(MM().metal, g);
  // kit boxes
  const list = [], prods = o.products || [0, 1, 2, 3, 4, 5, 6], iw = w - .13, zf = d / 2 - .035, clear = step - .08;
  levels.forEach((y, li) => { const cl = li === n - 1 ? Math.min(.36, h - y - (o.sign ? .26 : 0)) : clear; let x = -iw / 2;
    while (x < iw / 2 - .09) {
      if (rnd() > o.fill) { x += .12 + rnd() * .2; continue; }
      const kind = rnd(), p = pick(prods), room = iw / 2 - x;
      if (kind < .42 && room >= .39 && cl >= KH) { const nd = Math.max(1, Math.min(3, Math.floor((d - .08) / .1))); for (let k = 0; k < nd; k++) list.push({ p, x: x + .195, y, z: zf - KD / 2 - k * .1, ry: k ? 0 : (rnd() - .5) * .06 }); x += .4; }
      else if (kind < .76 && room >= .39) { const ns = 1 + Math.floor(rnd() * Math.min(4, Math.floor(cl / KD))); for (let k = 0; k < ns; k++) list.push({ p: rnd() < .7 ? p : pick(prods), x: x + .195 + (rnd() - .5) * .012, y: y + k * KD, z: zf - KH / 2 - .01, ry: (rnd() - .5) * .07, flat: true });
        if (d >= .48 + .0) { /* depth is used by the single row */ } x += .4; }
      else if (cl >= KH && d >= KW + .06) { const ns = Math.min(Math.floor(room / .094), 2 + Math.floor(rnd() * 3)); for (let k = 0; k < ns; k++) list.push({ p: k && rnd() < .5 ? pick(prods) : p, x: x + .047 + k * .094, y, z: zf - KW / 2, ry: PI / 2 }); x += ns * .094 + .012; }
      else x += .1;
    } });
  kitInstances(g, list);
  if (o.sign) card(stationTex(o.signText, o.signSub, (w - .1) / .2), w - .1, .2, { parent: g, y: h - .11, z: d / 2 + .004, t: .012 });
  g.userData.size = { w, h, d, innerW: iw, innerD: d - .06, boxes: list.length };
  g.userData.anchors = { levels, worker: { x: 0, z: d / 2 + .55, ry: PI }, customer: { x: 0, z: d / 2 + .55, ry: PI }, top: levels[Math.min(2, n - 1)], sign: [0, h - .11, d / 2] }; return g;
}
function wall(make, o, signText, signSub) {
  const g = root(o), bays = Math.max(1, o.bays | 0), w = o.w, gap = o.gap || 0, total = bays * w + (bays - 1) * gap, xs = [];
  for (let i = 0; i < bays; i++) { const x = -total / 2 + w / 2 + i * (w + gap); xs.push(x); make({ ...o, parent: g, x, y: 0, z: 0, ry: 0, s: 1, sign: o.sign && o.signs === 'each' }); }
  if (o.sign && o.signs !== 'each') { const sw = Math.min(total - .1, Math.max(1.1, total * .5)); card(stationTex(signText, signSub, sw / .22), sw, .22, { parent: g, y: o.h - .12, z: o.d / 2 + .006, t: .014 }); }
  g.userData.size = { w: total, h: o.h, d: o.d }; g.userData.bays = g.children.filter(c => c.isGroup);
  g.userData.anchors = { bays: xs, levels: g.userData.bays[0].userData.anchors.levels, worker: { x: 0, z: o.d / 2 + .55, ry: PI }, customer: { x: 0, z: o.d / 2 + .9, ry: PI } }; return g;
}
/** A run of stock bays along x with one wide `STOK KIT` header. o: { bays = 4, gap = 0, signs = 'one' | 'each', …all stockBay options }. Origin = floor centre of the run. */
export function stockWall(opts = {}) { const o = { bays: 4, w: 1.2, d: .5, h: 2.2, sign: true, ...opts }; return wall(stockBay, o, o.signText || 'KIT STOCK', o.signSub || 'Brick kit boxes'); }

/** SIAP: display shelving for finished orders: wrapped bouquets in holders, flower boxes and paper bags, each with an order tag; LED strip under every shelf.
 *  o: { w = 1.2, d = .45, h = 2.2, levels = 3 (full-size items; 4 or more scales them down), fill = .85, sign = true, signText = 'SIAP', signSub = 'Ready for pickup',
 *       wood = '#c9a47a' (side panels), board = '#f6f2ec' (shelves), back = '#f3dfe3', lit = true, detail = 1, tags = true } */
export function readyBay(opts = {}) {
  const o = { w: 1.2, d: .45, h: 2.2, levels: 3, fill: .85, sign: true, signText: 'READY', signSub: 'Ready for pickup', wood: '#c9a47a', board: '#f6f2ec', back: '#f3dfe3', lit: true, detail: 1, tags: true, ...opts }, g = root(o);
  const { w, d, h } = o, bp = new Batch(), wm = woodMat(o.wood, [.4, h / 1.5]), n = Math.max(1, o.levels), hd = o.sign ? .2 : .04, base = .09, step = (h - base - hd) / n, levels = [];
  for (const sx of [-1, 1]) { const p = box(.03, h, d, wm, sx * (w / 2 - .015), h / 2, 0, g); p.rotation.y = 0; }
  bp.box(w - .06, h - base, .012, o.back, 0, base + (h - base) / 2, -d / 2 + .006); bp.box(w - .06, base, d - .03, shade(o.wood, -.12), 0, base / 2, -.005); bp.box(w - .06, .03, d, o.board, 0, h - .015, 0);
  if (o.sign) bp.box(w - .06, hd - .03, .02, shade(o.wood, -.05), 0, h - .03 - (hd - .03) / 2, d / 2 - .01);
  for (let i = 0; i < n; i++) { const y = base + i * step + .028; levels.push(y); bp.box(w - .06, .028, d - .02, o.board, 0, y - .014, .0); bp.box(w - .06, .034, .012, shade(o.board, -.06), 0, y - .017, d / 2 - .006); }
  bp.mesh(MM().paint, g);
  if (o.lit) for (let i = 0; i < n; i++) { const y = (i === n - 1 ? h - hd : levels[i + 1] - .028) - .005, s = mesh(G().box, MM().bulb, 0, y, d / 2 - .05, g); s.scale.set(w - .1, .006, .014); s.castShadow = false; }
  const clear = step - .04, slots = Math.max(1, Math.floor((w - .06) / .37)), sw = (w - .06) / slots, bs = Math.min(1, (clear - .01) / .56, sw / .4), items = [], slotCoords = [];
  levels.forEach((y, li) => { for (let k = 0; k < slots; k++) { const x = -(w - .06) / 2 + sw * (k + .5), z = Math.min(.03, d / 2 - .21 * bs) + ((k + li) % 2 ? -.014 : .014);
    slotCoords.push({ x, y, z, tagX: x + sw * .3, tagZ: d / 2 - .03, clear, bs, sw });
    if (rnd() > o.fill) continue; const r = rnd(); let it;
    if (r < .58) it = bouquet({ parent: g, x, y, z, s: bs, variant: pick(BOUQUETS), stand: true, detail: o.detail, ry: (rnd() - .5) * .3 });
    else if (r < .8) { const v = pick(BOXES), fs = Math.min(1, (clear - .01) / (v === BOXES[0] ? .48 : .44)); it = flowerBox({ parent: g, x, y, z, s: fs, variant: v, detail: o.detail, ry: (rnd() - .5) * .3 }); }
    else { const sz = clear > .43 ? 'M' : 'S'; it = paperBag({ parent: g, x, y, z, size: sz, stand: true, color: pick(['#fbf5ee', '#c9a273', BLUSH]), s: Math.min(1, (clear - .01) / (sz === 'M' ? .37 : .29)), ry: (rnd() - .5) * .3 }); }
    items.push(it);
    if (o.tags) orderTag({ parent: g, x: x + sw * .3, y, z: d / 2 - .03, lean: .22, ...nextTag() }); } });
  if (o.sign) card(stationTex(o.signText, o.signSub, (w - .12) / (hd - .05)), w - .12, hd - .05, { parent: g, y: h - .03 - (hd - .03) / 2, z: d / 2 + .002, t: .006 });
  g.userData.items = items; g.userData.slots = slotCoords; g.userData.size = { w, h, d, innerW: w - .06, innerD: d - .03, clear };
  g.userData.anchors = { levels, worker: { x: 0, z: d / 2 + .55, ry: PI }, customer: { x: 0, z: d / 2 + .7, ry: PI }, top: levels[Math.min(2, n - 1)], sign: [0, h - .1, d / 2] }; return g;
}
/** A run of ready bays along x with one wide `SIAP` header. o: { bays = 3, gap = 0, signs = 'one' | 'each', …all readyBay options }. */
export function readyWall(opts = {}) { const o = { bays: 3, w: 1.2, d: .45, h: 2.2, sign: true, ...opts }; return wall(readyBay, o, o.signText || 'READY', o.signSub || 'Ready for pickup'); }

function tableBase(g, bm, o, shelfY = .2) {
  const { w, d, h } = o, tt = .045, L = h - tt, lx = w / 2 - .08, lz = d / 2 - .08;
  box(w, tt, d, woodMat(o.wood, [w / 1.5, d / 1.5]), 0, h - tt / 2, 0, g, .01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bm.box(.05, L, .05, o.metal, sx * lx, L / 2, sz * lz); bm.cyl(.032, .012, '#1e2023', sx * lx, .006, sz * lz); }
  for (const sz of [-1, 1]) { bm.box(2 * lx, .07, .03, o.metal, 0, L - .035, sz * lz); bm.box(2 * lx, .04, .03, o.metal, 0, shelfY - .02, sz * lz); }
  for (const sx of [-1, 1]) { bm.box(.03, .07, 2 * lz, o.metal, sx * lx, L - .035, 0); bm.box(.03, .04, 2 * lz, o.metal, sx * lx, shelfY - .02, 0); }
  box(2 * lx - .03, .022, 2 * lz + .03, woodMat(o.wood, [w / 1.5, d / 1.5]), 0, shelfY + .011, 0, g);
  return shelfY + .022;
}
function stool(bm, bp, x, z, seatH, wood, metal) {
  bp.cyl(.17, .04, wood, x, seatH - .02, z, 0, 0, 0, G().cyl20); bp.cyl(.172, .012, shade(wood, -.08), x, seatH - .046, z, 0, 0, 0, G().cyl20);
  const P = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [V(x + a * .1, seatH - .05, z + b * .1), V(x + a * .17, 0, z + b * .17)]);
  P.forEach(([t, f], i) => { bm.seg(t, f, .011, metal, G().cyl6); const [t2, f2] = P[(i + 1) % 4], k = .62; bm.seg(t.clone().lerp(f, k), t2.clone().lerp(f2, k), .008, metal, G().cyl6); });
}
function signPair(g, o, text, sub) {
  if (!o.sign) return;
  card(stationTex(text, sub, 3.4), .48, .14, { parent: g, y: o.h - .045 - .09, z: o.d / 2 - .062, t: .008 });
}
let _matTex, _bookTex;
/** PASANG: Shah's assembly bench (timber top on a steel frame). Faces +z (public side); the worker stands behind it (−z).
 *  o: { w = 2.4, d = .9, h = .92, wood = '#c79e6d', metal = '#3a3f46', sign = true, signText = 'PASANG', signSub = 'Assembly', stool = true, light = false (true: a real spot light in the task lamp), detail = 1 }
 *  anchors: worker { x, z, ry: 0 }, customer { x, z, ry: π }, top (y), stool [x, seatY, z], free [x, y, z] (empty spot on the top), lamp [x, y, z]. */
export function assemblyBench(opts = {}) {
  const o = { w: 2.4, d: .9, h: .92, wood: '#c79e6d', metal: '#3a3f46', sign: true, signText: 'ASSEMBLY', signSub: 'Build station', stool: true, light: false, detail: 1, ...opts }, g = root(o);
  const { w, d, h } = o, bm = new Batch(), bp = new Batch(), sy = tableBase(g, bm, o), X = (f) => f * (w / 2 - .2);
  // cutting mat + booklet
  _matTex ||= canvasTex(512, 384, (c, cw, ch) => { c.fillStyle = '#2e7a5c'; c.fillRect(0, 0, cw, ch); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; for (let x = 16; x < cw; x += 16) { c.globalAlpha = x % 80 === 16 ? 1 : .45; c.beginPath(); c.moveTo(x, 16); c.lineTo(x, ch - 16); c.stroke(); } for (let y = 16; y < ch; y += 16) { c.globalAlpha = y % 80 === 16 ? 1 : .45; c.beginPath(); c.moveTo(16, y); c.lineTo(cw - 16, y); c.stroke(); } c.globalAlpha = 1; c.lineWidth = 3; c.strokeRect(14, 14, cw - 28, ch - 28); });
  const cm = card(_matTex, .6, .45, { parent: g, x: X(-.05), y: h + .0015, z: -.14, rx: -PI / 2, t: .003, rough: .9 }); cm.castShadow = false;
  _bookTex ||= canvasTex(512, 360, (c, cw, ch) => { c.fillStyle = '#fffdf8'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#d9d2c8'; c.fillRect(cw / 2 - 1, 0, 2, ch); c.fillStyle = PLUM; c.font = `700 22px ${FONT_SANS}`; c.fillText('ASSEMBLY GUIDE', 18, 30); c.fillStyle = '#7a6670'; c.font = `italic 500 18px ${FONT_SERIF}`; c.fillText('Brick flower build steps', 18, 52);
    for (let i = 0; i < 4; i++) { const x = (i % 2) * 256 + 22, y = 70 + Math.floor(i / 2) * 142; c.strokeStyle = '#e3d6da'; c.lineWidth = 2; c.strokeRect(x, y, 212, 124); c.fillStyle = PLUM; c.beginPath(); c.arc(x + 22, y + 22, 14, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = `700 18px ${FONT_SANS}`; c.fillText(String(i + 1), x + 17, y + 28);
      for (let k = 0; k <= i + 2; k++) { c.fillStyle = BRICKS[(i + k) % 5]; c.beginPath(); c.roundRect(x + 60 + k * 24, y + 78 - k * 12, 34, 20, 4); c.fill(); } } });
  card(_bookTex, .3, .21, { parent: g, x: X(.42), y: h + .003, z: .2, rx: -PI / 2, ry: -.18, t: .005, rough: .8 });
  // sorting trays with loose brick parts
  const parts = [], R = prng(4242);
  const tray = (x, z, ry, cols, rows, cw = .1, cd = .1) => { const tw = cols * cw + .008, td = rows * cd + .008, m4 = TRS(x, h, z, 0, ry, 0);
    const tb = new Batch(); tb.box(tw, .004, td, '#f2f0ec', 0, .002, 0); for (let i = 0; i <= cols; i++) tb.box(.004, .034, td, '#e9e6e0', -tw / 2 + .002 + i * (tw - .004) / cols, .017, 0); for (let j = 0; j <= rows; j++) tb.box(tw, .034, .004, '#e9e6e0', 0, .017, -td / 2 + .002 + j * (td - .004) / rows);
    bp.merge(tb, m4);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const col = BRICKS[Math.floor(R() * BRICKS.length)], nP = 14 + Math.floor(R() * 22);
      for (let k = 0; k < nP; k++) { const p = V(-tw / 2 + (i + .5) * (tw / cols) + (R() - .5) * (cw - .03), .008 + R() * .016, -td / 2 + (j + .5) * (td / rows) + (R() - .5) * (cd - .03)).applyMatrix4(m4); parts.push([p, R() * 3, col, R() < .4]); } } };
  tray(X(-.74), -.16, .06, 3, 2); tray(X(-.74), .17, -.04, 3, 2); tray(X(-.36), .28, 0, 4, 1, .075, .09);
  for (let k = 0; k < 26; k++) parts.push([V(X(-.05) + (R() - .5) * .3, h + .008, -.14 + (R() - .5) * .22), R() * 3, BRICKS[Math.floor(R() * BRICKS.length)], R() < .4]);   // loose parts on the mat
  const im = new THREE.InstancedMesh(G().box, MM().partI, parts.length); parts.forEach(([p, ry, col, small], i) => { im.setMatrixAt(i, TRS(p.x, p.y, p.z, (R() - .5) * .8, ry, (R() - .5) * .8, small ? .008 : .016, .0064, .008)); im.setColorAt(i, _col.set(col)); });
  im.castShadow = false; im.receiveShadow = true; g.add(im);
  // open kit, flower stems, a partly built bouquet
  kitBox({ parent: g, open: true, product: 3, x: X(.78), y: h, z: -.08, ry: -.25 });
  bp.cyl(.05, .1, '#e9e2d6', X(-.3), h + .05, -.02, 0, 0, 0, G().cyl20); bp.cyl(.044, .004, '#6b5a48', X(-.3), h + .099, -.02, 0, 0, 0, G().cyl20);
  [['rose', '#c8102e'], ['rose', '#de5cae'], ['gerbera', '#f28a1e', '#5a2d16'], ['tulip', '#f7c81e'], ['lavender', '#7b4cc0'], ['rose', '#f3b08a']].forEach(([type, color, color2], i) => { const a = i / 6 * 2 * PI, f = flowerStem({ parent: g, type, color, color2, len: .24 + (i % 3) * .025, x: X(-.3) + Math.sin(a) * .022, y: h + .012, z: -.02 + Math.cos(a) * .022, detail: o.detail }); f.rotation.set(Math.cos(a) * .2, a, -Math.sin(a) * .2); });
  [['rose', '#c8102e', 0, .05], ['blossom', '#f4a7c3', YEL, -.02], ['pom', '#7a3fa3', 0, -.09]].forEach(([type, color, color2, z], i) => { const f = flowerStem({ parent: g, type, color, color2, len: .2, x: X(-.05) - .12 + i * .03, y: h + .008, z: -.14 + z, detail: o.detail }); f.rotation.set(0, i * .25 - .2, -PI / 2 + .13); });
  bouquet({ parent: g, variant: 'rose-bouquet', stage: 'loose', stand: true, x: X(.22), y: h, z: .22, s: .92, look: 1, detail: o.detail });
  // task lamp
  const lx = X(1) + .06, lz = .3, e1 = V(lx - .03, h + .4, lz - .06), e2 = V(lx - .36, h + .52, lz - .26);
  bm.cyl(.085, .022, o.metal, lx, h + .011, lz, 0, 0, 0, G().cyl20); bm.seg(V(lx, h + .02, lz), e1, .009, o.metal, G().cyl6); bm.seg(e1, e2, .009, o.metal, G().cyl6); bm.add(G().sphLo, TRS(e1.x, e1.y, e1.z, 0, 0, 0, .016), '#22252a');
  bm.add(G().cone, TRS(e2.x - .02, e2.y - .03, e2.z, 0, 0, .35, .075, .1, .075), o.metal); const bulb = mesh(G().sphLo, MM().bulb, e2.x - .03, e2.y - .05, e2.z, g); bulb.scale.setScalar(.03); bulb.castShadow = false;
  if (o.light) { const sl = new THREE.SpotLight('#ffe6c0', 6, 2.2, .9, .6, 1.5); sl.position.set(e2.x - .03, e2.y - .05, e2.z); sl.target.position.set(X(-.05), h, -.1); g.add(sl, sl.target); }
  bp.box(.19, .028, .13, PLUM, X(.42) + .02, h + .014, -.22, 0, .3, 0); bp.box(.17, .004, .11, CREAM, X(.42) + .02, h + .03, -.22, 0, .3, 0);   // parts tin
  // stock under the bench
  const under = []; [[-.62, 3], [-.2, 2], [.62, 4]].forEach(([fx, nb]) => { for (let k = 0; k < nb; k++) under.push({ p: Math.floor(rnd() * 7), x: X(fx), y: sy + k * KD, z: .02, ry: (rnd() - .5) * .1, flat: true }); }); kitInstances(g, under);
  const st = [X(.35), .68, -d / 2 - .42]; if (o.stool) stool(bm, bp, st[0], st[2], st[1], shade(o.wood, -.05), o.metal);
  bm.mesh(MM().metal, g); bp.mesh(MM().paint, g); signPair(g, o, o.signText, o.signSub);
  g.userData.size = { w, h: h + .55, d, topH: h };
  g.userData.anchors = { worker: { x: X(-.05), z: -d / 2 - .32, ry: 0 }, customer: { x: 0, z: d / 2 + .65, ry: PI }, top: h, stool: st, seat: st, free: [X(.05), h, .3], lamp: [e2.x - .03, e2.y - .05, e2.z] }; return g;
}

/** BALUT: Aisyah's wrapping table. Faces +z (public side); the worker stands behind it (−z). Paper-roll rack at the left end, ribbon spools at the right.
 *  o: { w = 2.2, d = .9, h = .92, wood = '#e7d9c4', metal = '#b9a27c' (brass-coloured frame), sign = true, signText = 'BALUT', signSub = 'Wrapping', variant = 'pink-bouquet' (bouquet being wrapped), detail = 1 }
 *  anchors: worker, customer, top (y), free [x, y, z], finished [x, y, z] (bouquet in the holder). */
export function wrapStation(opts = {}) {
  const o = { w: 2.2, d: .9, h: .92, wood: '#e7d9c4', metal: '#b9a27c', sign: true, signText: 'WRAPPING', signSub: 'Wrap & ribbon', variant: 'pink-bouquet', detail: 1, ...opts }, g = root(o);
  const { w, d, h } = o, bm = new Batch(), bp = new Batch(), bs = new Batch(), sy = tableBase(g, bm, o), sp = SPECS[specOf(o.variant, BOUQUETS)];
  // paper-roll rack at the left end (rolls run along z)
  const rx = -w / 2 + .12, rolls = [['#f7f4ee', .16, .056], [sp.wrap[0], .36, .06], ['#1f1e22', .56, .052]];
  for (const sz of [-1, 1]) { bm.box(.04, .7, .04, o.metal, rx, h + .35, sz * .34); bm.box(.11, .012, .09, o.metal, rx, h + .006, sz * .34); }
  bm.box(.04, .03, .72, o.metal, rx, h + .7, 0);
  rolls.forEach(([c, y, r]) => { bm.cyl(.009, .7, o.metal, rx, h + y, 0, PI / 2, 0, 0, G().cyl6); bp.cyl(r, .56, c, rx, h + y, 0, PI / 2, 0, 0, G().cyl20); bp.cyl(.021, .58, '#b89468', rx, h + y, 0, PI / 2, 0, 0, G().cyl8); });
  // sheet pulled from the lowest roll onto the table, tulle square on top, bouquet lying on it mid-wrap
  const x0 = rx + rolls[0][2], sheetCol = '#f7f4ee';
  bs.add(gridGeo(12, 1, (u, v) => { const z = (v - .5) * .54; if (u < .25) { const t = u / .25; return [x0 + .1 * t * t, h + .16 * (1 - t) * (1 - t) + .003, z, .96]; } return [x0 + .1 + (u - .25) / .75 * .62, h + .003 + .002 * Math.sin(u * 20), z, 1]; }), I4, sheetCol);
  const bx = x0 + .43;
  bs.add(gridGeo(6, 6, (u, v) => [(u - .5) * .5, .0045 + .004 * Math.sin(u * 9) * Math.sin(v * 7), (v - .5) * .5, 1]), TRS(bx, h, 0, 0, .5, 0), sp.wrap[0]);
  bs.mesh(MM().paper, g);
  const tl = new Batch(); tl.add(gridGeo(8, 8, (u, v) => [(u - .5) * .4, .012 + .01 * Math.sin(u * 11 + v * 5) * Math.sin(v * 9), (v - .5) * .4, 1]), TRS(bx, h, .02, 0, .2, 0), '#ffffff'); tl.mesh(MM().tulle, g, false);
  const lying = bouquet({ parent: g, variant: o.variant, stage: 'loose', x: bx, y: h + .085, z: -.05, look: 2, detail: o.detail }); lying.rotation.set(PI / 2 - .3, .12, 0, 'YXZ');
  // finished bouquet, cut sheets, tools
  const fin = [w * .16, h, .12]; bouquet({ parent: g, variant: o.variant, stand: true, x: fin[0], y: h, z: fin[2], look: 0, detail: o.detail, ry: .15 });
  [[sp.wrap[1] || BLUSH, 0], ['#c9a273', .07], ['#f7f4ee', -.05]].forEach(([c, r], i) => bp.box(.42, .0015, .42, c, w * .02, h + .002 + i * .0017, -.2 + i * .004, 0, r, 0));
  const sx = w * .12, sz = -.26;   // scissors
  for (const s of [-1, 1]) { bm.box(.115, .0025, .013, '#c9ced4', sx + .05, h + .006 + (s > 0 ? .003 : 0), sz, 0, s * .13, 0); bp.add(G().torus, TRS(sx - .035, h + .006, sz + s * .017, PI / 2, 0, 0, .0155), PLUM); }
  const tx = w * .3, tz = -.2;     // tape dispenser
  bp.rbox(.15, .05, .05, '#e79ab5', tx, h + .025, tz, 0, .3, 0); bp.cyl(.03, .02, '#f6efd9', tx - .03, h + .058, tz + .01, PI / 2, .3, 0, G().cyl20); bm.box(.004, .022, .022, '#c9ced4', tx + .068, h + .056, tz - .021, 0, .3, 0);
  // ribbon spools on a dowel (right end, public side)
  const s0 = w / 2 - .52, s1 = w / 2 - .1, szp = .27, sH = h + .17;
  for (const x of [s0, s1]) { bm.box(.025, .2, .025, o.metal, x, h + .1, szp); bm.box(.07, .01, .09, o.metal, x, h + .005, szp); }
  bm.cyl(.006, s1 - s0 + .04, o.metal, (s0 + s1) / 2, sH, szp, 0, 0, PI / 2, G().cyl6);
  ['#e58fb0', PLUM, GOLD, '#fffaf2', sp.bow].forEach((c, i) => { const x = s0 + .06 + i * ((s1 - s0 - .12) / 4), wd = .034 + (i % 2) * .012;
    bp.cyl(.037, wd, c, x, sH, szp, 0, 0, PI / 2, G().cyl20); for (const e of [-1, 1]) bp.cyl(.046, .003, '#efe6d6', x + e * (wd / 2 + .0015), sH, szp, 0, 0, PI / 2, G().cyl20);
    bp.box(wd * .82, .09 + (i % 3) * .02, .0012, c, x, sH - .045 - (i % 3) * .01, szp + .037); });
  // tags + pen, spare rolls under the table
  bp.box(.1, .012, .062, '#fffaf2', w * .36, h + .006, .02, 0, .2, 0); bp.box(.1, .0012, .02, PLUM, w * .36 - .004, h + .0126, .0, 0, .2, 0); bp.cyl(.0045, .14, PLUM_DARK, w * .36 + .09, h + .005, .03, PI / 2, .5, 0, G().cyl6);
  [['#c9a273', .062, -.3], ['#ffffff', .075, -.02], ['#f2a7c0', .055, .27], ['#2b2a86', .05, .135, .32]].forEach(([c, r, z, yy = 0], i) => { bp.cyl(r, .78, c, -w * .1 + (i === 3 ? .1 : 0), sy + r + yy * 0, z, 0, 0, PI / 2, G().cyl20); bp.cyl(.02, .8, '#b89468', -w * .1 + (i === 3 ? .1 : 0), sy + r, z, 0, 0, PI / 2, G().cyl8); });
  paperBag({ parent: g, stand: true, size: 'M', x: w * .32, y: sy, z: .05, ry: .2, fill: false }); paperBag({ parent: g, stand: true, size: 'M', x: w * .32 + .05, y: sy, z: -.12, ry: .2, fill: false, color: '#c9a273' });
  bm.mesh(MM().metal, g); bp.mesh(MM().paint, g);
  if (o.sign) { card(stationTex(o.signText, o.signSub, 3.4), .48, .14, { parent: g, y: h - .135, z: d / 2 - .062, t: .008 }); }
  g.userData.size = { w, h: h + .72, d, topH: h };
  g.userData.anchors = { worker: { x: bx + .05, z: -d / 2 - .32, ry: 0 }, customer: { x: 0, z: d / 2 + .65, ry: PI }, top: h, free: [w * .2, h, -.05], finished: fin, rack: [rx, h + .7, 0] }; return g;
}

export function resetCaches() {
  _G = undefined;
  _M = undefined;
  _standGeo = undefined;
  _kitGeo = undefined;
  _matTex = undefined;
  _bookTex = undefined;
  _wood.clear();
  _cardMat.clear();
  _signTex.clear();
  _heads.clear();
  _bq.clear();
  _stemGeo.clear();
  _boxTex.clear();
  _fb.clear();
  _kitMat.length = 0;
  _bagMat.length = 0;
  _tagTex.clear();
  _bagTex.clear();
  _tagNo = 1042;
}
