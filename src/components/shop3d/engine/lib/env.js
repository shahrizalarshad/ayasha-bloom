// lib/env.js — outdoors: ground and roads, vegetation, street and garden furniture, landscape backdrops, small animals.
// Imports ONLY from ./core.js (never from other lib files). Conventions: lib/API-core.md · reference: lib/API-env.md
import { THREE, scene, mat, mesh, box, cyl, sph, root, canvasTex, texMat, textTex, panel, rnd, shade, FONT_SANS } from './core.js';

// =====================================================================================================
// helpers
// =====================================================================================================
const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2;
const R = (a, b) => a + (b - a) * rnd();
const pick = (a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
const _cache = new Map();
const once = (k, fn) => { if (!_cache.has(k)) _cache.set(k, fn()); return _cache.get(k); };
const done = (g, w, h, d, anchors = {}) => { g.userData.size = { w, h, d }; g.userData.anchors = anchors; return g; };
const noShadow = (m) => { m.castShadow = false; return m; };
const _o = new THREE.Object3D(), _col = new THREE.Color(), _q = new THREE.Quaternion(), UP = new V3(0, 1, 0);

/** InstancedMesh from items [{ p:[x,y,z], q?:Quaternion, e?:[rx,ry,rz], s?:number|[sx,sy,sz], c?:colour }] */
function inst(geo, material, items, parent, cast = true) {
  const im = new THREE.InstancedMesh(geo, material, items.length);
  items.forEach((it, i) => {
    _o.position.set(it.p[0], it.p[1], it.p[2]);
    if (it.q) _o.quaternion.copy(it.q); else if (it.e) _o.rotation.set(it.e[0], it.e[1], it.e[2], 'YXZ'); else _o.rotation.set(0, 0, 0);
    const s = it.s ?? 1; if (s.length) _o.scale.set(s[0], s[1], s[2]); else _o.scale.setScalar(s);
    _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); im.setColorAt(i, it.c ? (it.c.isColor ? it.c : _col.set(it.c)) : _col.set('#ffffff'));
  });
  im.castShadow = cast; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); parent.add(im); return im;
}
/** quaternion that turns +y to direction d, then spins by `spin` around it */
function aim(d, spin = 0) { const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()); return q.multiply(_q.setFromAxisAngle(UP, spin).clone()); }

/** One merged tube geometry from paths [[{x,y,z,r}, ...], ...] (branches, trunks, cables). uv: u around, v metres along / vT. */
function tubes(paths, sides = 7, vT = 1, caps = false) {
  const pos = [], nor = [], uv = [], idx = [], t = new V3(), n1 = new V3(), n2 = new V3(), d = new V3();
  for (const path of paths) {
    const base = pos.length / 3, n = path.length; let v = 0;
    for (let i = 0; i < n; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      t.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
      if (i === 0) { n1.set(1, 0, 0); if (Math.abs(t.x) > .8) n1.set(0, 0, 1); }
      n1.addScaledVector(t, -n1.dot(t)).normalize(); n2.crossVectors(t, n1);
      if (i) v += Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z);
      for (let k = 0; k <= sides; k++) { const an = k / sides * TAU; d.copy(n1).multiplyScalar(Math.cos(an)).addScaledVector(n2, Math.sin(an));
        pos.push(p.x + d.x * p.r, p.y + d.y * p.r, p.z + d.z * p.r); nor.push(d.x, d.y, d.z); uv.push(k / sides * 2, v / vT); }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + 1, c = a + sides + 1, e = c + 1; idx.push(a, b, c, b, e, c); }
    if (caps) { const e = path[n - 1], c0 = pos.length / 3; pos.push(e.x, e.y, e.z); nor.push(t.x, t.y, t.z); uv.push(.5, v / vT); const r0 = base + (n - 1) * (sides + 1); for (let k = 0; k < sides; k++) idx.push(r0 + k, r0 + k + 1, c0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Geometry from raw triangle soup: pos (xyz…), optional colours (rgb…), uvs. Normals computed (flat facets). */
function soup(pos, col, uv) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
/** Rewrite uv as planar projection in metres / T (so one texture tile = T metres on any face). */
function metricUV(geo, T = 1) { const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / T, -p.getZ(i) / T); else if (ax >= az) uv.setXY(i, p.getZ(i) / T, p.getY(i) / T); else uv.setXY(i, p.getX(i) / T, p.getY(i) / T); }
  uv.needsUpdate = true; return geo; }
/** Flat rectangles lying on the ground, merged: rects [[cx, cz, sizeX, sizeZ, rot?]] */
function flatQuads(rects) { const pos = [], uv = [], nor = [], idx = [];
  rects.forEach(([cx, cz, w, d, a = 0], i) => { const c = Math.cos(a), s = Math.sin(a), b = i * 4;
    [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].forEach(([x, z], k) => { pos.push(cx + x * c + z * s, 0, cz - x * s + z * c); nor.push(0, 1, 0); uv.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); });
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
/** Smooth open curve through [[x,z],…] → array of [x,z] */
function smooth(points, per = 8, closed = false) { if (points.length < 3 && !closed) { const [a, b] = points, out = []; for (let i = 0; i <= per; i++) out.push([a[0] + (b[0] - a[0]) * i / per, a[1] + (b[1] - a[1]) * i / per]); return out; }
  const c = new THREE.CatmullRomCurve3(points.map(p => new V3(p[0], 0, p[1])), closed, 'catmullrom', .5); return c.getSpacedPoints(points.length * per).map(v => [v.x, v.z]); }
/** Ribbon lying flat along a polyline of [x,z]; uv = (across, along) in metres / T. `off` shifts it sideways. */
function ribbon(pts, w, y = 0, T = 1, off = 0) { const pos = [], uv = [], nor = [], idx = []; let v = 0;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i) v += Math.hypot(p[0] - a[0], p[1] - a[1]); const sx = dz, sz = -dx;
    pos.push(p[0] + sx * (off + w / 2), y, p[1] + sz * (off + w / 2), p[0] + sx * (off - w / 2), y, p[1] + sz * (off - w / 2)); nor.push(0, 1, 0, 0, 1, 0); uv.push(0, v / T, w / T, v / T);
    if (i < pts.length - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
/** Group for a from→to run: centred on the midpoint, local +x along the run. Side +1 (local +z) = right-hand side walking from → to. */
function span(o, defLen = 20) { const L0 = o.length ?? defLen, from = o.from || [-L0 / 2, 0], to = o.to || [L0 / 2, 0];
  const dx = to[0] - from[0], dz = to[1] - from[1], L = Math.hypot(dx, dz) || 1;
  const g = root({ parent: o.parent, x: (o.x || 0) + (from[0] + to[0]) / 2, y: o.y || 0, z: (o.z || 0) + (from[1] + to[1]) / 2, ry: Math.atan2(-dz, dx) + (o.ry || 0), s: o.s }); return { g, L }; }
function inPoly(x, z, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const metal = (c, o = {}) => mat(c, { roughness: .45, metalness: .7, ...o });
const M = { // shared plain materials (lazy)
  get steel() { return once('m.steel', () => metal('#9aa0a4', { roughness: .5 })); }, get galv() { return once('m.galv', () => metal('#b3b8ba', { roughness: .55, metalness: .6 })); },
  get dark() { return once('m.dark', () => metal('#2c2f31', { roughness: .5, metalness: .5 })); }, get black() { return once('m.black', () => mat('#1d1d1f', { roughness: .6 })); },
  get concrete() { return once('m.conc', () => texMat(gtex('concrete'), { roughness: .9, color: '#e6e3dc' })); }, get rubber() { return once('m.rub', () => mat('#222', { roughness: .9 })); },
  get white() { return once('m.white', () => mat('#eeeae2', { roughness: .6 })); }, get paint() { return once('m.paint', () => { const m = mat('#eceae2', { roughness: .7 }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; }); },
  get yellow() { return once('m.yel', () => { const m = mat('#e8b923', { roughness: .7 }); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; }); },
  get wood() { return once('m.wood', () => texMat(woodTex(), { roughness: .8 })); }, get stone() { return once('m.stone', () => mat('#8f8b84', { roughness: .95, flatShading: true })); },
  get water() { return once('m.water', () => mat('#27413f', { roughness: .04, metalness: .55 })); }, get glassLit() { return once('m.glit', () => new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: 2.6 })); },
  get glassOff() { return once('m.goff', () => mat('#dfe6e8', { roughness: .15, metalness: .1, transparent: true, opacity: .65 })); },
};

// =====================================================================================================
// textures
// =====================================================================================================
const dots = (g, w, h, n, cols, s0, s1, a0 = 1, a1 = 1) => { for (let i = 0; i < n; i++) { g.globalAlpha = R(a0, a1); g.fillStyle = cols[i % cols.length]; const s = R(s0, s1); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, s, s * R(.55, 1), rnd() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1; };
const blobs = (g, w, h, n, r0, r1, rgb, a) => { for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = R(r0, r1);
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const X = x + ox, Y = y + oy; if (X + r < 0 || X - r > w || Y + r < 0 || Y - r > h) continue;
    const gr = g.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(X - r, Y - r, 2 * r, 2 * r); } } };
const GT = { // kind: [metres per tile, roughness, draw]
  grass: [3, .95, (g, w, h) => { g.fillStyle = '#4b6e35'; g.fillRect(0, 0, w, h); blobs(g, w, h, 34, 30, 90, '34,62,28', .2); blobs(g, w, h, 22, 20, 70, '128,132,66', .13); blobs(g, w, h, 40, 6, 18, '30,52,24', .22);
    const cs = ['#3f6a2c', '#5f8a3f', '#6c9446', '#365c27', '#7d9650', '#4a7432', '#56803a', '#8a8f52']; g.lineWidth = 1.2; for (let i = 0; i < 22000; i++) { g.strokeStyle = cs[i % 8]; g.globalAlpha = R(.35, .9); const x = rnd() * w, y = rnd() * h, a = rnd() * TAU, l = R(3, 9); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1; }],
  asphalt: [3, .96, (g, w, h) => { g.fillStyle = '#414245'; g.fillRect(0, 0, w, h); blobs(g, w, h, 16, 40, 120, '20,20,22', .12); blobs(g, w, h, 14, 30, 100, '110,108,104', .07);
    dots(g, w, h, 9000, ['#6c6c6f', '#2c2c2e', '#7c7a77', '#1f1f21'], .5, 1.4, .15, .5); g.strokeStyle = 'rgba(15,15,16,.5)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += R(-22, 22); y += R(-22, 22); g.lineTo(x, y); } g.stroke(); } }],
  concrete: [3, .9, (g, w, h) => { g.fillStyle = '#b6b2a8'; g.fillRect(0, 0, w, h); blobs(g, w, h, 18, 30, 110, '90,86,78', .16); blobs(g, w, h, 14, 30, 90, '225,222,212', .18);
    dots(g, w, h, 6000, ['#9d9a91', '#cfccc2', '#8a877f'], .5, 1.4, .2, .6); g.fillStyle = 'rgba(60,58,52,.55)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(0, h / 2, w, 2); g.fillRect(w / 2, 0, 2, h); }],
  paving: [2, .88, (g, w, h) => { g.fillStyle = '#5d564f'; g.fillRect(0, 0, w, h); const bw = w / 10, bh = h / 20, cs = ['#9a5947', '#a05d49', '#935443', '#9c5b48', '#96604f', '#a4624c'];
    for (let r = 0; r < 20; r++) for (let c = -1; c < 10; c++) { g.fillStyle = shade(cs[Math.floor(rnd() * 6)], R(-.03, .03)); g.fillRect(c * bw + (r % 2) * bw / 2 + 1, r * bh + 1, bw - 2, bh - 2); }
    dots(g, w, h, 3000, ['#000', '#fff'], .5, 1.2, .05, .16); }],
  tiles: [1.2, .8, (g, w, h) => { const s = w / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = shade((i + j) % 2 ? '#b8ada0' : '#b0a496', R(-.03, .03)); g.fillRect(i * s, j * s, s, s); }
    dots(g, w, h, 2500, ['#8d8377', '#d5ccc0'], .6, 1.5, .15, .4); g.fillStyle = 'rgba(70,62,55,.7)'; for (let i = 0; i < 4; i++) { g.fillRect(i * s, 0, 2.5, h); g.fillRect(0, i * s, w, 2.5); } }],
  gravel: [2, .97, (g, w, h) => { g.fillStyle = '#857b6c'; g.fillRect(0, 0, w, h); dots(g, w, h, 2600, ['#4f493f'], 3, 6, .5, .8); dots(g, w, h, 5200, ['#b3aa9a', '#9a907f', '#c9c1b2', '#a39484', '#8d8676', '#d6d0c4'], 1.8, 4.6, .9, 1); }],
  sand: [3, .97, (g, w, h) => { g.fillStyle = '#d5c092'; g.fillRect(0, 0, w, h); blobs(g, w, h, 20, 30, 100, '180,155,105', .25); blobs(g, w, h, 16, 30, 90, '240,228,190', .25); dots(g, w, h, 9000, ['#b9a274', '#efe2ba', '#a8946a'], .5, 1.3, .2, .6); }],
  earth: [3, .97, (g, w, h) => { g.fillStyle = '#826a56'; g.fillRect(0, 0, w, h); blobs(g, w, h, 22, 30, 110, '84,64,48', .18); blobs(g, w, h, 18, 25, 90, '176,152,122', .15);
    dots(g, w, h, 7000, ['#6e5644', '#a68a70', '#62493c', '#b39c82'], .6, 2.2, .25, .7); dots(g, w, h, 160, ['#8b8378', '#a39a8c'], 2, 4, .8, 1); }],
  timber: [2.1, .8, (g, w, h) => { const n = 15, bh = h / n; for (let r = 0; r < n; r++) { g.fillStyle = shade('#8a6243', R(-.06, .06)); g.fillRect(0, r * bh, w, bh);
      g.strokeStyle = 'rgba(40,24,12,.18)'; for (let i = 0; i < 7; i++) { const y = r * bh + rnd() * bh; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 3, w * .6, y - 3, w, y); g.stroke(); } g.fillStyle = 'rgba(20,12,6,.75)'; g.fillRect(0, r * bh, w, 3); } }],
};
function gtex(kind) { return once('gt.' + kind, () => { const t = canvasTex(512, 512, (GT[kind] || GT.grass)[2], [1, 1]); return t; }); }
const tileOf = (kind) => (GT[kind] || GT.grass)[0];
function bigNoise() { return once('big', () => { const t = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); blobs(g, w, h, 26, 20, 70, '255,255,255', .5); blobs(g, w, h, 26, 20, 70, '0,0,0', .5); blobs(g, w, h, 40, 8, 26, '255,255,255', .3); blobs(g, w, h, 40, 8, 26, '0,0,0', .3); }, [1, 1]); t.colorSpace = THREE.NoColorSpace; return t; }); }
/** add large-scale brightness / warmth variation so a repeated ground texture does not visibly tile */
function twoScale(m, k = .043, amt = .5, mixv = 0, lo = null, hi = null) { const K = k.toFixed(4), K2 = (k * 4.7).toFixed(4), K3 = (k * 13.3).toFixed(4), MX = mixv.toFixed(3), v3 = (c) => 'vec3(' + c.map(x => x.toFixed(3)).join(',') + ')';
  const LO = v3(lo || [1 - amt * .5, 1 - amt * .5, 1 - amt * .5]), HI = v3(hi || [(1 + amt * .5) * 1.06, 1 + amt * .5, (1 + amt * .5) * .89]);
  m.onBeforeCompile = (sh) => { sh.uniforms.uBig = { value: bigNoise() };
    sh.fragmentShader = 'uniform sampler2D uBig;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
 vec4 sA = texture2D(map, vMapUv); vec2 eUv = mat2(.7986, -.6018, .6018, .7986) * vMapUv; vec4 sB = texture2D(map, eUv * .283 + .37);
 float eb1 = texture2D(uBig, vMapUv * ${K}).r; float eb2 = texture2D(uBig, eUv * ${K2} + .31).r; float eb3 = texture2D(uBig, eUv.yx * ${K3} + .63).r;
 vec4 sampledDiffuseColor = vec4(mix(sA.rgb, sB.rgb, clamp(${MX} * (.5 + eb3), 0., 1.)), sA.a); diffuseColor *= sampledDiffuseColor;
 float eN = clamp((eb1 * .42 + eb2 * .36 + eb3 * .22 - .5) * 3.3 + .5, 0., 1.); diffuseColor.rgb *= mix(${LO}, ${HI}, eN) * (.93 + .14 * eb3);
#endif`); };
  m.customProgramCacheKey = () => 'env2s' + K + LO + HI + MX; return m; }
const MIXV = { grass: .5, asphalt: .45, gravel: .35, sand: .5, earth: .5 };
/** Ground material of a kind ('grass','asphalt','paving','concrete','gravel','sand','earth','tiles','timber'), optional tint colour. */
const gsParams = (kind) => [kind === 'paving' || kind === 'tiles' || kind === 'timber' ? .06 : .043, kind === 'paving' || kind === 'tiles' ? .2 : kind === 'asphalt' || kind === 'concrete' ? .32 : .42, MIXV[kind] || 0, ...(kind === 'grass' ? [[.6, .72, .56], [1.2, 1.13, .86]] : [])];
export function groundMat(kind = 'grass', color) { return once('gm.' + kind + (color || ''), () => twoScale(texMat(gtex(kind), { roughness: (GT[kind] || GT.grass)[1], color: color || '#ffffff' }), ...gsParams(kind))); }
/** same look, but fades out through vertex alpha (soft-edged ground areas) */
function softMat(kind, color) { return once('gms.' + kind + (color || ''), () => twoScale(texMat(gtex(kind), { roughness: (GT[kind] || GT.grass)[1], color: color || '#ffffff', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), ...gsParams(kind))); }
/** w × d rounded rectangle whose outer band of about `soft` metres fades to transparent along a wobbly line */
function softRectGeo(w, d, soft, T) { const sf = Math.min(soft, Math.min(w, d) * .4), c = Math.min(Math.max(sf * 1.3, .5), Math.min(w, d) / 2), pos = [0, 0, 0], col = [1, 1, 1, 1], uv = [0, 0], nor = [0, 1, 0], idx = [], ring = [], ph = [rnd() * 9, rnd() * 9, rnd() * 9];
  const step = Math.max(.5, sf * .45), edge = (x0, z0, x1, z1, nx, nz) => { const L = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.round(L / step)); for (let i = 0; i < k; i++) ring.push([x0 + (x1 - x0) * i / k, z0 + (z1 - z0) * i / k, nx, nz]); },
    arc = (cx, cz, a0) => { for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * PI / 2; ring.push([cx + Math.cos(a) * c, cz + Math.sin(a) * c, Math.cos(a), Math.sin(a)]); } }, hw = w / 2 - c, hd = d / 2 - c;
  edge(-hw, -d / 2, hw, -d / 2, 0, -1); arc(hw, -hd, -PI / 2); edge(w / 2, -hd, w / 2, hd, 1, 0); arc(hw, hd, 0); edge(hw, d / 2, -hw, d / 2, 0, 1); arc(-hw, hd, PI / 2); edge(-w / 2, hd, -w / 2, -hd, -1, 0); arc(-hw, -hd, PI);
  let u = 0; const N = ring.length; ring.forEach(([x, z, nx, nz], i) => { const p = ring[(i + N - 1) % N]; u += Math.hypot(x - p[0], z - p[1]); const wob = .5 + .28 * Math.sin(u * .9 + ph[0]) + .16 * Math.sin(u * 2.3 + ph[1]) + .06 * Math.sin(u * 5.1 + ph[2]), ins = sf * (.3 + .7 * wob), o2 = sf * .12 * (1 - wob);
    pos.push(x - nx * ins, 0, z - nz * ins, x - nx * o2, 0, z - nz * o2); col.push(1, 1, 1, 1, 1, 1, 1, 0); nor.push(0, 1, 0, 0, 1, 0); uv.push((x - nx * ins) / T, -(z - nz * ins) / T, (x - nx * o2) / T, -(z - nz * o2) / T);
    const a = 1 + i * 2, b = 1 + ((i + 1) % N) * 2; idx.push(0, b, a, a, b, a + 1, b, b + 1, a + 1); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); return g; }
function woodTex() { return once('woodTex', () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8b6444'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rnd() > .5 ? '50,30,15' : '190,150,110'},${R(.08, .25)})`; g.lineWidth = R(.5, 2); const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + R(-5, 5), w * .7, y + R(-5, 5), w, y); g.stroke(); } }, [1, 1])); }

// =====================================================================================================
// 1. ground kit
// =====================================================================================================
/** Large base plane, top at y = 0. */
export function ground(o = {}) { const { w = 200, d = 200, kind = 'grass', color, soft = 0 } = o, g = root(o), T = tileOf(kind);
  if (soft > 0) { const sm = noShadow(mesh(softRectGeo(w, d, soft, T), softMat(kind, color), 0, 0, 0, g)); sm.renderOrder = -1; return done(g, w, 0, d); }
  const geo = new THREE.PlaneGeometry(w, d); geo.rotateX(-PI / 2); metricUV(geo, T); const m = mesh(geo, groundMat(kind, color), 0, 0, 0, g); m.castShadow = false; return done(g, w, 0, d); }

/** Asphalt road, centred, running along x (or z). Surface at y = 0.02. */
export function road(o = {}) { const { length = 80, lanes = 2, laneW = 3.25, along = 'x', markings = true, shoulder = .4, kerbs = false, color, centre = lanes >= 4 ? 'double' : 'dashed' } = o;
  const g = root(o), q = new THREE.Group(); g.add(q); if (along === 'z') q.rotation.y = -PI / 2; const Wd = lanes * laneW + 2 * shoulder, half = lanes * laneW / 2;
  const geo = new THREE.PlaneGeometry(length, Wd); geo.rotateX(-PI / 2); metricUV(geo, 3); noShadow(mesh(geo, groundMat('asphalt', color), 0, .02, 0, q));
  const wearT = once('wearTex', () => canvasTex(128, 512, (c, w, h) => { c.clearRect(0, 0, w, h); for (const [u, rgb, a] of [[.27, '165,163,156', .055], [.73, '165,163,156', .055], [.5, '12,12,14', .11]]) { const gr = c.createLinearGradient((u - .14) * w, 0, (u + .14) * w, 0); gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(.5, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = gr; c.fillRect((u - .14) * w, 0, .28 * w, h); }
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 60; i++) { c.globalAlpha = R(.2, .7); c.beginPath(); c.ellipse(rnd() * w, rnd() * h, R(6, 20), R(10, 50), 0, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }, [1, 1]));
  const wg = new THREE.PlaneGeometry(length, half * 2); wg.rotateX(-PI / 2); const uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * lanes, uv.getX(i) * length / 14);
  const wm = once('wearMat', () => { const m = new THREE.MeshStandardMaterial({ map: wearT, transparent: true, depthWrite: false, roughness: .96, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); return m; }); noShadow(mesh(wg, wm, 0, .022, 0, q));
  if (markings) { const r = []; r.push([0, half - .08, length, .12], [0, -half + .08, length, .12]);
    for (let l = 1; l < lanes; l++) { const z = -half + l * laneW, mid = l * 2 === lanes;
      if (mid && centre === 'double') r.push([0, z - .12, length, .11], [0, z + .12, length, .11]); else if (mid && centre === 'solid') r.push([0, z, length, .12]);
      else for (let x = -length / 2 + 1.5; x < length / 2 - 1; x += 7.5) r.push([x + 1.4, z, 2.8, .12]); }
    noShadow(mesh(flatQuads(r), M.paint, 0, .026, 0, q)); }
  if (kerbs) for (const s of [-1, 1]) kerb({ parent: q, from: [-length / 2, s * (Wd / 2 + .075)], to: [length / 2, s * (Wd / 2 + .075)], painted: kerbs === true ? false : kerbs });
  return done(g, along === 'z' ? Wd : length, .02, along === 'z' ? length : Wd, { width: Wd, edge: Wd / 2, lanes: Array.from({ length: lanes }, (_, i) => -half + (i + .5) * laneW) }); }

function kerbTex(p) { return once('kerbTex' + p, () => canvasTex(512, 64, (g, w, h) => { const cols = p === 'bw' ? ['#e9e7e0', '#232325'] : p === 'yb' ? ['#e2b21e', '#232325'] : p === 'rw' ? ['#e9e7e0', '#b3302a'] : ['#b9b5ab', '#b2aea4'];
  for (let i = 0; i < 2; i++) { g.fillStyle = cols[i]; g.fillRect(i * w / 2, 0, w / 2, h); } dots(g, w, h, 900, ['#000', '#fff'], .5, 1.6, .04, .16); g.fillStyle = 'rgba(40,38,34,.6)'; g.fillRect(0, 0, 2, h); g.fillRect(w / 2, 0, 2, h); }, [1, 1])); }
/** Kerb stone run from → to (centre line). painted: false | 'bw' | 'yb' | 'rw'. */
export function kerb(o = {}) { const { h = .15, w = .15, painted = false } = o, { g, L } = span(o, 20), p = painted === true ? 'bw' : (painted || '');
  const geo = new THREE.BoxGeometry(L, h, w); metricUV(geo, 2); const uv = geo.attributes.uv, n = geo.attributes.normal; for (let i = 0; i < uv.count; i++) if (Math.abs(n.getX(i)) < .5) uv.setY(i, .5);
  mesh(geo, once('kerbMat' + p, () => texMat(kerbTex(p), { roughness: .85 })), 0, h / 2, 0, g); return done(g, L, h, w); }

/** Raised sidewalk slab from → to (centre line), top at y = h. kerb: 0 none · 1 right side · -1 left side · 2 both (kerb stones included in w). */
export function sidewalk(o = {}) { const { w = 2, kind = 'pavers', h = .15, kerb: ks = 0, painted = false } = o, { g, L } = span(o, 20), k = kind === 'pavers' ? 'paving' : kind;
  const kw = .15, nk = ks === 2 ? 2 : ks ? 1 : 0, sw = w - nk * kw, sz = ks === 1 ? -kw / 2 : ks === -1 ? kw / 2 : 0;
  const geo = new THREE.BoxGeometry(L, h, sw); metricUV(geo, tileOf(k)); const side = M.concrete; mesh(geo, [side, side, groundMat(k), side, side, side], 0, h / 2, sz, g);
  if (ks) for (const s of ks === 2 ? [-1, 1] : [ks]) kerb({ parent: g, from: [-L / 2, s * (w / 2 - kw / 2)], to: [L / 2, s * (w / 2 - kw / 2)], h, painted });
  return done(g, L, h, w, { top: h }); }

/** Open concrete monsoon drain (longkang) from → to. A depth-mask trick cuts the hole into whatever ground lies under it. */
export function drain(o = {}) { const { w = .6, depth = .6, rim = .15, wall = .1, covers = true, coverEvery = 5, coverLen = 1.2, water = true } = o, { g, L } = span(o, 20);
  const inner = once('drainIn', () => { const m = texMat(gtex('concrete'), { roughness: 1, color: '#8e8c80', side: THREE.BackSide }); return m; });
  const ig = new THREE.BoxGeometry(L, depth, w); metricUV(ig, 3); const im = noShadow(mesh(ig, inner, 0, rim - depth / 2, 0, g)); im.renderOrder = -3;
  if (water) { const wg = new THREE.PlaneGeometry(L - .02, w - .02); wg.rotateX(-PI / 2); const wm = noShadow(mesh(wg, once('drainW', () => mat('#3a4436', { roughness: .08, metalness: .3 })), 0, rim - depth + .04, 0, g)); wm.renderOrder = -3; }
  const mg = new THREE.PlaneGeometry(L, w); mg.rotateX(-PI / 2); const mk = noShadow(mesh(mg, once('drainMask', () => new THREE.MeshBasicMaterial({ colorWrite: false })), 0, rim - .004, 0, g)); mk.renderOrder = -2; mk.receiveShadow = false;
  const hh = Math.max(rim, .03); for (const s of [-1, 1]) { const wgeo = new THREE.BoxGeometry(L + 2 * wall, hh, wall); metricUV(wgeo, 3); mesh(wgeo, M.concrete, 0, rim - hh / 2, s * (w / 2 + wall / 2), g); }
  for (const s of [-1, 1]) box(wall, hh, w, M.concrete, s * (L / 2 + wall / 2), rim - hh / 2, 0, g);
  if (covers) { const cm = once('drainCover', () => texMat(gtex('concrete'), { roughness: .9, color: '#f1eee6' })); for (let x = -L / 2 + coverEvery / 2; x < L / 2 - coverLen / 2; x += coverEvery) { const cg = new THREE.BoxGeometry(coverLen, .07, w + wall * 1.6); metricUV(cg, 3); mesh(cg, cm, x, rim + .02, 0, g);
      for (const sx of [-1, 1]) noShadow(box(.16, .012, .04, M.black, x + sx * coverLen * .28, rim + .056, 0, g)); } }
  return done(g, L, rim, w + 2 * wall, { rim }); }

/** Parking row: bays side by side along x, cars nose in toward −z. anchors.bays = [{ x, z, ry }] (local). */
export function parking(o = {}) { const { bays = 6, angle = 90, w = 2.5, d = 5, surface = true, stops = true, sign = true, color } = o, g = root(o);
  const slant = angle < 89 ? (90 - angle) * PI / 180 : 0, pitch = w / Math.cos(slant), D = slant ? d * Math.cos(slant) + w * Math.sin(slant) : d, skew = D * Math.tan(slant), Wt = bays * pitch + skew;
  if (surface) { const geo = new THREE.PlaneGeometry(Wt + .3, D); geo.rotateX(-PI / 2); metricUV(geo, 3); noShadow(mesh(geo, groundMat('asphalt', color), 0, .02, 0, g)); }
  const r = [], list = [], LL = D / Math.cos(slant);
  for (let i = 0; i <= bays; i++) { const xf = -Wt / 2 + i * pitch; r.push([xf + skew / 2, 0, .1, LL, -slant]); }
  if (!slant) r.push([0, -D / 2 + .05, Wt, .1]);
  for (let i = 0; i < bays; i++) { const x = -Wt / 2 + (i + .5) * pitch + skew / 2; list.push({ x, z: 0, ry: PI - slant });
    if (stops) { const b = box(1.7, .1, .16, M.concrete, x + Math.sin(slant) * (D / 2 - .8), .07, -(D / 2 - .8) * Math.cos(slant) * (slant ? .95 : 1), g, .03); b.rotation.y = -slant; } }
  noShadow(mesh(flatQuads(r), M.paint, 0, .026, 0, g));
  if (sign) roadSign({ parent: g, kind: 'parking', x: -Wt / 2 - .35, z: -D / 2 + .2 });
  return done(g, Wt, .02, D, { bays: list }); }

/** Zebra crossing laid over a road. `length` = road width to cross, `w` = width of the crossing; along = direction of the ROAD. */
export function crossing(o = {}) { const { length = 6.5, w = 3, along = 'x', stripe = .5 } = o, g = root(o), q = new THREE.Group(); g.add(q); if (along === 'z') q.rotation.y = -PI / 2;
  const r = []; for (let z = -length / 2 + stripe / 2 + .1; z < length / 2 - stripe / 2; z += stripe * 2) r.push([0, z, w, stripe]);
  r.push([-w / 2 - .9, 0, .3, length], [w / 2 + .9, 0, .3, length]); noShadow(mesh(flatQuads(r), M.paint, 0, .028, 0, q));
  return done(g, along === 'z' ? length : w + 2.1, .03, along === 'z' ? w + 2.1 : length); }

/** Curved garden path through points [[x,z],…] (local). kind: 'gravel' | 'pavers' | 'stepping' | 'timber'. */
export function path(o = {}) { const { points = [[-6, 1.5], [-2, -.6], [2, .8], [6, -1]], w = 1.4, kind = 'gravel', edge = true } = o, g = root(o), pts = smooth(points, 10);
  if (kind === 'stepping') { const geo = once('stepGeo', () => { const s = new THREE.CylinderGeometry(.5, .52, .05, 9); const p = s.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .12 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } s.computeVertexNormals(); return s; });
    const items = []; let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= .68) { acc = 0; const sc = w * R(.42, .5); items.push({ p: [pts[i][0] + R(-.05, .05), .028, pts[i][1] + R(-.05, .05)], e: [0, rnd() * TAU, 0], s: [sc * R(.9, 1.15), 1, sc * R(.75, .95)], c: shade('#a9a49a', R(-.07, .05)) }); } }
    inst(geo, once('stepMat', () => mat('#ffffff', { roughness: .95 })), items, g);
  } else { const k = kind === 'pavers' ? 'paving' : kind, y = kind === 'timber' ? .09 : .03;
    noShadow(mesh(ribbon(pts, w, y, tileOf(k)), once('pathM.' + k, () => { const m = groundMat(k).clone(); twoScale(m, .06, .3, MIXV[k] || 0); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; return m; }), 0, 0, 0, g));
    if (kind === 'timber') for (const s of [-1, 1]) mesh(ribbon(pts, .08, .1, 1, s * (w / 2 + .02)), M.wood, 0, 0, 0, g);
    else if (edge) { const em = once('pathEdge', () => mat('#7d766c', { roughness: .9 })); for (const s of [-1, 1]) noShadow(mesh(ribbon(pts, .09, .045, 1, s * (w / 2 + .03)), em, 0, 0, 0, g)); } }
  return done(g, 0, .05, w, { points: pts }); }

const bladeGeo = () => once('bladeGeo', () => { const pos = [], col = []; for (let b = 0; b < 6; b++) { const a = b / 6 * TAU + R(-.4, .4), r0 = R(.01, .05), l = R(.6, 1), lean = R(.15, .55), wd = .028;
    const bx = Math.cos(a) * r0, bz = Math.sin(a) * r0, px = -Math.sin(a) * wd, pz = Math.cos(a) * wd, mx = bx + Math.cos(a) * lean * .35, mz = bz + Math.sin(a) * lean * .35, tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, mx + px * .7, l * .55, mz + pz * .7, bx - px, 0, bz - pz, mx + px * .7, l * .55, mz + pz * .7, mx - px * .7, l * .55, mz - pz * .7, mx - px * .7, l * .55, mz - pz * .7, mx + px * .7, l * .55, mz + pz * .7, tx, l, tz);
    for (const v of [.75, .75, .95, .75, .95, .95, .95, .95, 1.12]) col.push(v, v, v); } const g = soup(pos, col); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; });
const bladeMat = () => once('bladeMat', () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .9, side: THREE.DoubleSide }));
const GRASS_TONES = ['#5f8f3c', '#6f9e44', '#527f34', '#7da84e', '#8aa650'];
const LAWN_TONES = ['#6f9c4a', '#7ba853', '#648f42', '#86ae5c', '#739f4c', '#8fa85e'];
const turfTex = () => once('turfTex', () => canvasTex(256, 96, (c, w, h) => { c.clearRect(0, 0, w, h); const cs = ['#eef4d8', '#d6e2b8', '#c2d3a2', '#f6f8e2', '#b4c692']; c.lineCap = 'round';
  for (let i = 0; i < 95; i++) { const x = 6 + rnd() * (w - 12), hh = h * R(.35, .98), lean = R(-16, 16); const gr = c.createLinearGradient(0, h, 0, h - hh); gr.addColorStop(0, '#93a878'); gr.addColorStop(1, cs[i % 5]); c.strokeStyle = gr; c.lineWidth = R(2.2, 4.2);
    c.beginPath(); c.moveTo(x, h + 2); c.quadraticCurveTo(x + lean * .25, h - hh * .6, Math.min(w - 3, Math.max(3, x + lean)), h - hh); c.stroke(); } }));
const turfGeo = () => once('turfGeo', () => { const pos = [], uv = [], nor = [], idx = []; for (let k = 0; k < 3; k++) { const a = k / 3 * PI + .2, cx = Math.cos(a) * .5, cz = Math.sin(a) * .5, b = k * 4, u0 = k * .13;
    pos.push(-cx, 0, -cz, cx, 0, cz, cx * 1.08, 1, cz * 1.08, -cx * 1.08, 1, -cz * 1.08); uv.push(u0, 0, u0 + .74, 0, u0 + .74, 1, u0, 1); nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; });
function tuftItems(n, sample, h, wide = 1.3, tones = GRASS_TONES) { const items = []; for (let i = 0; i < n; i++) { const p = sample(); if (!p) continue; const s = h * R(.6, 1.3); items.push({ p: [p[0], p[2] || 0, p[1]], e: [0, rnd() * TAU, 0], s: [s * wide, s, s * wide], c: pick(tones) }); } return items; }
/** Instanced grass tufts scattered over an area: { w, d } rectangle or { r } disc, or `points` polygon. */
export function grassTufts(o = {}) { const { w = 4, d = 4, r = 0, n = 300, h = .22, points } = o, g = root(o);
  let bx0 = 0, bx1 = 0, bz0 = 0, bz1 = 0; if (points) { bx0 = Math.min(...points.map(p => p[0])); bx1 = Math.max(...points.map(p => p[0])); bz0 = Math.min(...points.map(p => p[1])); bz1 = Math.max(...points.map(p => p[1])); }
  const sample = points ? () => { for (let k = 0; k < 12; k++) { const x = R(bx0, bx1), z = R(bz0, bz1); if (inPoly(x, z, points)) return [x, z]; } return null; } : r ? () => { const a = rnd() * TAU, rr = Math.sqrt(rnd()) * r; return [Math.cos(a) * rr, Math.sin(a) * rr]; } : () => [R(-w / 2, w / 2), R(-d / 2, d / 2)];
  inst(bladeGeo(), bladeMat(), tuftItems(n, sample, h), g, false); return done(g, points ? bx1 - bx0 : r ? 2 * r : w, h, points ? bz1 - bz0 : r ? 2 * r : d); }

/** Lawn with a slightly raised edge and instanced grass tufts. Rectangle w × d (rounded corners) or `points` polygon [[x,z],…] (smoothed). */
export function lawn(o = {}) { const { w = 8, d = 6, points, tufts = true, h = .05, corner = .6, smoothEdge = true, color, edge = true, clear = [] } = o, g = root(o);
  const clr = clear.map(cl => cl.points ? { pts: smooth(cl.points, 10), r: (cl.w ?? 1.4) / 2 + .12 } : { x: cl.x || 0, z: cl.z || 0, r: cl.r ?? 1 });
  const blocked = (x, z) => clr.some(cl => { if (!cl.pts) return Math.hypot(x - cl.x, z - cl.z) < cl.r; for (let i = 1; i < cl.pts.length; i++) { const a = cl.pts[i - 1], b = cl.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < cl.r) return true; } return false; });
  let poly; if (points) poly = smoothEdge ? smooth(points, 8, true) : points; else { poly = []; const c = Math.min(corner, w / 2, d / 2); for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]]) for (let k = 0; k <= 5; k++) { const a = a0 + k / 5 * PI / 2; poly.push([sx * (w / 2 - c) + Math.cos(a) * c, sz * (d / 2 - c) + Math.sin(a) * c]); } }
  const shp = (pl, grow = 0) => { let cx = 0, cz = 0; pl.forEach(p => { cx += p[0] / pl.length; cz += p[1] / pl.length; }); const s = new THREE.Shape(); pl.forEach((p, i) => { const dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1, x = p[0] + dx / l * grow, z = p[1] + dz / l * grow; i ? s.lineTo(x, -z) : s.moveTo(x, -z); }); return s; };
  if (edge) { const eg = new THREE.ExtrudeGeometry(shp(poly, .025), { depth: h * .4, bevelEnabled: false }); eg.rotateX(-PI / 2); noShadow(mesh(eg, once('lawnEdge', () => mat('#3d3a2a', { roughness: 1 })), 0, 0, 0, g)); }
  const lg = new THREE.ExtrudeGeometry(shp(poly), { depth: h, bevelEnabled: false }); lg.rotateX(-PI / 2); metricUV(lg, 3); noShadow(mesh(lg, groundMat('grass', color), 0, 0, 0, g));
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; poly.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
  if (tufts) { const area = (x1 - x0) * (z1 - z0), n = Math.min(typeof tufts === 'number' ? tufts : Math.round(area * 34), 14000), items = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) { const x = R(x0, x1), z = R(z0, z1); if (!inPoly(x, z, poly)) continue; if (clr.length && blocked(x, z)) break; const ww = R(.22, .42); items.push({ p: [x, h - .004, z], e: [0, rnd() * TAU, 0], s: [ww, R(.045, .1), ww], c: pick(LAWN_TONES) }); break; }
    inst(turfGeo(), leafMat(turfTex(), { key: 'turf', props: { alphaTest: .35, roughness: .95 } }), items, g, false); }
  return done(g, x1 - x0, h, z1 - z0, { top: h, poly }); }

/** Irregular soft-edged ground patch to break up flat ground. kind: 'earth' | 'sand' | 'leaves' | 'gravel' | 'dry' | 'moss' | 'puddle' | 'oil'. */
export function patch(o = {}) { const { kind = 'earth', w = 3, d = 2.2 } = o, g = root(o), v = Math.floor(rnd() * 3);
  const m = once('patch.' + kind + v, () => { const P = { earth: ['#9a6a48', ['#7a5236', '#b98a62', '#6a4630']], sand: ['#d5c092', ['#b9a274', '#efe2ba']], leaves: ['#7b6a45', ['#a8642c', '#c89a3a', '#8a4a22', '#6e7a34', '#d2b04a']], gravel: ['#8f8676', ['#b3aa9a', '#6f675a', '#c9c1b2']], dry: ['#a39a58', ['#b8ad62', '#8f8a48', '#c9bd78']], moss: ['#4d6b34', ['#3d5a2a', '#6a8a40']], puddle: ['#39403c', ['#39403c']], oil: ['#1c1c1e', ['#1c1c1e', '#2a2a2e']] }[kind] || ['#9a6a48', ['#7a5236']];
    const t = canvasTex(256, 256, (c, W2, H2) => { c.clearRect(0, 0, W2, H2); c.fillStyle = P[0]; c.beginPath(); const ph = rnd() * 6; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = 92 * (1 + .16 * Math.sin(a * 3 + ph) + .1 * Math.sin(a * 5 + ph * 2) + .06 * Math.sin(a * 9)); c[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } c.filter = 'blur(9px)'; c.fill(); c.filter = 'none';
      c.globalCompositeOperation = 'source-atop'; if (kind === 'leaves') { for (let i = 0; i < 420; i++) { c.fillStyle = pick(P[1]); c.save(); c.translate(rnd() * W2, rnd() * H2); c.rotate(rnd() * 6); c.beginPath(); c.ellipse(0, 0, R(3, 6), R(1.5, 3), 0, 0, TAU); c.fill(); c.restore(); } } else dots(c, W2, H2, kind === 'puddle' || kind === 'oil' ? 40 : 2600, P[1], .8, 2.6, .3, .8);
      c.globalCompositeOperation = 'source-over'; }); const mm = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: kind === 'puddle' ? .05 : kind === 'oil' ? .3 : .95, metalness: kind === 'puddle' ? .4 : 0, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5 }); return mm; });
  const geo = once('patchGeo', () => { const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-PI / 2); return p; }); const ms = noShadow(mesh(geo, m, 0, .024, 0, g)); ms.scale.set(w, 1, d); ms.rotation.y = rnd() * TAU; return done(g, w, 0, d); }

// =====================================================================================================
// 2. vegetation
// =====================================================================================================
function leafShape(c, len, wd) { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(wd, len * .2, wd * .85, len * .75, 0, len); c.bezierCurveTo(-wd * .85, len * .75, -wd, len * .2, 0, 0); c.fill(); }
/** Alpha-tested rosette of leaves / blossoms (256², transparent). type: 'leaf' | 'pinnate' | 'bloom' | 'flower' */
function sprayTex(key, { type = 'leaf', tones = ['#4f7d33', '#5d8c3a', '#44702c'], n = 16, len = 80, wd = 28, vein = 'rgba(210,230,150,.35)', centre = '#f2c230' } = {}) {
  return once('spray.' + key, () => canvasTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256);
    if (type === 'pinnate') { for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.2, .2), L = len * R(.8, 1.1); c.save(); c.translate(128, 128); c.rotate(a); c.strokeStyle = '#6b6a3a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, L); c.stroke();
        for (let y = 12; y < L; y += 7) for (const s of [-1, 1]) { c.fillStyle = pick(tones); c.save(); c.translate(0, y); c.rotate(s * -1.1); c.beginPath(); c.ellipse(0, wd * .5, 3.3, wd * .5, 0, 0, TAU); c.fill(); c.restore(); } c.restore(); } }
    else if (type === 'bloom') { for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 105; c.save(); c.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.rotate(rnd() * 6); for (let k = 0; k < 3; k++) { c.rotate(TAU / 3); c.fillStyle = pick(tones); leafShape(c, len * R(.8, 1.1), wd); } c.restore(); } }
    else if (type === 'flower') { c.translate(128, 128); for (let k = 0; k < 5; k++) { c.rotate(TAU / 5); c.fillStyle = tones[k % tones.length]; leafShape(c, 118, 62); } c.fillStyle = centre; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill(); }
    else { for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.25, .25) + ring * .4, L = len * R(.75, 1.1) * (ring ? .62 : 1); c.save(); c.translate(128, 128); c.rotate(a); c.translate(0, ring ? 4 : R(8, 34)); c.fillStyle = pick(tones); leafShape(c, L, wd * (ring ? .8 : 1));
        c.strokeStyle = vein; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 3); c.lineTo(0, L * .9); c.stroke(); c.restore(); } } })); }
const tuftGeo = () => once('tuftGeo', () => { const pos = [], uv = [], nor = [], idx = []; const quad = (ax, ay, az, bx, by, bz, cy = 0) => { const b = pos.length / 3; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(ax * s * .5 + bx * t * .5, ay * s * .5 + by * t * .5 + cy, az * s * .5 + bz * t * .5); uv.push(s * .5 + .5, t * .5 + .5); nor.push(0, 1, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad(1, 0, 0, 0, .25, -.97); quad(.94, .34, 0, 0, .1, 1, 0); quad(.6, 0, .8, 0, 1, 0, .05); quad(-.7, 0, .7, .1, .95, .1, .0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; });
const cardGeo = () => once('cardGeo', () => { const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-PI / 2); return p; });   // single card facing +y
/** foliage material: alpha-tested, double sided, shaded with the tuft's own "up" normal on both faces (soft volumetric look) */
function leafMat(tex, o = {}) { return once('leafMat.' + tex.uuid + (o.key || ''), () => { const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .42, side: THREE.DoubleSide, roughness: .78, ...o.props });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); }; m.customProgramCacheKey = () => 'envleaf'; return m; }); }
const massGeo = () => once('massGeo', () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 + x * 2) + .08 * Math.sin(y * 9 + z * 7); p.setXYZ(i, x * k, y * k, z * k); } const nn = g.attributes.normal; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1; nn.setXYZ(i, p.getX(i) / l, p.getY(i) / l * .6 + .4, p.getZ(i) / l); } g.normalizeNormals(); return g; });
const mottleTex = (rx = 4, ry = 3) => once('mottle' + rx, () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9a9c8c'; g.fillRect(0, 0, w, h); dots(g, w, h, 200, ['#6c6e60', '#7a7c6c'], 4, 9, .4, .8);
  const cs = ['#d2d6bc', '#b4b8a0', '#eaeed4', '#a3a78f', '#dde1c6', '#c2c6ac']; for (let i = 0; i < 3200; i++) { g.fillStyle = cs[i % 6]; g.globalAlpha = R(.6, 1); g.save(); g.translate(rnd() * w, rnd() * h); g.rotate(rnd() * TAU); g.beginPath(); g.ellipse(0, 0, R(3.5, 7), R(1.4, 2.6), 0, 0, TAU); g.fill(); g.restore(); } g.globalAlpha = 1; }, [rx, ry]));
const massMat = () => once('massMat', () => texMat(mottleTex(), { roughness: 1 }));
function barkMat(color, rings = false) { return once('bark.' + color + rings, () => texMat(once('barkTex' + rings, () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, w, h);
  if (rings) { for (let y = 0; y < h; y += h / 5) { g.fillStyle = 'rgba(40,32,24,.5)'; g.fillRect(0, y, w, 5); g.fillStyle = 'rgba(255,250,240,.25)'; g.fillRect(0, y + 5, w, 4); } dots(g, w, h, 500, ['#6c6258', '#ddd6cc'], 1, 3, .1, .3); }
  else for (let i = 0; i < 420; i++) { g.strokeStyle = `rgba(${rnd() > .45 ? '45,36,28' : '235,228,215'},${R(.15, .5)})`; g.lineWidth = R(1, 3.5); const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + R(-6, 6), y + 20, x + R(-6, 6), y + 40, x + R(-5, 5), y + R(40, 90)); g.stroke(); } }, [1, 1])), { color, roughness: .95 })); }
const jitterCol = (hex, f = .08) => { const c = new THREE.Color(hex); c.offsetHSL(R(-.012, .012), R(-.05, .05), R(-f, f)); return c; };
function randInBall() { let x, y, z; do { x = R(-1, 1); y = R(-1, 1); z = R(-1, 1); } while (x * x + y * y + z * z > 1); return [x, y, z]; }

const TREES = {
  rain: { h: 14, len: [3.2, 5.6], ratio: .7, levels: 4, forks: 4, angle: .95, angle2: .55, lift: .05, minY: .1, trunkR: .55, bark: '#6b5a4b',
    leaf: { type: 'pinnate', tones: ['#4c7a30', '#5b8a38', '#3f6a29', '#6a963f'], n: 9, len: 112, wd: 13, size: 2.3, count: 7, blob: 1.5, flat: .5 }, mass: '#3b6228' },
  angsana: { h: 13, len: [4.6, 3.6], ratio: .74, levels: 4, forks: 3, angle: .5, angle2: .6, lift: -.035, minY: -.35, trunkR: .36, bark: '#75675a',
    leaf: { type: 'leaf', tones: ['#5a8a36', '#6a9a40', '#4d7b2f', '#79a548'], n: 15, len: 64, wd: 24, size: 1.7, count: 7, blob: 1.25, flat: .9, dy: -.35 }, mass: '#446f2c' },
  mango: { h: 8, len: [1.8, 2.3], ratio: .74, levels: 3, forks: 4, angle: .8, angle2: .62, lift: .03, minY: 0, trunkR: .27, bark: '#57493e',
    leaf: { type: 'leaf', tones: ['#2f5a26', '#3a6a2c', '#27501f', '#4a7a30', '#356428', '#6a6a34'], n: 14, len: 104, wd: 15, size: 1.55, count: 12, blob: 1.05, flat: .8 }, mass: '#2c4f22' },
  flame: { h: 9, len: [2.5, 4.0], ratio: .68, levels: 3, forks: 4, angle: 1.1, angle2: .5, lift: .05, minY: .06, trunkR: .32, bark: '#857768',
    leaf: { type: 'pinnate', tones: ['#5f9a3a', '#6faa44', '#528a32'], n: 10, len: 112, wd: 11, size: 2.0, count: 9, blob: 1.2, flat: .35 }, mass: '#47752f',
    bloom: { tones: ['#e23a1e', '#f0541f', '#d42a1a', '#f47a2a'], n: 60, len: 22, wd: 12, p: .5, size: 1.5 } },
  frangipani: { h: 4.5, len: [1.0, 1.15], ratio: .84, levels: 3, forks: 3, angle: .78, angle2: .62, lift: .04, minY: .1, trunkR: .15, taper: .9, stub: 1.18, bark: '#a59f94', along: false,
    leaf: { type: 'leaf', tones: ['#4d7f35', '#5b8f3c', '#3f6f2d'], n: 11, len: 108, wd: 30, size: 1.0, count: 2, blob: .18, flat: 1, up: 2.5 },
    bloom: { tones: ['#fffaf0', '#fff6d8', '#ffffff'], n: 16, len: 26, wd: 15, p: 1, size: .55, extra: true, centre: '#f5c531' } },
  ketapang: { h: 12, tiers: [[3.4, 4.6], [5.2, 4.3], [6.9, 3.5], [8.4, 2.6], [9.7, 1.6]], trunkR: .3, bark: '#7c6f62',
    leaf: { type: 'leaf', tones: ['#3f7a2c', '#4c8a33', '#356a26', '#5b9a3a', '#447f2e', '#3a7229', '#4f8f36', '#8a8f3a'], n: 10, len: 104, wd: 46, size: 1.5, count: 3, blob: .7, flat: .14, up: 4 }, mass: null },
};
/** Tropical tree. kind: 'rain' | 'angsana' | 'mango' | 'frangipani' | 'flame' | 'ketapang'. h = total height (m). */
export function tree(o = {}) { const { kind = 'rain' } = o, P = TREES[kind] || TREES.rain, h = o.h || P.h, g = root(o), t = new THREE.Group(); g.add(t);
  const thick = [], thin = [], tips = [], taper = P.taper || .8, wig = P.wiggle ?? .1;
  const branch = (start, dir, len, r, level) => { const seg = level === 0 ? 5 : 4, p = start.clone(), d = dir.clone(), last = level >= P.levels, r1 = r * (last ? .3 : taper), pts = [{ x: p.x, y: p.y, z: p.z, r: r * (level === 0 ? 1.45 : 1) }];
    for (let i = 1; i <= seg; i++) { d.x += R(-1, 1) * wig; d.z += R(-1, 1) * wig; if (level) d.y += P.lift; d.normalize(); p.addScaledVector(d, len / seg);
      pts.push({ x: p.x, y: p.y, z: p.z, r: (level === 0 && i === 1 ? r * 1.08 : r + (r1 - r) * i / seg) }); if (P.along !== false && level >= P.levels - 1 && i >= 2 && i < seg + (last ? 0 : 1)) tips.push({ p: p.clone(), w: .65 }); }
    (level < 2 ? thick : thin).push(pts); if (last) { tips.push({ p: p.clone(), w: 1, end: true }); return; }
    const n = level === 0 ? P.forks : (rnd() < .5 ? 3 : 2), a0 = rnd() * TAU, u = new V3(1, 0, 0); if (Math.abs(d.x) > .8) u.set(0, 0, 1); u.addScaledVector(d, -u.dot(d)).normalize(); const v = new V3().crossVectors(d, u);
    for (let k = 0; k < n; k++) { const az = a0 + k / n * TAU + R(-.3, .3), ang = (level === 0 ? P.angle : P.angle2) * R(.8, 1.2);
      const cd = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(u, Math.sin(ang) * Math.cos(az)).addScaledVector(v, Math.sin(ang) * Math.sin(az)); if (cd.y < P.minY) cd.y = P.minY; cd.normalize();
      branch(p, cd, (level === 0 ? P.len[1] : len * P.ratio) * R(.85, 1.1), r1 * (n > 2 ? .64 : .74) * (P.stub || 1), level + 1); } };
  if (P.tiers) { const H = 11, tr = []; for (let i = 0; i <= 8; i++) tr.push({ x: Math.sin(i * 1.3) * .05, y: H * i / 8, z: Math.cos(i * 1.7) * .05, r: P.trunkR * (i === 0 ? 1.4 : 1 - .75 * i / 8) }); thick.push(tr);
    for (const [y, rad] of P.tiers) { const nb = 5, a0 = rnd() * TAU; for (let b = 0; b < nb; b++) { const az = a0 + b / nb * TAU + R(-.2, .2), L = rad * R(.85, 1.1), dir = new V3(Math.cos(az), .1, Math.sin(az)), pts = [];
        for (let i = 0; i <= 5; i++) { const s = i / 5 * L, px = dir.x * s, pz = dir.z * s, py = y + .1 * s + .015 * s * s; pts.push({ x: px, y: py, z: pz, r: .07 * (1.1 - i / 5 * .8) * (rad / 3 + .4) }); if (i >= 1) tips.push({ p: new V3(px, py, pz), w: 1 });
          if (i === 2 || i === 4) for (const sd of [-1, 1]) { const a2 = az + sd * R(.7, 1.0), l2 = L * R(.3, .42); thin.push([{ x: px, y: py, z: pz, r: .035 }, { x: px + Math.cos(a2) * l2, y: py + .08, z: pz + Math.sin(a2) * l2, r: .012 }]);
            tips.push({ p: new V3(px + Math.cos(a2) * l2 * .5, py + .05, pz + Math.sin(a2) * l2 * .5), w: 1 }, { p: new V3(px + Math.cos(a2) * l2, py + .08, pz + Math.sin(a2) * l2), w: 1 }); } }
        thin.push(pts); } }
    tips.push({ p: new V3(0, H, 0), w: 1.5 });
  } else branch(new V3(0, 0, 0), new V3(R(-.04, .04), 1, R(-.04, .04)).normalize(), P.len[0], P.trunkR, 0);
  const bm = barkMat(P.bark); if (thick.length) mesh(tubes(thick, 9, 1.6), bm, 0, 0, 0, t); if (thin.length) mesh(tubes(thin, 5, 1.6, true), bm, 0, 0, 0, t);
  const c = new V3(); let top = 0, rad = 0; tips.forEach(tp => c.addScaledVector(tp.p, 1 / tips.length));
  const lf = P.leaf, tex = sprayTex(kind, lf), leaves = [], blooms = [], mass = [], bl = P.bloom, up = lf.up ?? .55, col = (o.leafColor ? [o.leafColor] : ['#ffffff', '#e9f0dc', '#d6e2c4', '#fbf6d8']);
  for (const tp of tips) { const cnt = Math.max(1, Math.round(lf.count * tp.w));
    if (P.mass && tp.end) { const my = lf.blob * .6 * (lf.flat < .5 ? .7 : 1); mass.push({ p: [tp.p.x, tp.p.y - lf.blob * .25, tp.p.z], s: [lf.blob * .8, my * .94, lf.blob * .8], e: [0, rnd() * 6, 0], c: new THREE.Color(P.mass).multiplyScalar(R(1.15, 1.45)) });
      for (let j = 0; j < 12; j++) { const a = rnd() * TAU, e = Math.asin(R(-.35, 1)), d = new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), ss = lf.size * R(.7, 1.1), px = tp.p.x + d.x * lf.blob * .92, py = tp.p.y - lf.blob * .25 + d.y * my * 1.08, pz = tp.p.z + d.z * lf.blob * .92; top = Math.max(top, py + ss * .3); rad = Math.max(rad, Math.hypot(px, pz) + ss * .4);
        leaves.push({ p: [px, py, pz], q: aim(d.add(new V3(0, .35, 0)), rnd() * TAU), s: ss, c: _col.set(pick(col)).clone().multiplyScalar(R(.82, 1.08)) }); } }
    for (let j = 0; j < cnt; j++) { const b = randInBall(), pos = new V3(tp.p.x + b[0] * lf.blob, tp.p.y + b[1] * lf.blob * lf.flat + (lf.dy || 0) * rnd(), tp.p.z + b[2] * lf.blob);
      const out = pos.clone().sub(c); out.y = Math.max(out.y, 0) + up * out.length() * .6 + .2; out.normalize(); out.x += R(-.3, .3); out.z += R(-.3, .3); const q = aim(out, rnd() * TAU), s = lf.size * R(.75, 1.25);
      top = Math.max(top, pos.y + s * .3); rad = Math.max(rad, Math.hypot(pos.x, pos.z) + s * .4);
      if (bl && !bl.extra && out.y > .45 && rnd() < bl.p) blooms.push({ p: [pos.x, pos.y + .15, pos.z], q, s: bl.size * R(.8, 1.3) });
      else leaves.push({ p: [pos.x, pos.y, pos.z], q, s, c: _col.set(pick(col)).clone().multiplyScalar(R(.82, 1.08)) }); }
    if (bl && bl.extra && tp.end) blooms.push({ p: [tp.p.x + R(-.1, .1), tp.p.y + .16, tp.p.z + R(-.1, .1)], q: aim(new V3(R(-.3, .3), 1, R(-.3, .3)), rnd() * 6), s: bl.size * R(.8, 1.2) }); }
  { let y0 = 1e9, y1 = -1e9; leaves.forEach(L => { y0 = Math.min(y0, L.p[1]); y1 = Math.max(y1, L.p[1]); }); const tiered = !!P.tiers;
    leaves.forEach(L => { const f = (L.p[1] - y0) / (y1 - y0 || 1), rr = Math.min(1, Math.hypot(L.p[0] - c.x, L.p[2] - c.z) / (rad || 1)); L.c.multiplyScalar(tiered ? .7 + .22 * rr + .08 * f : Math.min(1, .56 + .34 * f + .16 * rr)); }); }
  inst(tuftGeo(), leafMat(tex), leaves, t); if (mass.length) inst(massGeo(), massMat(), mass, t);
  if (blooms.length) inst(tuftGeo(), leafMat(sprayTex(kind + '.bloom', { type: 'bloom', ...bl })), blooms, t);
  const k = h / top; t.scale.setScalar(k); return done(g, rad * 2 * k, h, rad * 2 * k, { crown: [c.x * k, c.y * k, c.z * k], crownR: rad * k, shade: [0, 0, 0] }); }

// ---- palms ----
function frondGeo(key, { L = 4.5, droop = .5, n = 30, lw = .05, ll = .8, rise = .35, tone = '#3f7a2e', stiff = 0 } = {}) { return once('frond.' + key, () => { const pos = [], col = [], C = new THREE.Color(tone), P = (t) => [0, L * (rise * t - droop * t * t), L * (t - .2 * droop * t * t)];
  const push = (a, b, c2, k) => { pos.push(...a, ...b, ...c2); for (const kk of k) col.push(C.r * kk, C.g * kk, C.b * kk); };
  for (let i = 0; i < n; i++) { const t = i / n, a = P(t), b = P((i + 1) / n), w = .035 * (1.2 - t); const yk = [1.3, 1.3, 1.3]; push([-w, a[1], a[2]], [w, a[1], a[2]], [w, b[1], b[2]], yk); push([-w, a[1], a[2]], [w, b[1], b[2]], [-w, b[1], b[2]], yk);
    if (t < .1) continue; const dt = .36 / n, p0 = P(t - dt), p1 = P(t + dt), lenL = ll * (.5 + .5 * Math.sin(PI * Math.min(1, t * 1.25))) * (1 - .5 * t * t * t), sw = .2 + .6 * t;
    for (const s of [-1, 1]) { const len = lenL * R(.88, 1.1), k0 = R(.8, 1.1), dx = s * Math.cos(sw), dz = Math.sin(sw), sag = (.18 + droop * .55) * (1 - stiff) * R(.8, 1.2), lift = .22 * len * (1 - droop * .5);
      const m0 = [p0[0] + dx * len * .5, p0[1] + lift - sag * len * .12, p0[2] + dz * len * .5], m1 = [p1[0] + dx * len * .5, p1[1] + lift - sag * len * .12, p1[2] + dz * len * .5 + lw * .2], tip = [a[0] + dx * len, a[1] + lift * .6 - sag * len * .75, a[2] + dz * len];
      push(p0, p1, m1, [.7 * k0, .7 * k0, .95 * k0]); push(p0, m1, m0, [.7 * k0, .95 * k0, .95 * k0]); push(m0, m1, tip, [.95 * k0, .95 * k0, 1.2 * k0]); } }
  const g = soup(pos, col), nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { const y = Math.abs(nn.getY(i)); nn.setXYZ(i, nn.getX(i) * .4, .6 + y * .4, nn.getZ(i) * .4); } g.normalizeNormals(); return g; }); }
const frondMat = () => once('frondMat', () => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, roughness: .7 }); m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); }; m.customProgramCacheKey = () => 'envfrond'; return m; });
function fanGeo() { return once('fanGeo', () => { const pos = [], col = [], C = new THREE.Color('#4a7f34'), hub = [0, .25, 1.15], push = (a, b, c2, k) => { pos.push(...a, ...b, ...c2); for (const kk of k) col.push(C.r * kk, C.g * kk, C.b * kk); };
  push([-.02, 0, 0], [.02, 0, 0], [.02, .25, 1.15], [1.4, 1.4, 1.4]); push([-.02, 0, 0], [.02, .25, 1.15], [-.02, .25, 1.15], [1.4, 1.4, 1.4]);
  const N = 22, ray = (a, r, y) => [hub[0] + Math.sin(a) * r, hub[1] + y - Math.abs(a) * .1 * r - r * r * .12, hub[2] + Math.cos(a) * r];
  for (let i = 0; i < N; i++) { const a0 = -2 + i / N * 4, a1 = -2 + (i + 1) / N * 4, am = (a0 + a1) / 2, r = .95 * R(.9, 1.08); push(hub, ray(a0, .62, -.03), ray(am, r, .05), [.7, .85, 1.15]); push(hub, ray(am, r, .05), ray(a1, .62, -.03), [.7, 1.15, .85]); }
  const g = soup(pos, col), nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * .5, .5 + Math.abs(nn.getY(i)) * .5, nn.getZ(i) * .5); g.normalizeNormals(); return g; }); }
function crownItems(top, n, kindKey, G, spec, items) { // distributes fronds over 3 droop variants
  for (let i = 0; i < n; i++) { const f = i / (n - 1 || 1), v = f < .3 ? 0 : f < .7 ? 1 : 2, pitch = spec.p0 + (spec.p1 - spec.p0) * f + R(-.1, .1), yaw = i * 2.4 + R(-.2, .2);
    (items[v] = items[v] || []).push({ p: [top.x, top.y, top.z], e: [-pitch, yaw, R(-.25, .25)], s: R(.85, 1.08) * (spec.s || 1), c: _col.setScalar(R(.85, 1.1)).clone() }); } }
const PALMS = { coconut: { h: 9, r: .17, n: 26, L: 4.8, lean: .18, bark: '#8a7a68', p0: 1.15, p1: -.5, tone: '#31612a' }, royal: { h: 11, r: .24, n: 18, L: 3.9, lean: 0, bark: '#a7a39a', p0: 1.2, p1: -.3, tone: '#2e5d27' },
  areca: { h: 4.2, r: .045, n: 7, L: 1.7, lean: .1, bark: '#9aa052', p0: 1.25, p1: .0, tone: '#4c8433' }, fan: { h: 5.5, r: .16, n: 26, L: 1.2, lean: .04, bark: '#6f6354', p0: 1.3, p1: -.7, tone: '#4a7f34' } };
/** Palm. kind: 'coconut' | 'royal' | 'areca' (clump of thin stems) | 'fan'. h = height to the crown base, lean = sideways curve (fraction of h). */
export function palm(o = {}) { const { kind = 'coconut' } = o, P = PALMS[kind] || PALMS.coconut, h = o.h || P.h, lean = o.lean ?? P.lean, g = root(o), items = [], paths = [], sc = kind === 'areca' ? h / P.h : Math.min(1.25, Math.max(.75, h / P.h));
  const stems = kind === 'areca' ? (o.stems || 6) : 1, tops = [];
  for (let s = 0; s < stems; s++) { const az = kind === 'areca' ? s / stems * TAU + R(-.3, .3) : (o.leanDir ?? 0), hh = kind === 'areca' ? h * R(.55, 1) : h, bx = kind === 'areca' ? Math.cos(az) * R(.08, .3) : 0, bz = kind === 'areca' ? Math.sin(az) * R(.08, .3) : 0, pts = [], r = P.r * sc;
    for (let i = 0; i <= 10; i++) { const t = i / 10, off = lean * hh * t * t; pts.push({ x: bx + Math.cos(az) * off, y: hh * t, z: bz + Math.sin(az) * off, r: r * (1 - .32 * t) + (kind === 'coconut' ? r * .7 * Math.exp(-t * 14) : kind === 'royal' ? r * .35 * Math.sin(Math.min(1, t * 1.6) * PI) : 0) }); }
    paths.push(pts); const e = pts[10], top = new V3(e.x, e.y, e.z); tops.push(top);
    if (kind === 'royal' || kind === 'areca') { const L2 = kind === 'royal' ? 1.5 * sc : .5 * sc; mesh(tubes([[{ ...e, r: e.r * 1.25 }, { x: e.x, y: e.y + L2 * .6, z: e.z, r: e.r * 1.15 }, { x: e.x, y: e.y + L2, z: e.z, r: e.r * .6 }]], 10), once('shaft', () => mat('#6f9a45', { roughness: .5 })), 0, 0, 0, g); top.y += L2 * .95; }
    else sph(P.r * 1.5 * sc, once('palmHub', () => mat('#6a5540', { roughness: 1 })), top.x, top.y - .05, top.z, g, 8);
    crownItems(top, kind === 'areca' ? P.n : (o.fronds || P.n), kind, null, { p0: P.p0, p1: P.p1, s: sc }, items);
    if (kind === 'coconut' && o.coconuts !== false) { const cm = once('cocoMat', () => mat('#ffffff', { roughness: .6 })), nuts = []; for (let i = 0; i < 11; i++) { const a = i * 2.1; nuts.push({ p: [top.x + Math.cos(a) * R(.2, .34), top.y - R(.22, .55), top.z + Math.sin(a) * R(.2, .34)], s: [.14, .17, .14], e: [R(-.3, .3), 0, R(-.3, .3)], c: pick(['#7f9a3a', '#93a544', '#b89a3e', '#6c8a34']) }); } inst(once('nutGeo', () => new THREE.SphereGeometry(1, 10, 8)), cm, nuts, g); } }
  mesh(tubes(paths, kind === 'areca' ? 7 : 12, kind === 'areca' ? .9 : .6), barkMat(P.bark, true), 0, 0, 0, g);
  items.forEach((list, v) => { if (!list) return; const geo = kind === 'fan' ? fanGeo() : frondGeo(kind + v, { L: P.L, droop: [.22, .5, .9][v], n: kind === 'areca' ? 22 : 46, ll: kind === 'areca' ? .42 : kind === 'royal' ? .78 : 1.0, tone: P.tone, rise: kind === 'areca' ? .5 : .35 }); inst(geo, frondMat(), list, g); });
  const t0 = tops[0], cr = P.L * sc; return done(g, cr * 2, h + cr * .8, cr * 2, { top: [t0.x, t0.y, t0.z] }); }

function bananaLeafGeo(v) { return once('banLeaf' + v, () => { const pos = [], col = [], n = 14, L = 2.0 + v * .25, C = new THREE.Color('#5c9a36'), pts = []; let ang = 1.15, y = 0, z = 0;
  for (let i = 0; i <= n; i++) { pts.push([0, y, z]); ang -= (1.5 + v * .45) / n * (.5 + i / n); y += Math.sin(ang) * L / n; z += Math.cos(ang) * L / n; }
  const push = (a, b, c2, k) => { pos.push(...a, ...b, ...c2); for (const kk of k) col.push(C.r * kk, C.g * kk * (kk > 1.2 ? 1.05 : 1), C.b * kk); };
  const hw = (t) => t < .14 ? 0 : .33 * Math.pow(Math.sin(PI * Math.min(1, (t - .14) / .86 * .97 + .03)), .55);
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], t0 = i / n, t1 = (i + 1) / n; push([-.022, a[1], a[2]], [.022, a[1], a[2]], [.022, b[1], b[2]], [1.5, 1.5, 1.5]); push([-.022, a[1], a[2]], [.022, b[1], b[2]], [-.022, b[1], b[2]], [1.5, 1.5, 1.5]);
    if (hw(t1) <= 0) continue; for (const s of [-1, 1]) { const torn = rnd() < .38, dr = torn ? R(.06, .2) : R(0, .03), gap = torn ? .025 : .004, k = R(.82, 1.08), w0 = hw(t0) || .02, w1 = hw(t1) || .02;
      const e0 = [s * w0 * .93, a[1] + w0 * .32 - dr * w0 * 3, a[2] + gap], e1 = [s * w1 * .93, b[1] + w1 * .32 - dr * w1 * 3, b[2] - gap]; push(a, b, e1, [.9 * k, .9 * k, 1.1 * k]); push(a, e1, e0, [.9 * k, 1.1 * k, 1.1 * k]); } }
  const g = soup(pos, col), nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * .5, .5 + Math.abs(nn.getY(i)) * .5, nn.getZ(i) * .5 + .2); g.normalizeNormals(); return g; }); }
/** Banana clump: several pseudostems with broad torn leaves. h = overall height. */
export function banana(o = {}) { const { h = 3.4, stems = 4 } = o, g = root(o), paths = [], items = [[], []];
  for (let s = 0; s < stems; s++) { const a = s / stems * TAU + R(-.4, .4), bx = Math.cos(a) * R(.15, .45) * (s ? 1 : 0), bz = Math.sin(a) * R(.15, .45) * (s ? 1 : 0), k = s === 0 ? 1 : R(.5, .9), hs = h * .52 * k, ln = R(.04, .12), pts = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push({ x: bx + Math.cos(a) * ln * t * t * hs, y: hs * t, z: bz + Math.sin(a) * ln * t * t * hs, r: (.12 - .05 * t) * (.6 + .4 * k) }); } paths.push(pts); const e = pts[5], nl = 5 + Math.floor(rnd() * 3);
    for (let i = 0; i < nl; i++) { const f = i / (nl - 1); items[i % 2].push({ p: [e.x, e.y - .1, e.z], e: [-(.25 - f * .75) - R(0, .15), i * 2.4 + a + R(-.3, .3), R(-.2, .2)], s: k * (h / 3.4) * R(.85, 1.1), c: _col.setScalar(R(.85, 1.1)).clone() }); } }
  mesh(tubes(paths, 9, 1), once('banStem', () => texMat(barkMat('#fff', true).map, { color: '#93a05a', roughness: .7 })), 0, 0, 0, g); items.forEach((l, v) => inst(bananaLeafGeo(v), frondMat(), l, g));
  return done(g, 3.6 * h / 3.4, h, 3.6 * h / 3.4); }

/** Bamboo clump of n culms. */
export function bamboo(o = {}) { const { n = 14, h = 7, r = .55, color = '#7d9a45' } = o, g = root(o), paths = [], leaves = [], tex = sprayTex('bamboo', { type: 'leaf', tones: ['#5d8f38', '#6fa042', '#4f7f30', '#86ab4c'], n: 13, len: 96, wd: 9 });
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, rr = Math.sqrt(rnd()) * r, hh = h * R(.6, 1), ln = R(.04, .2), la = a + R(-.6, .6), pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, off = ln * hh * t * t * t, x = Math.cos(a) * rr + Math.cos(la) * off, z = Math.sin(a) * rr + Math.sin(la) * off, y = hh * t * (1 - ln * t * .4); pts.push({ x, y, z, r: .035 * (1 - .7 * t) + .006 });
      if (t > .35) for (let j = 0; j < 3; j++) leaves.push({ p: [x + R(-.45, .45), y + R(-.3, .3), z + R(-.45, .45)], q: aim(new V3(R(-.6, .6), 1, R(-.6, .6)), rnd() * 6), s: R(.7, 1.15), c: _col.setScalar(R(.82, 1.08)).clone() }); } paths.push(pts); }
  mesh(tubes(paths, 6, .4), barkMat(color, true), 0, 0, 0, g); inst(tuftGeo(), leafMat(tex), leaves, g); return done(g, r * 2 + 2.4, h, r * 2 + 2.4); }

// ---- shrubs, hedges, beds ----
const SHRUBS = { hibiscus: { h: 1.6, w: 1.5, leaf: { tones: ['#3f6f2c', '#4c7f33', '#356026'], n: 13, len: 62, wd: 30 }, size: .5, mass: '#27421c', flower: { color: '#d8232e', centre: '#f6d23a', size: .17, n: 16 } },
  ixora: { h: .85, w: 1.1, leaf: { tones: ['#2f5f28', '#3b6f2e', '#274f20'], n: 15, len: 54, wd: 22 }, size: .34, mass: '#1f3a18', flower: { color: '#ee4a1f', centre: '#ffb23a', size: .15, n: 26, cluster: true } },
  bougainvillea: { h: 1.9, w: 2.3, leaf: { tones: ['#4a7f33', '#5a8f3a', '#3f6f2b'], n: 13, len: 58, wd: 26 }, size: .55, mass: '#2c4a20', wild: .28, flower: { color: '#d81f7a', size: .6, n: 70, bloom: true } },
  croton: { h: 1.15, w: .95, leaf: { tones: ['#d8b02a', '#b8392a', '#3f7a2c', '#e07a22', '#5a8f33', '#8a2a2a'], n: 11, len: 96, wd: 26, vein: 'rgba(250,230,120,.7)' }, size: .62, mass: '#3a4a1e' },
  boxwood: { h: .8, w: .85, leaf: { tones: ['#3d6b2b', '#467a30', '#345f26'], n: 18, len: 46, wd: 20 }, size: .26, mass: '#24401a', dense: 1.7 } };
function flowerTex(key, color, centre, cluster) { return cluster ? sprayTex('fc.' + key + color, { type: 'bloom', tones: [color, shade(color, .08), shade(color, -.08)], n: 26, len: 34, wd: 20 }) : sprayTex('ff.' + key + color, { type: 'flower', tones: [color, shade(color, .06)], centre }); }
/** tufts + flowers over an ellipsoid dome (rx, ry, rz) centred at (0, cy, 0) */
function domeFoliage(g, S, rx, ry, rz, cy, o = {}) { const leaves = [], fl = [], area = 2 * PI * ((rx + rz) / 2) * ry + PI * rx * rz, n = Math.round(area / (S.size * S.size) * 5.5 * (S.dense || 1)), F = S.flower && o.flowers !== false ? S.flower : null, fcol = o.color || (F && F.color);
  const pt = () => { const a = rnd() * TAU, e = Math.asin(R(-.6, 1)), wob = 1 + (S.wild ? R(-S.wild, S.wild) : R(-.05, .05)), d = new V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); return { d, p: [d.x * rx * wob, cy + d.y * ry * wob, d.z * rz * wob] }; };
  for (let i = 0; i < n; i++) { const { d, p } = pt(); d.y += .35; if (F && F.bloom && rnd() < .5 && d.y > .2) { fl.push({ p: [p[0] * 1.03, p[1] + .03, p[2] * 1.03], q: aim(d, rnd() * 6), s: F.size * R(.7, 1.2) }); continue; } leaves.push({ p, q: aim(d, rnd() * 6), s: S.size * R(.8, 1.25), c: _col.setScalar(R(.8, 1.08) * (.66 + .34 * Math.min(1, Math.max(0, (p[1] - cy) / ry * .6 + .55)))).clone() }); }
  if (F && !F.bloom) for (let i = 0; i < Math.round(F.n * (o.flowerDensity ?? 1) * area / 6); i++) { const { d, p } = pt(); if (d.y < 0) continue; fl.push({ p: [p[0] + d.x * S.size * .3, p[1] + d.y * S.size * .3 + .02, p[2] + d.z * S.size * .3], q: aim(d.add(new V3(R(-.3, .3), .3, R(-.3, .3))), rnd() * 6), s: F.size * R(.8, 1.2) }); }
  noShadow(inst(massGeo(), massMat(), [{ p: [0, cy, 0], s: [rx * .8, ry * .8, rz * .8], c: shade(S.mass, .06) }], g)).castShadow = true;
  inst(tuftGeo(), leafMat(sprayTex('shrub.' + S.key, S.leaf)), leaves, g);
  if (fl.length) inst(F.bloom ? tuftGeo() : cardGeo(), leafMat(F.bloom ? sprayTex('bl.' + fcol, { type: 'bloom', tones: [fcol, shade(fcol, .08), shade(fcol, -.07)], n: 70, len: 20, wd: 13 }) : flowerTex(S.key, fcol, F.centre, F.cluster)), fl, g, false); }
Object.keys(SHRUBS).forEach(k => { SHRUBS[k].key = k; });
/** Shrub. kind: 'hibiscus' | 'ixora' | 'bougainvillea' | 'croton' | 'boxwood'. color = flower colour. */
export function shrub(o = {}) { const { kind = 'hibiscus' } = o, S = SHRUBS[kind] || SHRUBS.hibiscus, h = o.h || S.h, w = o.w || S.w * h / S.h, g = root(o), ball = kind === 'boxwood';
  const stems = []; if (!ball) for (let i = 0; i < 4; i++) { const a = i * 1.7; stems.push([{ x: Math.cos(a) * .05, y: 0, z: Math.sin(a) * .05, r: .025 }, { x: Math.cos(a) * w * .2, y: h * .45, z: Math.sin(a) * w * .2, r: .012 }]); }
  if (stems.length) mesh(tubes(stems, 5), barkMat('#6b5a4b'), 0, 0, 0, g);
  domeFoliage(g, h < S.h ? { ...S, size: S.size * Math.max(.55, h / S.h) } : S, w / 2, ball ? h / 2 : h * .52, w / 2, ball ? h / 2 : h * .5, o); return done(g, w, h, w); }

/** Clipped hedge from → to. flowers: false | colour. */
export function hedge(o = {}) { const { h = 1.1, w = .7, flowers = false, kind = 'boxwood' } = o, { g, L } = span(o, 6), S = SHRUBS[kind] || SHRUBS.boxwood, leaves = [], fl = [], sz = S.size * 1.15;
  box(L - .12, h - .1, w - .12, once('hedgeCore', () => mat('#27421c', { roughness: 1 })), 0, (h - .1) / 2, 0, g, .08);
  const n = Math.round((L * w + 2 * L * h + 2 * w * h) / (sz * sz) * 5.5);
  for (let i = 0; i < n; i++) { const f = rnd() * (L * w + 2 * L * h + 2 * w * h); let p, d; if (f < L * w) { p = [R(-L / 2, L / 2), h - .05, R(-w / 2, w / 2)]; d = new V3(0, 1, 0); } else if (f < L * w + 2 * L * h) { const s = rnd() < .5 ? -1 : 1; p = [R(-L / 2, L / 2), R(.08, h - .05), s * (w / 2 - .05)]; d = new V3(0, .35, s); } else { const s = rnd() < .5 ? -1 : 1; p = [s * (L / 2 - .05), R(.08, h - .05), R(-w / 2, w / 2)]; d = new V3(s, .35, 0); }
    d.x += R(-.25, .25); d.z += R(-.25, .25); if (flowers && rnd() < .12) fl.push({ p: [p[0] + d.x * .06, p[1] + d.y * .06, p[2] + d.z * .06], q: aim(d, rnd() * 6), s: .1 * R(.8, 1.3) }); else leaves.push({ p, q: aim(d, rnd() * 6), s: sz * R(.8, 1.2), c: _col.setScalar(R(.8, 1.1)).clone() }); }
  inst(tuftGeo(), leafMat(sprayTex('shrub.' + S.key, S.leaf)), leaves, g); if (fl.length) inst(cardGeo(), leafMat(flowerTex('hedge', flowers === true ? '#d8232e' : flowers, '#f6d23a')), fl, g, false);
  return done(g, L, h, w); }

const brickGeo = () => once('edgeBrick', () => new THREE.BoxGeometry(.2, .12, .09));
/** Flower bed: soil with an edging and many small flowering plants. colors = flower colours. edge: 'brick' | 'stone' | 'none'. */
export function flowerBed(o = {}) { const { w = 3, d = 1.2, colors = ['#e8457a', '#f2c230', '#ffffff', '#e2531f'], edge = 'brick', density = 1, h = .1 } = o, g = root(o);
  const sg = new THREE.BoxGeometry(w, h, d); metricUV(sg, 3); mesh(sg, groundMat('earth', '#6b5a4c'), 0, h / 2, 0, g);
  if (edge !== 'none') { const it = [], stone = edge === 'stone', st = stone ? .26 : .21; for (let x = -w / 2; x <= w / 2 + .01; x += st) for (const s of [-1, 1]) it.push({ p: [x, .06, s * (d / 2 + .045)], e: [0, stone ? rnd() * 3 : 0, 0], s: stone ? [R(.8, 1.2), R(.8, 1.3), R(1.2, 1.8)] : 1, c: stone ? shade('#9a958c', R(-.08, .08)) : shade('#a65a43', R(-.06, .06)) });
    for (let z = -d / 2; z <= d / 2 + .01; z += st) for (const s of [-1, 1]) it.push({ p: [s * (w / 2 + .045), .06, z], e: [0, PI / 2 + (stone ? rnd() * 3 : 0), 0], s: stone ? [R(.8, 1.2), R(.8, 1.3), R(1.2, 1.8)] : 1, c: stone ? shade('#9a958c', R(-.08, .08)) : shade('#a65a43', R(-.06, .06)) });
    inst(brickGeo(), once('edgeMat', () => mat('#ffffff', { roughness: .9 })), it, g); }
  const lv = [], fl = [], n = Math.round(w * d * 26 * density), tex = sprayTex('bedleaf', { tones: ['#4a7f33', '#5a9a3a', '#3f6f2b'], n: 12, len: 70, wd: 20 });
  for (let i = 0; i < n; i++) { const x = R(-w / 2 + .1, w / 2 - .1), z = R(-d / 2 + .1, d / 2 - .1), hh = R(.14, .3), c = colors[Math.floor((x + w / 2) / w * colors.length * .999 + R(-.35, .35) + colors.length) % colors.length];
    lv.push({ p: [x, h + hh * .55, z], q: aim(new V3(R(-.4, .4), 1, R(-.4, .4)), rnd() * 6), s: R(.26, .4), c: _col.setScalar(R(.8, 1.1)).clone() });
    for (let k = 0; k < 2; k++) fl.push({ p: [x + R(-.08, .08), h + hh + R(.02, .08), z + R(-.08, .08)], q: aim(new V3(R(-.5, .5), 1, R(-.5, .5)), rnd() * 6), s: R(.08, .13), c: jitterCol(c, .05) }); }
  inst(tuftGeo(), leafMat(tex), lv, g, false); inst(cardGeo(), leafMat(sprayTex('bedflower', { type: 'flower', tones: ['#ffffff', '#f4f4f4'], centre: '#ffe9a0' })), fl, g, false);
  return done(g, w + .18, h + .35, d + .18); }

const POTS = { terracotta: ['#b5653f', .85], glazed: ['#2f5f6a', .25], concrete: ['#a9a59c', .95], white: ['#ece8e0', .6], black: ['#2a2a2c', .5] };
function potMesh(g, pot, r, h) { const [c, ro] = POTS[pot] || [pot, .7]; mesh(lathe([[r * .62, 0], [r * .7, .02], [r * .98, h * .9], [r * 1.06, h * .92], [r * 1.06, h], [r * .92, h], [r * .9, h * .9]], 22), once('pot.' + pot, () => mat(c, { roughness: ro, side: THREE.DoubleSide })), 0, 0, 0, g);
  noShadow(cyl(r * .9, r * .9, .02, once('soil', () => mat('#3d2e24', { roughness: 1 })), 0, h * .88, 0, g, 18)); }
/** Large outdoor pot with a plant. kind: 'palm' | 'ficus' | 'frangipani' | 'banana' | any shrub kind. pot: 'terracotta' | 'glazed' | 'concrete' | 'white' | 'black' | css colour. */
export function pottedPlant(o = {}) { const { kind = 'palm', pot = 'terracotta', potH = .55, potR = .32, h } = o, g = root(o), y = potH * .86; potMesh(g, pot, potR, potH);
  if (kind === 'palm') palm({ parent: g, kind: 'areca', h: h || 1.9, y, stems: 5, s: 1 }); else if (kind === 'ficus') tree({ parent: g, kind: 'angsana', h: h || 2.2, y }); else if (kind === 'frangipani') tree({ parent: g, kind: 'frangipani', h: h || 2.0, y });
  else if (kind === 'banana') banana({ parent: g, h: h || 2.1, stems: 2, y }); else shrub({ parent: g, kind, h: h || (SHRUBS[kind] ? SHRUBS[kind].h * .7 : .9), y, color: o.color });
  return done(g, potR * 2.1, potH + (h || 1.6), potR * 2.1, { rim: potH }); }

/** Planter box with planting. material: 'timber' | 'concrete' | 'white' | 'dark'. plants: 'boxwood' | 'flowers' | 'grass' | shrub kind. */
export function planterBox(o = {}) { const { w = 1.6, d = .5, h = .6, material = 'timber', plants = 'boxwood', colors } = o, g = root(o);
  const m = material === 'timber' ? M.wood : material === 'concrete' ? M.concrete : material === 'dark' ? M.dark : M.white; const bg = new THREE.BoxGeometry(w, h, d); if (material === 'timber') metricUV(bg, .5); mesh(bg, m, 0, h / 2 + .03, 0, g);
  if (material === 'timber') { for (const y of [.12, h - .06]) box(w + .03, .05, d + .03, M.wood, 0, y, 0, g, .01); } for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(.06, .03, .06, M.dark, sx * (w / 2 - .08), .015, sz * (d / 2 - .08), g);
  noShadow(box(w - .06, .02, d - .06, once('soil', () => mat('#3d2e24', { roughness: 1 })), 0, h + .03, 0, g));
  if (plants === 'flowers') flowerBed({ parent: g, w: w - .1, d: d - .1, y: h - .06, edge: 'none', colors, density: 1.6 }); else if (plants === 'grass') grassTufts({ parent: g, w: w - .1, d: d - .1, y: h + .03, n: Math.round(w * d * 260), h: .5 });
  else if (plants === 'boxwood') hedge({ parent: g, from: [-w / 2 + .04, 0], to: [w / 2 - .04, 0], y: h, h: .45, w: d - .04 }); else { const n = Math.max(1, Math.round(w / .7)); for (let i = 0; i < n; i++) shrub({ parent: g, kind: plants, x: -w / 2 + (i + .5) * w / n, y: h, h: .6, w: Math.min(.75, w / n * 1.1) }); }
  return done(g, w, h + .5, d, { top: h + .03 }); }

/** Creeper / vine sheet. Vertical (default): w × h sheet at z = 0 facing +z, origin bottom centre (put it 3 cm in front of a fence or wall). flat: true → horizontal w × h(depth) at y = 0 with hanging strands (pergola top; set y). flowers: false | colour. */
export function vine(o = {}) { const { w = 3, h = 2.2, flat = false, flowers = false, density = 1 } = o, g = root(o), lv = [], fl = [], st = [], n = Math.round(w * h * 42 * density), tex = sprayTex('vine', { tones: ['#3f7a2c', '#4f8a34', '#356a26', '#64a040'], n: 12, len: 66, wd: 30 });
  for (let i = 0; i < n; i++) { const u = R(-w / 2, w / 2), v = flat ? R(-h / 2, h / 2) : h * (1 - Math.pow(rnd(), 1.5) * (rnd() < .8 ? 1 : .3)), hang = flat && rnd() < .22 ? -R(.1, .7) : 0;
    const p = flat ? [u, hang + R(0, .06), v] : [u, v, R(0, .07)], d = flat ? new V3(R(-.5, .5), 1, R(-.5, .5)) : new V3(R(-.5, .5), R(-.1, .6), 1);
    if (flowers && rnd() < .14) fl.push({ p: [p[0], p[1] + (flat ? .05 : 0), p[2] + (flat ? 0 : .05)], q: aim(d, rnd() * 6), s: R(.28, .45) }); else lv.push({ p, q: aim(d, rnd() * 6), s: R(.3, .5), c: _col.setScalar(R(.78, 1.1)).clone() }); }
  if (!flat) for (let i = 0; i < Math.max(2, Math.round(w / .9)); i++) { let x = -w / 2 + (i + .5) * w / Math.max(2, Math.round(w / .9)); const pts = []; for (let k = 0; k <= 6; k++) { pts.push({ x, y: h * k / 6 * .95, z: .015, r: .014 - k * .0015 }); x += R(-.18, .18); } st.push(pts); }
  if (st.length) noShadow(mesh(tubes(st, 4), barkMat('#6b5a4b'), 0, 0, 0, g)); inst(tuftGeo(), leafMat(tex), lv, g);
  if (fl.length) { const c = flowers === true ? '#d81f7a' : flowers; inst(tuftGeo(), leafMat(sprayTex('bl.' + c, { type: 'bloom', tones: [c, shade(c, .08), shade(c, -.07)], n: 70, len: 20, wd: 13 })), fl, g, false); }
  return done(g, w, flat ? .7 : h, flat ? h : .2); }

// ---- backdrops ----
/** Ring / arc of distant trees to close the horizon (2–4 draw calls). arc = [startAngle, endAngle] in radians (0 = +x, PI/2 = +z). */
export function treeLine(o = {}) { const { radius = 90, arc = [0, TAU], n = 70, h = [9, 17], depth = 14, palms = .15, color = '#47733a' } = o, g = root(o), blobsI = [], trunks = [], fr = [[], [], []];
  const cards = [], tones = [color, color, '#5d7a3a', '#3f6a38', '#4d7a34'], under = o.under !== false, tv = (c, lo, hi) => new THREE.Color(c).multiplyScalar(R(lo, hi));
  const blob = (p, sc, c, nc = 8) => { blobsI.push({ p, s: sc, e: [0, rnd() * 6, 0], c: c.clone().multiplyScalar(1.3) }); const cc = c.clone().multiplyScalar(1.22);
    for (let j = 0; j < nc; j++) { const az = rnd() * TAU, el = Math.asin(R(-.15, 1)), d = new V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      cards.push({ p: [p[0] + d.x * sc[0] * .98, p[1] + d.y * sc[1] * .98, p[2] + d.z * sc[2] * .98], q: aim(d.add(new V3(0, .4, 0)), rnd() * 6), s: Math.min(3.4, Math.max(sc[0], sc[1]) * R(.4, .6)), c: cc.clone().multiplyScalar(R(.8, 1.05) * (.72 + .28 * Math.max(0, d.y))) }); } };
  for (let i = 0; i < n; i++) { const a = arc[0] + (arc[1] - arc[0]) * (i + R(-.45, .45)) / Math.max(1, n - 1), r = radius + R(-.5, .5) * depth, x = Math.cos(a) * r, z = Math.sin(a) * r, hh = R(h[0], h[1]) * (rnd() < .14 ? 1.3 : 1);
    if (rnd() < palms) { trunks.push({ p: [x, hh * .5, z], s: [.2, hh, .2], c: '#8a7a68' }); crownItems(new V3(x, hh, z), 12, 'coconut', null, { p0: 1.1, p1: -.4, s: 1.15 }, fr); continue; }
    const cw = hh * R(.4, .62); trunks.push({ p: [x, hh * .2, z], s: [.35, hh * .4, .35], c: '#4a3f35' }); const base = tv(pick(tones), .82, 1.14);
    blob([x, hh * .62, z], [cw, hh * .38, cw], base, 18); for (let k = 0; k < 4; k++) { const b = k * 1.6 + rnd(); blob([x + Math.cos(b) * cw * .62, hh * R(.42, .7), z + Math.sin(b) * cw * .62], [cw * R(.5, .7), hh * R(.2, .28), cw * R(.5, .7)], tv(base, .86, 1.1), 11); }
    if (under) for (let k = 0; k < 2; k++) { const br = R(2.2, 4.6); blob([x + R(-.7, .7) * cw * 1.5, br * .35, z + R(-.7, .7) * cw * 1.5], [br, br * R(.55, .8), br], tv(color, .62, .84), 7); } }
  inst(once('tlGeo', () => { const gg = massGeo().clone(), p = gg.attributes.position, cl = []; for (let i = 0; i < p.count; i++) { const k = .66 + .42 * Math.min(1, Math.max(0, p.getY(i) * .5 + .5)); cl.push(k, k, k); } gg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); return gg; }),
    once('tlMat', () => texMat(mottleTex(9, 6), { roughness: 1, vertexColors: true })), blobsI, g);
  if (cards.length) inst(tuftGeo(), leafMat(sprayTex('tl', { tones: ['#f4f6e6', '#dfe4cc', '#c9d0b4', '#eef0d8'], n: 13, len: 78, wd: 30, vein: 'rgba(255,255,255,0)' })), cards, g, false);
  inst(once('tlTrunk', () => new THREE.CylinderGeometry(.5, .6, 1, 6)), once('tlTrunkMat', () => mat('#ffffff', { roughness: 1 })), trunks, g, false);
  fr.forEach((l, v) => { if (l && l.length) inst(frondGeo('tl' + v, { L: 4.6, droop: [.22, .5, .9][v], n: 18, tone: '#3a6f2c', ll: .95 }), frondMat(), l, g, false); });
  return done(g, radius * 2, h[1], radius * 2); }

/** Hazy layered hill silhouettes far away (unlit, ignore fog). arc as in treeLine. */
export function hills(o = {}) { const { radius = 260, arc = [0, TAU], height = 38, layers = 3, color = '#55786a', haze = '#b7ccd6' } = o, g = root(o), N = 120;
  for (let k = 0; k < layers; k++) { const r = radius * (1 + .1 * k), ph = [rnd() * 9, rnd() * 9, rnd() * 9], pos = [], col = [], idx = [], c0 = new THREE.Color(color).lerp(new THREE.Color(haze), .3 + .25 * k), c1 = c0.clone().lerp(new THREE.Color(haze), .55);
    for (let i = 0; i <= N; i++) { const f = i / N, a = arc[0] + (arc[1] - arc[0]) * f, env = (arc[1] - arc[0]) > TAU - .01 ? 1 : Math.min(1, Math.sin(f * PI) * 3);
      const y = height * (1 + .45 * k) * env * (.32 + .34 * (Math.sin(a * 3.1 + ph[0]) * .5 + .5) + .22 * (Math.sin(a * 7.3 + ph[1]) * .5 + .5) + .12 * (Math.sin(a * 17 + ph[2]) * .5 + .5));
      pos.push(Math.cos(a) * r, -3, Math.sin(a) * r, Math.cos(a) * r, y, Math.sin(a) * r); col.push(c1.r, c1.g, c1.b, c0.r, c0.g, c0.b); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, once('hillMat', () => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }))); m.renderOrder = -5 + (layers - k) * .1; g.add(m); }
  return done(g, radius * 2, height, radius * 2); }

// =====================================================================================================
// 3. street and garden furniture
// =====================================================================================================
const tp = (x, y, z, r) => ({ x, y, z, r });
const colM = (c, o = {}) => once('col.' + c + JSON.stringify(o), () => mat(c, o));
const paintM = (c, o = {}) => once('pt.' + c + JSON.stringify(o), () => mat(c, { roughness: .5, metalness: .35, ...o }));
const woodM = (c) => c ? once('wood.' + c, () => texMat(woodTex(), { color: c, roughness: .8 })) : M.wood;
const unitSphere = () => once('sph16', () => new THREE.SphereGeometry(1, 16, 12));
/** ellipsoid */
function ell(rx, ry, rz, m, x, y, z, parent, rot) { const s = mesh(unitSphere(), m, x, y, z, parent); s.scale.set(rx, ry, rz); if (rot) s.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0); return s; }
/** cylinder from a to b (radius r at a, r2 at b) */
function rod(a, b, r, m, parent, seg = 8, r2 = r) { const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), c = cyl(r2, r, L, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, parent, seg); c.quaternion.setFromUnitVectors(UP, d.normalize()); return c; }
const tube1 = (pts, m, parent, sides = 8) => mesh(tubes([pts.map(p => tp(p[0], p[1], p[2], p[3]))], sides, 1, true), m, 0, 0, 0, parent);
const stoneGeo = () => once('stoneGeo', () => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .2 * Math.sin(x * 4 + y * 2.3) * Math.cos(z * 3 + x) + .1 * Math.sin(y * 7 + z * 5); p.setXYZ(i, x * k, Math.max(-.55, y * k), z * k); } g.computeVertexNormals(); return g; });
const stoneMat = () => once('stoneMat', () => mat('#ffffff', { roughness: .95, flatShading: true }));
function addLight(g, o, lamp, spot, defI) { const L = spot ? new THREE.SpotLight(o.lightColor || '#ffdcae', o.intensity ?? defI, 30, 1.15, .7, 2) : new THREE.PointLight(o.lightColor || '#ffd9a8', o.intensity ?? defI, 16, 2);
  L.position.set(lamp[0], lamp[1] - .1, lamp[2]); L.castShadow = false; g.add(L); if (spot) { L.target.position.set(lamp[0], 0, lamp[2]); g.add(L.target); } g.userData.light = L; }

/** Lamp post. style: 'street' (9 m galvanised column, arm toward +z) | 'park' (4 m post-top lantern) | 'heritage' (3.6 m cast-iron lantern). on = emissive, light: true = also one real light (no shadows). */
export function lampPost(o = {}) { const { style = 'street', on = false, light = false, color, dynamic = false } = o, g = root(o), lit = on || light;
  const glass = dynamic ? new THREE.MeshStandardMaterial({ color: '#e9ecee', roughness: .18, metalness: .1, emissive: '#ffd996', emissiveIntensity: lit ? 3.2 : 0 }) : (lit ? M.glassLit : M.glassOff);
  let h, lamp, wd = .5;
  if (style === 'park') { h = o.h || 4; const m = paintM(color || '#2b2f31');
    mesh(tubes([[tp(0, 0, 0, .1), tp(0, .3, 0, .09), tp(0, .36, 0, .055), tp(0, h - .42, 0, .045), tp(0, h - .38, 0, .07)]], 12), m, 0, 0, 0, g);
    cyl(.19, .08, .1, m, 0, h - .34, 0, g, 16); noShadow(cyl(.24, .18, .26, glass, 0, h - .16, 0, g, 16)); mesh(lathe([[0, -.02], [.31, -.02], [.3, 0], [.1, .1], [0, .12]], 20), m, 0, h - .01, 0, g); sph(.03, m, 0, h + .12, 0, g, 8);
    lamp = [0, h - .16, 0]; wd = .62;
  } else if (style === 'heritage') { h = o.h || 3.6; const m = paintM(color || '#1f2a26'), mf = paintM(color || '#1f2a26', { flatShading: true });
    mesh(lathe([[0, 0], [.17, 0], [.17, .06], [.13, .1], [.12, .5], [.14, .54], [.09, .6], [.075, .9], [.09, .93], [.06, .97], [.045, h - .75], [.07, h - .72], [.04, h - .68], [.035, h - .42], [0, h - .42]], 14), m, 0, 0, 0, g);
    rod([-.28, h - .8, 0], [.28, h - .8, 0], .012, m, g, 6); cyl(.13, .05, .06, mf, 0, h - .4, 0, g, 4).rotation.y = PI / 4;
    noShadow(cyl(.19, .12, .36, glass, 0, h - .19, 0, g, 4)).rotation.y = PI / 4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod([sx * .086, h - .37, sz * .086], [sx * .136, h - .01, sz * .136], .009, m, g, 5);
    cyl(0, .25, .14, mf, 0, h + .06, 0, g, 4).rotation.y = PI / 4; sph(.03, m, 0, h + .15, 0, g, 8); lamp = [0, h - .19, 0];
  } else { h = o.h || 9; const arm = o.arm ?? 1.8, m = color ? paintM(color) : M.galv;
    box(.5, .1, .5, M.concrete, 0, .05, 0, g); box(.3, .025, .3, m, 0, .112, 0, g);
    mesh(tubes([[tp(0, .1, 0, .105), tp(0, 1.3, 0, .1), tp(0, 1.36, 0, .08), tp(0, h - .9, 0, .055), tp(0, h - .35, .06, .05), tp(0, h - .05, .35, .045), tp(0, h + .05, arm * .6, .042), tp(0, h + .06, arm, .04)]], 10), m, 0, 0, 0, g);
    box(.09, .3, .012, M.dark, 0, .75, .1, g); box(.3, .1, .75, m, 0, h + .05, arm + .3, g, .04); noShadow(box(.22, .02, .5, glass, 0, h - .005, arm + .34, g)); lamp = [0, h - .02, arm + .34]; wd = .5; }
  if (light) addLight(g, o, lamp, style === 'street', style === 'street' ? 320 : 45);
  if (dynamic) {
    const poolTex = once('lampPoolTex', () => canvasTex(128, 128, (c, w, hh) => {
      c.clearRect(0, 0, w, hh);
      const gr = c.createRadialGradient(w / 2, hh / 2, 2, w / 2, hh / 2, w / 2);
      gr.addColorStop(0, 'rgba(255, 218, 150, 0.36)');
      gr.addColorStop(0.5, 'rgba(255, 198, 120, 0.14)');
      gr.addColorStop(1, 'rgba(255, 190, 110, 0)');
      c.fillStyle = gr; c.fillRect(0, 0, w, hh);
    }));
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    pool.rotation.x = -PI / 2; pool.position.set(lamp[0], 0.06, lamp[2]); pool.renderOrder = 2; pool.visible = lit; g.add(pool);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffdf9e', transparent: true, opacity: .38, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(lamp[0], lamp[1] - .06, lamp[2]); halo.visible = lit; g.add(halo);
    g.userData.lamp = {
      setNight(isNight) {
        glass.emissiveIntensity = isNight ? 3.8 : 0;
        pool.visible = isNight;
        halo.visible = isNight;
        if (g.userData.light) g.userData.light.intensity = isNight ? (style === 'street' ? 240 : 38) : 0;
      },
    };
  }
  return done(g, wd, h + .15, style === 'street' ? (o.arm ?? 1.8) + .9 : wd, { lamp }); }

const wireSlots = (h, arms) => { const s = [[0, h - .13, -.75], [0, h - .13, -.28], [0, h - .13, .28], [0, h - .13, .75]]; if (arms > 1) s.push([0, h - 1.23, -.5], [0, h - 1.23, .5]); return s; };
/** Utility pole. Cables run along local x; cross-arms lie along z; optional street lamp arm reaches toward +z. material: 'concrete' | 'timber'. */
export function powerPole(o = {}) { const { h = 9.5, material = 'concrete', arms = 2, transformer = false, lamp = false, on = false, light = false } = o, g = root(o), timber = material === 'timber';
  const pm = timber ? once('poleWood', () => texMat(woodTex(), { color: '#6e5a4a', roughness: .95 })) : M.concrete, r0 = timber ? .15 : .17, r1 = timber ? .1 : .11, am = timber ? pm : M.galv, ins = once('insul', () => mat('#6e3f30', { roughness: .3 }));
  mesh(tubes([[tp(0, 0, 0, r0), tp(0, h * .5, 0, (r0 + r1) / 2), tp(0, h, 0, r1)]], timber ? 12 : 8, 1.5, true), pm, 0, 0, 0, g);
  const armAt = (y, len) => { box(.09, .1, len, am, r1 + .03, y, 0, g); for (const s of [-1, 1]) rod([r1 + .03, y - .5, 0], [r1 + .03, y - .04, s * len * .3], .012, M.galv, g, 5); };
  armAt(h - .3, 1.8); if (arms > 1) armAt(h - 1.4, 1.25); const slots = wireSlots(h, arms).map(([x, y, z]) => [r1 + .03, y, z]);
  slots.forEach(([x, y, z]) => cyl(.03, .045, .12, ins, x, y - .06, z, g, 8));
  box(.13, .17, .012, colM('#e2b21e', { roughness: .6 }), 0, 1.7, r0 * .95, g);
  if (transformer) { const tm = paintM('#8d9498'); cyl(.3, .3, .85, tm, 0, h - 3, -(r0 + .3), g, 16); cyl(.31, .31, .04, tm, 0, h - 2.56, -(r0 + .3), g, 16); box(.12, .1, .3, M.galv, 0, h - 3, -r0 - .02, g); for (const s of [-1, 1]) cyl(.025, .04, .16, ins, s * .12, h - 2.48, -(r0 + .3), g, 8); }
  let lp = null; if (lamp) { const y = h - 2.4; tube1([[0, y, r1, .028], [0, y + .25, .7, .026], [0, y + .32, 1.4, .024]], M.galv, g, 8); box(.24, .09, .6, M.galv, 0, y + .31, 1.62, g, .035); noShadow(box(.17, .02, .4, on || light ? M.glassLit : M.glassOff, 0, y + .26, 1.64, g)); lp = [0, y + .25, 1.64]; if (light) addLight(g, o, lp, true, 220); }
  return done(g, .5, h, 1.8, { wires: slots, lamp: lp }); }

/** Row of utility poles joined by sagging cables. points = [[x, z], …] pole positions (local). poles: false → cables only. lamps: true → every pole carries a street lamp (toward the right-hand side of the run). */
export function powerLines(o = {}) { const { points = [[-30, 0], [0, 0], [30, 0]], h = 9.5, poles = true, sag = .9, arms = 2, lamps = false, on = false, side = 1 } = o, g = root(o), paths = [], at = [], list = [];
  points.forEach((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + (side < 0 ? PI : 0), c = Math.cos(ry), s = Math.sin(ry);
    if (poles) list.push(powerPole({ parent: g, x: p[0], z: p[1], ry, h, arms, material: o.material, lamp: lamps, on, transformer: o.transformer === i }));
    const sl = wireSlots(h, arms).map(([x, y, z]) => [p[0] + (x + .14) * c + z * s, y, p[1] - (x + .14) * s + z * c]); at.push(side < 0 ? [sl[3], sl[2], sl[1], sl[0], sl[5], sl[4]].filter(Boolean) : sl); });
  const perches = [];
  for (let i = 0; i < at.length - 1; i++) at[i].forEach((A, w) => { const B = at[i + 1][w], pts = [], sg = sag * (w > 3 ? 1.3 : 1) * R(.9, 1.1); if (w === 0) perches.push({ x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2 - sg + .014, z: (A[2] + B[2]) / 2, ry: Math.atan2(-(B[2] - A[2]), B[0] - A[0]) }); for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(tp(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sg * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, .014)); } paths.push(pts); });
  if (paths.length) noShadow(mesh(tubes(paths, 4), M.black, 0, 0, 0, g)); g.userData.poles = list; return done(g, 0, h, 0, { poles: points.map(p => [p[0], 0, p[1]]), perches }); }

function signFaceTex(kind, text) { return once('rsf.' + kind + '|' + (text || ''), () => canvasTex(256, 256, (c) => { c.clearRect(0, 0, 256, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
  const poly = (n, r, rot, fill) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; c[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } c.closePath(); c.fillStyle = fill; c.fill(); };
  const circ = (r, fill) => { c.beginPath(); c.arc(128, 128, r, 0, TAU); c.fillStyle = fill; c.fill(); }, txt = (t, size, fill, y = 132) => { c.fillStyle = fill; c.font = `700 ${size}px ${FONT_SANS}`; c.fillText(t, 128, y, 200); };
  const rr = (fill) => { c.beginPath(); c.roundRect(4, 4, 248, 248, 26); c.fillStyle = '#f6f4ee'; c.fill(); c.beginPath(); c.roundRect(12, 12, 232, 232, 20); c.fillStyle = fill; c.fill(); };
  const RED = '#c22a24', WH = '#f6f4ee', BK = '#1c1c1e', BL = '#1f5fa8';
  if (kind === 'stop') { poly(8, 127, PI / 8, WH); poly(8, 117, PI / 8, RED); txt(text || 'BERHENTI', 42, WH); }
  else if (kind === 'speed') { circ(127, RED); circ(99, WH); txt(text || '30', 112, BK, 137); }
  else if (kind === 'noentry') { circ(127, WH); circ(119, RED); c.fillStyle = WH; c.fillRect(46, 106, 164, 44); }
  else if (kind === 'noparking') { circ(127, RED); circ(101, WH); txt('P', 130, BK, 137); c.strokeStyle = RED; c.lineWidth = 22; c.beginPath(); c.moveTo(58, 58); c.lineTo(198, 198); c.stroke(); }
  else if (kind === 'warning') { poly(4, 127, 0, BK); poly(4, 116, 0, '#f0bf1c'); txt(text || '!', text && text.length > 1 ? 40 : 124, BK, 136); }
  else if (kind === 'giveway') { poly(3, 127, PI / 2, RED); poly(3, 84, PI / 2, WH); }
  else if (kind === 'pedestrian') { rr(BL); c.beginPath(); c.moveTo(128, 34); c.lineTo(226, 214); c.lineTo(30, 214); c.closePath(); c.fillStyle = WH; c.fill(); c.fillStyle = BK; c.beginPath(); c.arc(128, 96, 13, 0, TAU); c.fill();
    c.strokeStyle = BK; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(128, 116); c.lineTo(126, 158); c.lineTo(106, 198); c.moveTo(126, 158); c.lineTo(150, 198); c.moveTo(104, 144); c.lineTo(128, 124); c.lineTo(152, 146); c.stroke(); }
  else if (kind === 'oneway') { rr(BL); c.fillStyle = WH; c.beginPath(); c.moveTo(40, 108); c.lineTo(150, 108); c.lineTo(150, 72); c.lineTo(220, 128); c.lineTo(150, 184); c.lineTo(150, 148); c.lineTo(40, 148); c.closePath(); c.fill(); }
  else if (kind === 'text') { rr('#f6f4ee'); c.strokeStyle = BK; c.lineWidth = 6; c.beginPath(); c.roundRect(18, 18, 220, 220, 14); c.stroke(); const ls = String(text || 'PICKUP|ZONE').split('|'); ls.forEach((l, i) => txt(l, i ? 42 : 50, BK, 130 + (i - (ls.length - 1) / 2) * 60)); }
  else { rr(BL); txt('P', 190, WH, 140); } })); }
function signBackTex(kind, text) { const f = signFaceTex(kind, text); return once('rsb.' + f.uuid, () => canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.drawImage(f.image, 0, 0, 128, 128); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#9a9fa2'; c.fillRect(0, 0, 128, 128); c.globalCompositeOperation = 'source-over'; })); }
const unitPlane = () => once('unitPlane', () => new THREE.PlaneGeometry(1, 1));
/** Generic road sign on a pole. kind: 'parking' | 'stop' (BERHENTI) | 'speed' | 'noentry' | 'noparking' | 'warning' | 'giveway' | 'pedestrian' | 'oneway' | 'text' (text: 'LINE 1|LINE 2'). Faces +z. */
export function roadSign(o = {}) { const { kind = 'parking', text, h = 2.1, size = .6 } = o, g = root(o), ft = signFaceTex(kind, text), bt = signBackTex(kind, text);
  cyl(.03, .03, h + size * .9, M.galv, 0, (h + size * .9) / 2, 0, g, 10); cyl(.07, .08, .03, M.concrete, 0, .015, 0, g, 10);
  const f = mesh(unitPlane(), once('rsm.' + ft.uuid, () => texMat(ft, { alphaTest: .5, roughness: .5 })), 0, h + size / 2, .036, g), b = mesh(unitPlane(), once('rsm.' + bt.uuid, () => texMat(bt, { alphaTest: .5, roughness: .5, metalness: .5 })), 0, h + size / 2, .033, g);
  f.scale.set(size, size, 1); b.scale.set(size, size, 1); b.rotation.y = PI; return done(g, size, h + size, .08, { sign: [0, h + size / 2, .04] }); }

/** Street-name blade on a pole (two-sided). text: Malay street name. */
export function streetSign(o = {}) { const { text = 'JALAN BUNGA RAYA 2', sub = null, color = '#1f6b46', h = 2.5, w = 1.05 } = o, g = root(o);
  cyl(.035, .035, h + .32, M.galv, 0, (h + .32) / 2, 0, g, 10); sph(.045, M.galv, 0, h + .32, 0, g, 8); cyl(.07, .08, .03, M.concrete, 0, .015, 0, g, 10);
  const m = once('ssm.' + text + sub + color, () => texMat(textTex(sub ? [text, { t: sub, size: .5, weight: 500 }] : text, { w: 1024, h: 256, bg: color, color: '#ffffff', weight: 700, border: '#ffffff', borderW: 10, radius: 26, pad: .2 }), { roughness: .5 })), e = M.galv;
  mesh(new THREE.BoxGeometry(w, w / 4, .02), [e, e, e, e, m, m], w / 2 + .05, h + .14, 0, g); return done(g, w + .1, h + .35, .08); }

/** Bollard. style: 'steel' | 'concrete' | 'striped' | 'heritage'. */
export function bollard(o = {}) { const { style = 'steel' } = o, g = root(o); let h = o.h || .9, r = .06;
  if (style === 'concrete') { h = o.h || .7; r = .15; mesh(lathe([[0, 0], [r, 0], [r * .92, h - .08], [r * .8, h - .02], [0, h]], 16), M.concrete, 0, 0, 0, g); }
  else if (style === 'striped') { h = o.h || 1; r = .07; const t = once('bolTex', () => canvasTex(8, 64, (c) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#1d1d1f' : '#e8b923'; c.fillRect(0, i * 64 / 6, 8, 64 / 6 + 1); } }));
    cyl(r, r, h, once('bolMat', () => texMat(t, { roughness: .55 })), 0, h / 2, 0, g, 14); sph(r, colM('#e8b923', { roughness: .55 }), 0, h, 0, g, 12).scale.y = .5; }
  else if (style === 'heritage') { h = o.h || .95; r = .09; mesh(lathe([[0, 0], [.11, 0], [.11, .06], [.085, .1], [.07, h - .22], [.09, h - .2], [.09, h - .16], [.06, h - .14], [.075, h - .06], [.04, h], [0, h]], 14), paintM(o.color || '#1f2a26'), 0, 0, 0, g); }
  else { const m = once('ss', () => mat('#c9ccce', { roughness: .28, metalness: .9 })); cyl(r, r, h - .02, m, 0, (h - .02) / 2, 0, g, 16); sph(r, m, 0, h - .02, 0, g, 12).scale.y = .35; cyl(r + .002, r + .002, .06, colM('#d8d23a', { roughness: .4 }), 0, h - .15, 0, g, 16); cyl(r + .03, r + .03, .012, m, 0, .006, 0, g, 16); }
  return done(g, r * 2, h, r * 2); }

/** Bench. style: 'park' (cast-iron ends, timber slats, backrest) | 'modern' (steel frame, slats, no back) | 'concrete'. anchors.seats = [[x, .45, z], …], sitters face +z. */
export function bench(o = {}) { const { style = 'park', w = 1.6, wood, color } = o, g = root(o), wm = woodM(wood), ns = Math.max(1, Math.round(w / .55)); let hh = .45, dd = .45;
  if (style === 'concrete') { box(w, .09, .42, M.concrete, 0, .405, 0, g, .02); for (const s of [-1, 1]) box(.12, .36, .36, M.concrete, s * (w / 2 - .22), .18, 0, g, .012); }
  else if (style === 'modern') { const m = paintM(color || '#2c2f31'); for (let i = 0; i < 5; i++) box(w, .035, .075, wm, 0, .432, -.17 + i * .085, g, .008);
    for (const s of [-1, 1]) { const x = s * (w / 2 - .14); tube1([[x, 0, -.18, .016], [x, .4, -.18, .016], [x, .4, .18, .016], [x, 0, .18, .016]], m, g, 6); } box(w - .3, .03, .04, m, 0, .4, 0, g); }
  else { const m = paintM(color || '#22302a'); hh = .87; dd = .62;
    for (let i = 0; i < 5; i++) box(w, .03, .075, wm, 0, .44, -.15 + i * .088, g, .008);
    for (let i = 0; i < 3; i++) { const y = .58 + i * .11, b = box(w, .085, .028, wm, 0, y, -.225 - (y - .44) * .26, g, .008); b.rotation.x = -.25; }
    for (const s of [-1, 1]) { const x = s * (w / 2 - .07);
      tube1([[x, 0, .27, .02], [x, .2, .245, .018], [x, .415, .23, .018], [x, .42, -.17, .018], [x, .62, -.25, .016], [x, .86, -.32, .014]], m, g, 6);
      tube1([[x, .42, -.17, .018], [x, .2, -.24, .018], [x, 0, -.3, .02]], m, g, 6); tube1([[x, .5, -.215, .014], [x, .66, -.2, .014], [x, .665, .2, .014], [x, .6, .245, .013], [x, .42, .23, .014]], m, g, 6); }
    box(w - .2, .025, .03, m, 0, .41, .0, g); }
  const seats = Array.from({ length: ns }, (_, i) => [(i - (ns - 1) / 2) * (w / ns), .455, .03]);
  return done(g, w, hh, dd, { seats, seat: seats[Math.floor(ns / 2)] }); }

/** Timber picnic table with two fixed benches (A-frame). anchors.seats (4) with anchors.seatRy; top y in anchors.top. */
export function picnicTable(o = {}) { const { w = 1.8, wood } = o, g = root(o), wm = woodM(wood);
  for (let i = 0; i < 5; i++) box(w, .04, .14, wm, 0, .74, -.3 + i * .15, g, .008);
  for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) box(w, .04, .13, wm, 0, .44, s * (.62 + i * .14), g, .008);
    const x = s * (w / 2 - .3); for (const t of [-1, 1]) { const leg = box(.045, .9, .1, wm, x, .365, t * .46, g); leg.rotation.x = -t * .626; }
    box(.045, .09, 1.6, wm, x + s * .045, .375, 0, g); box(.045, .08, .72, wm, x + s * .045, .68, 0, g); }
  rod([0, .7, 0], [w / 2 - .3, .4, 0], .02, wm, g, 6); rod([0, .7, 0], [-(w / 2 - .3), .4, 0], .02, wm, g, 6);
  const seats = [], seatRy = []; for (const s of [-1, 1]) for (const x of [-.42, .42]) { seats.push([x, .465, s * .69]); seatRy.push(s > 0 ? PI : 0); }
  return done(g, w, .76, 1.66, { seats, seatRy, top: .76 }); }

/** Garden / cafe parasol. color = canopy, stripe = second colour (alternating panels) or null. open: false = furled. */
export function parasol(o = {}) { const { color = '#f3ead8', stripe = null, r = 1.5, h = 2.5, open = true, base = true, sides = 8, tilt = 0 } = o, g = root(o), pm = o.pole === 'steel' ? M.galv : woodM('#d8b48a');
  if (base) { cyl(.26, .28, .07, M.concrete, 0, .035, 0, g, 20); cyl(.036, .036, .3, M.dark, 0, .2, 0, g, 10); }
  cyl(.022, .022, h, pm, 0, h / 2, 0, g, 10); const top = new THREE.Group(); top.position.y = h - .06; top.rotation.x = tilt; g.add(top);
  const cm = once('canopyMat', () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, roughness: .92 }));
  if (open) { const rise = r * .3, pos = [], col = [], ca = new THREE.Color(color), cb = new THREE.Color(stripe || color), ribs = [];
    for (let i = 0; i < sides; i++) { const a0 = i / sides * TAU, a1 = (i + 1) / sides * TAU, A = [Math.cos(a0) * r, -rise, Math.sin(a0) * r], B = [Math.cos(a1) * r, -rise, Math.sin(a1) * r], c = i % 2 ? cb : ca, am = (a0 + a1) / 2, Mid = [Math.cos(am) * r * .97, -rise - .03, Math.sin(am) * r * .97];
      pos.push(0, 0, 0, ...B, ...A, ...A, ...B, B[0], B[1] - .1, B[2], ...A, B[0], B[1] - .1, B[2], A[0], A[1] - .1, A[2]); for (let k = 0; k < 9; k++) col.push(c.r * (k > 2 ? .93 : 1), c.g * (k > 2 ? .93 : 1), c.b * (k > 2 ? .93 : 1));
      ribs.push([tp(0, -.02, 0, .008), tp(A[0], A[1] - .01, A[2], .006)], [tp(0, -rise - .28, 0, .007), tp(A[0] * .5, -rise * .5 - .02, A[2] * .5, .006)]); }
    mesh(soup(pos, col), cm, 0, 0, 0, top); noShadow(mesh(tubes(ribs, 4), pm, 0, 0, 0, top)); cyl(.04, .04, .06, pm, 0, -rise - .28, 0, top, 8);
  } else { const c = new THREE.Color(color), geo = new THREE.CylinderGeometry(.05, .13, 1.2, 8), n = geo.attributes.position.count, col = []; for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mesh(geo, cm, 0, -.62, 0, top); }
  sph(.03, pm, 0, .05, 0, top, 8); return done(g, open ? 2 * r : .5, h + .08, open ? 2 * r : .5, { shade: [0, 0, 0], top: h }); }

/** Bistro set: round table + 2–4 chairs (+ parasol). anchors.seats = [[x, .46, z]…] with anchors.seatRy, anchors.top (table surface y). */
export function cafeSet(o = {}) { const { chairs = 2, parasol: par = false, color = '#2f4a3c', top = 'wood', r = .35, wood } = o, g = root(o), m = paintM(color), seats = [], seatRy = [];
  cyl(r, r, .03, top === 'wood' ? woodM(wood) : top === 'marble' ? colM('#e8e4dc', { roughness: .25 }) : m, 0, .735, 0, g, 28); cyl(.025, .025, .7, m, 0, .37, 0, g, 10); cyl(.2, .22, .025, m, 0, .0125, 0, g, 20);
  for (let i = 0; i < chairs; i++) { const a = i / chairs * TAU, cx = Math.cos(a) * (r + .34), cz = Math.sin(a) * (r + .34), ry = Math.atan2(-Math.cos(a), -Math.sin(a)), ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = ry; g.add(ch);
    cyl(.19, .19, .025, top === 'wood' ? woodM(wood) : m, 0, .45, 0, ch, 20); const legs = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push([tp(sx * .14, .44, sz * .14, .011), tp(sx * .18, 0, sz * .18, .011)]);
    const hoop = [tp(-.15, .44, -.15, .011), tp(-.155, .7, -.2, .011)]; for (let k = 1; k < 8; k++) { const t = k / 8 * PI; hoop.push(tp(-Math.cos(t) * .155, .7 + Math.sin(t) * .14, -.2 - Math.sin(t) * .02, .011)); } hoop.push(tp(.155, .7, -.2, .011), tp(.15, .44, -.15, .011));
    legs.push(hoop, [tp(-.05, .45, -.17, .008), tp(-.055, .82, -.215, .008)], [tp(.05, .45, -.17, .008), tp(.055, .82, -.215, .008)]); mesh(tubes(legs, 5), m, 0, 0, 0, ch);
    seats.push([cx, .465, cz]); seatRy.push(ry); }
  if (par) parasol({ parent: g, color: o.parasolColor, stripe: o.parasolStripe, r: o.parasolR || 1.35, h: 2.45, base: false });
  const S = 2 * (r + .56); return done(g, S, par ? 2.5 : .86, S, { seats, seatRy, top: .75, table: [0, .75, 0] }); }

/** Festoon lights on a sagging wire through points [[x, y, z], …] (local). sag = metres at mid-span. on = glowing bulbs; light: true adds one real point light. */
export function stringLights(o = {}) { const { points = [[-4, 3, 0], [0, 3.3, 0], [4, 3, 0]], sag = .35, on = true, spacing = .45, color = '#ffd9a0', colors = null, light = false, bulb = .034 } = o, g = root(o), paths = [], bulbs = [], socks = []; let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < points.length - 1; i++) { const A = points[i], B = points[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(2, Math.round(L / .35)), pts = [], at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
    for (let k = 0; k <= n; k++) { const p = at(k / n); pts.push(tp(p[0], p[1], p[2], .006)); } paths.push(pts);
    const nb = Math.max(1, Math.floor(L / spacing)); for (let k = 0; k < nb; k++) { const p = at((k + .5) / nb); socks.push({ p: [p[0], p[1] - .02, p[2]] }); bulbs.push({ p: [p[0], p[1] - .068, p[2]], s: [bulb, bulb * 1.25, bulb], c: colors ? colors[bulbs.length % colors.length] : color }); cx += p[0]; cy += p[1]; cz += p[2]; } }
  noShadow(mesh(tubes(paths, 4), M.black, 0, 0, 0, g)); inst(once('sockGeo', () => new THREE.CylinderGeometry(.012, .015, .04, 6)), M.black, socks, g, false);
  inst(once('bulbGeo', () => new THREE.SphereGeometry(1, 8, 6)), on ? once('bulbOn', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.4) })) : once('bulbOff', () => mat('#f2ead8', { roughness: .2, transparent: true, opacity: .8 })), bulbs, g, false);
  const nB = bulbs.length || 1; if (light) { const L = new THREE.PointLight(o.lightColor || '#ffd9a0', o.intensity ?? 14, 12, 2); L.position.set(cx / nB, cy / nB - .2, cz / nB); L.castShadow = false; g.add(L); g.userData.light = L; }
  return done(g, 0, 0, 0, { centre: [cx / nB, cy / nB, cz / nB], bulbs: bulbs.length }); }

/** Rubbish bin. style: 'wheelie' (240 L wheeled bin) | 'park' (slatted litter bin) | 'recycle' (three labelled units). */
export function bin(o = {}) { const { style = 'wheelie', color } = o, g = root(o);
  if (style === 'park') { const m = paintM(color || '#2b3a33'); cyl(.25, .23, .74, m, 0, .45, 0, g, 20); cyl(.12, .16, .08, m, 0, .04, 0, g, 12); const it = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; it.push({ p: [Math.cos(a) * .25, .45, Math.sin(a) * .25], e: [0, -a + PI / 2, 0] }); }
    inst(once('binSlat', () => new THREE.BoxGeometry(.062, .7, .018)), woodM(o.wood), it, g); mesh(new THREE.TorusGeometry(.262, .022, 6, 24), m, 0, .83, 0, g).rotation.x = PI / 2; noShadow(cyl(.24, .24, .01, M.black, 0, .8, 0, g, 20)); return done(g, .56, .85, .56); }
  if (style === 'recycle') { const C = [['#2f6fb5', 'KERTAS', 'PAPER'], ['#8a5a34', 'KACA', 'GLASS'], ['#e07a22', 'TIN & PLASTIK', 'CANS & PLASTIC']];
    C.forEach(([c, a, b], i) => { const x = (i - 1) * .56, m = paintM(c, { metalness: .1 }); box(.5, .85, .5, m, x, .455, 0, g, .03); box(.52, .2, .52, paintM(shade(c, -.07), { metalness: .1 }), x, .985, 0, g, .04); box(.3, .09, .02, M.black, x, .985, .254, g, .008);
      panel(once('binLbl' + a, () => textTex([a, { t: b, size: .55, weight: 500 }], { w: 512, h: 256, bg: '#f6f3ec', radius: 20 })), .34, .17, { parent: g, x, y: .58, z: .253, depth: .006, edge: '#f6f3ec' }); for (const sx of [-1, 1]) box(.06, .03, .4, M.black, x + sx * .18, .015, 0, g); });
    return done(g, 1.64, 1.09, .52); }
  const c = color || '#2f6b3a', m = paintM(c, { metalness: .05, roughness: .55, flatShading: true }), ms = paintM(c, { metalness: .05, roughness: .55 });
  const b = cyl(.41, .34, .93, m, 0, .5, .03, g, 4); b.rotation.y = PI / 4; b.scale.z = 1.18; box(.61, .05, .76, ms, 0, .99, .03, g, .02); box(.5, .03, .05, ms, 0, .955, .395, g, .01);
  rod([-.25, .97, -.39], [.25, .97, -.39], .016, ms, g, 6); for (const s of [-1, 1]) { box(.04, .05, .08, ms, s * .2, .96, -.36, g); const w = cyl(.1, .1, .05, M.rubber, s * .26, .1, -.27, g, 14); w.rotation.z = PI / 2; }
  rod([-.26, .1, -.27], [.26, .1, -.27], .012, M.dark, g, 5); return done(g, .61, 1.02, .8, { lid: 1.02 }); }

/** Letter box. style: 'post' (house letter box on a post) | 'pillar' (generic public post box). */
export function mailbox(o = {}) { const { style = 'post', color = '#b3302a', number = null } = o, g = root(o), m = paintM(color);
  if (style === 'pillar') { mesh(lathe([[0, 0], [.21, 0], [.21, .08], [.18, .1], [.18, 1.05], [.2, 1.07], [.2, 1.12], [.19, 1.14], [.1, 1.24], [0, 1.26]], 20), m, 0, 0, 0, g); box(.17, .03, .02, M.black, 0, .93, .175, g);
    panel(once('mailLbl', () => textTex(['SURAT', { t: 'MAIL', size: .6, weight: 500 }], { w: 256, h: 160, bg: '#f6f3ec', radius: 14 })), .15, .095, { parent: g, y: .74, z: .182, depth: .006, edge: '#f6f3ec' }); return done(g, .42, 1.26, .42); }
  box(.05, 1.0, .05, M.dark, 0, .5, 0, g); box(.14, .012, .14, M.dark, 0, .006, 0, g); box(.25, .2, .36, m, 0, 1.1, .02, g, .025); box(.28, .02, .4, paintM(shade(color, -.08)), 0, 1.21, .02, g, .008); box(.17, .014, .01, M.black, 0, 1.15, .201, g); box(.2, .09, .008, paintM(shade(color, -.05)), 0, 1.05, .2, g, .003); sph(.01, M.steel, .07, 1.05, .207, g, 6);
  if (number != null) panel(once('mbNo' + number, () => textTex(String(number), { w: 128, h: 96, bg: '#f6f3ec', weight: 700 })), .09, .065, { parent: g, x: .128, y: 1.1, z: .05, ry: PI / 2, depth: .004, edge: '#f6f3ec' });
  return done(g, .28, 1.22, .4); }

/** Pillar fire hydrant. */
export function fireHydrant(o = {}) { const { color = '#c8281e' } = o, g = root(o), m = paintM(color), cm = paintM(o.cap || shade(color, -.1));
  mesh(lathe([[0, 0], [.15, 0], [.15, .035], [.1, .05], [.095, .5], [.12, .52], [.12, .56], [.1, .58], [.09, .66], [.05, .73], [.03, .74], [.03, .78], [0, .78]], 18), m, 0, 0, 0, g);
  for (const s of [-1, 1]) { cyl(.045, .05, .1, m, s * .13, .42, 0, g, 12).rotation.z = PI / 2; cyl(.056, .056, .03, cm, s * .19, .42, 0, g, 6).rotation.z = PI / 2; }
  cyl(.06, .065, .1, m, 0, .4, .13, g, 12).rotation.x = PI / 2; cyl(.072, .072, .035, cm, 0, .4, .195, g, 8).rotation.x = PI / 2; cyl(.026, .026, .04, cm, 0, .8, 0, g, 5); box(.4, .03, .4, M.concrete, 0, .005, 0, g);
  return done(g, .42, .82, .42); }

/** Traffic cone. */
export function trafficCone(o = {}) { const { h = .7, color = '#e8541c' } = o, g = root(o), k = h / .7;
  const t = once('coneTex' + color, () => canvasTex(8, 64, (c) => { c.fillStyle = color; c.fillRect(0, 0, 8, 64); c.fillStyle = '#f2f0ea'; c.fillRect(0, 21, 8, 13); c.fillRect(0, 40, 8, 6); })), pts = [];
  for (let i = 0; i <= 8; i++) pts.push([(.135 - .107 * i / 8) * k, (.03 + .66 * i / 8) * k]); pts.push([0, .7 * k]);
  box(.36 * k, .03 * k, .36 * k, colM('#2a2a2c', { roughness: .8 }), 0, .015 * k, 0, g, .008 * k); mesh(lathe(pts, 16), once('coneMat' + color, () => texMat(t, { roughness: .6 })), 0, 0, 0, g); return done(g, .36 * k, h, .36 * k); }

/** Bicycle rack: n inverted-U hoops in a row along x. anchors.slots = [{ x, z, ry }] where a bicycle stands (beside each hoop, parallel to z). */
export function bicycleRack(o = {}) { const { n = 4, gap = .65, h = .8, color } = o, g = root(o), m = color ? paintM(color) : once('ss', () => mat('#c9ccce', { roughness: .28, metalness: .9 })), paths = [], slots = [], feet = [];
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, p = [tp(x, 0, -.3, .024), tp(x, h - .3, -.3, .024)]; for (let k = 1; k < 8; k++) { const a = k / 8 * PI; p.push(tp(x, h - .3 + Math.sin(a) * .3, -Math.cos(a) * .3, .024)); } p.push(tp(x, h - .3, .3, .024), tp(x, 0, .3, .024)); paths.push(p);
    slots.push({ x: x + .12, z: 0, ry: 0 }); feet.push({ p: [x, .004, -.3] }, { p: [x, .004, .3] }); }
  mesh(tubes(paths, 8), m, 0, 0, 0, g); inst(once('rackFoot', () => new THREE.CylinderGeometry(.06, .06, .008, 12)), m, feet, g, false); return done(g, (n - 1) * gap + .1, h, .65, { slots }); }

const clothGeo = (v) => once('cloth' + v, () => { const g = new THREE.PlaneGeometry(1, 1, 8, 5); g.translate(0, -.5, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * (7 + v * 2) + v * 2) * .05 * (.25 - y) + Math.sin(x * 15 + v) * .012 * -y); } g.computeVertexNormals(); return g; });
const shirtGeo = () => once('shirtGeo', () => { const s = new THREE.Shape(); [[-.12, 0], [-.3, 0], [-.5, -.18], [-.42, -.34], [-.3, -.26], [-.3, -1], [.3, -1], [.3, -.26], [.42, -.34], [.5, -.18], [.3, 0], [.12, 0], [0, -.08]].forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); return new THREE.ShapeGeometry(s); });
const sarongTex = (c) => once('sarong' + c, () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.25)'; g.fillRect(i * 16 + 5, 0, 3, h); g.fillRect(0, i * 16 + 5, w, 3); } g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(48, 0, 32, h); for (let y = 8; y < h; y += 16) { g.fillStyle = 'rgba(255,240,200,.8)'; g.beginPath(); g.moveTo(64, y - 6); g.lineTo(72, y); g.lineTo(64, y + 6); g.lineTo(56, y); g.fill(); } }));
/** Clothes line: two T-posts, lines along x, hanging laundry. w = distance between the posts. */
export function clothesline(o = {}) { const { w = 4, h = 1.85, lines = 3, clothes = 8, colors = ['#e9e4d8', '#c94f4f', '#3f6fa8', '#e2b23a', '#5a9a7a', '#f2f0ec', '#d98ab0', '#33415c'] } = o, g = root(o), m = M.galv, paths = [], pegs = [];
  for (const s of [-1, 1]) { const x = s * w / 2; cyl(.024, .024, h, m, x, h / 2, 0, g, 10); rod([x, h - .02, -.5], [x, h - .02, .5], .02, m, g, 8); for (const t of [-1, 1]) rod([x, h - .45, 0], [x, h - .03, t * .4], .012, m, g, 5); cyl(.1, .12, .06, M.concrete, x, .03, 0, g, 12); }
  const zs = lines <= 1 ? [0] : Array.from({ length: lines }, (_, i) => -.44 + i * .88 / (lines - 1)), lineY = (x) => { const t = (x + w / 2) / w; return h - .02 - .07 * 4 * t * (1 - t); };
  zs.forEach(z => { const pts = []; for (let k = 0; k <= 8; k++) { const x = -w / 2 + w * k / 8; pts.push(tp(x, lineY(x), z, .004)); } paths.push(pts); }); noShadow(mesh(tubes(paths, 4), colM('#d8d8d2'), 0, 0, 0, g));
  const cur = zs.map(() => -w / 2 + R(.2, .5)), cm = (c, map) => once('clothM' + c + (map ? 's' : ''), () => new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : c, map: map || null, roughness: .95, side: THREE.DoubleSide }));
  for (let i = 0; i < clothes; i++) { const li = i % zs.length, type = pick(['towel', 'shirt', 'sarong', 'shirt', 'cloth', 'towel']), [cw, chh] = { towel: [.6, .75], shirt: [.62, .62], sarong: [.95, .9], cloth: [.36, .36] }[type], x = cur[li] + cw / 2; if (x + cw / 2 > w / 2 - .15) continue; cur[li] = x + cw / 2 + R(.06, .3);
    const c = pick(colors), ms = mesh(type === 'shirt' ? shirtGeo() : clothGeo(i % 3), cm(type === 'sarong' ? shade(c, -.1) : c, type === 'sarong' ? sarongTex(shade(c, -.1)) : null), x, lineY(x) - .004, zs[li] + (type === 'shirt' ? 0 : .0), g); ms.scale.set(cw, chh, 1); ms.rotation.x = R(-.05, .05);
    for (const s of [-1, 1]) pegs.push({ p: [x + s * cw * (type === 'shirt' ? .22 : .4), lineY(x) - .01, zs[li]], c: pick(['#e2b23a', '#c94f4f', '#3f6fa8', '#d8c9a8']) }); }
  if (pegs.length) inst(once('pegGeo', () => new THREE.BoxGeometry(.012, .06, .022)), once('pegMat', () => mat('#ffffff', { roughness: .7 })), pegs, g, false);
  return done(g, w + .1, h, 1.0); }

/** Garden tap on a short concrete post with a coiled hose. */
export function gardenTap(o = {}) { const { hose = true, h = .75, hoseColor = '#3f7a45' } = o, g = root(o), brass = once('brass', () => mat('#b08a3a', { roughness: .35, metalness: .8 }));
  box(.12, h, .12, M.concrete, 0, h / 2, 0, g, .012); box(.42, .03, .42, M.concrete, 0, .015, .2, g); tube1([[0, 0, .072, .012], [0, h - .13, .072, .012], [0, h - .12, .1, .012]], M.galv, g, 6);
  cyl(.017, .017, .07, brass, 0, h - .12, .115, g, 8).rotation.x = PI / 2; rod([0, h - .12, .14], [0, h - .18, .165], .011, brass, g, 6); rod([0, h - .12, .11], [0, h - .075, .11], .006, brass, g, 5); box(.065, .008, .014, colM('#c22a24', { roughness: .5 }), 0, h - .072, .11, g);
  if (hose) { const p = []; for (let k = 0; k <= 70; k++) { const a = k / 70 * TAU * 3.5; p.push(tp(.4 + Math.cos(a) * (.2 + .01 * Math.sin(k)), .014 + k / 70 * .06, .25 + Math.sin(a) * (.2 + .01 * Math.cos(k)), .011)); }
    p.push(tp(.3, .05, .22, .011), tp(.1, .03, .24, .011), tp(.02, .2, .2, .011), tp(0, h - .2, .168, .011)); mesh(tubes([p], 5), colM(hoseColor, { roughness: .55 }), 0, 0, 0, g); }
  return done(g, hose ? .9 : .42, h, .6, { tap: [0, h - .18, .165] }); }

/** Flag pole. flag: false | true (brand plum pennant) | css colour. */
export function flagPole(o = {}) { const { h = 7, flag = false, color = '#f1efe9' } = o, g = root(o), m = paintM(color);
  box(.5, .25, .5, M.concrete, 0, .125, 0, g, .02); mesh(tubes([[tp(0, .25, 0, .05), tp(0, h, 0, .03)]], 10), m, 0, 0, 0, g); sph(.06, once('gold', () => mat('#d8b24a', { roughness: .3, metalness: .9 })), 0, h + .05, 0, g, 12); box(.03, .08, .05, M.dark, .05, 1.2, 0, g); noShadow(rod([.05, 1.2, 0], [.04, h - .1, 0], .003, colM('#e8e6e0'), g, 4));
  if (flag) { const geo = new THREE.PlaneGeometry(1.5, .75, 12, 4); geo.translate(.75, 0, 0); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 4.5) * .09 * x / 1.5); p.setY(i, p.getY(i) - .12 * x * x / 2.25); } geo.computeVertexNormals();
    mesh(geo, new THREE.MeshStandardMaterial({ color: flag === true ? '#881D4E' : flag, roughness: .9, side: THREE.DoubleSide }), .035, h - .5, 0, g); }
  return done(g, .5, h + .11, .5, { top: [0, h, 0] }); }

/** Garden pond: irregular reflective water with a stone rim, lily pads and reeds. */
export function pond(o = {}) { const { w = 5, d = 3.5, rim = 'stone', lilies = true, reeds = true, color } = o, g = root(o), ph = rnd() * 6, N = 48, poly = [];
  for (let i = 0; i < N; i++) { const a = i / N * TAU, k = 1 + .1 * Math.sin(a * 2 + ph) + .06 * Math.sin(a * 3 + ph * 2); poly.push([Math.cos(a) * w / 2 * k, Math.sin(a) * d / 2 * k]); }
  const shp = (grow) => { const s = new THREE.Shape(); poly.forEach((p, i) => { const l = Math.hypot(p[0], p[1]), x = p[0] * (1 + grow / l), z = p[1] * (1 + grow / l); i ? s.lineTo(x, -z) : s.moveTo(x, -z); }); return s; };
  const bank = new THREE.ShapeGeometry(shp(.2)); bank.rotateX(-PI / 2); noShadow(mesh(bank, once('pondBank', () => { const m = mat('#4a4034', { roughness: 1 }); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; return m; }), 0, .02, 0, g));
  const wg = new THREE.ShapeGeometry(shp(0)); wg.rotateX(-PI / 2); noShadow(mesh(wg, color ? colM(color, { roughness: .04, metalness: .55 }) : M.water, 0, .06, 0, g));
  if (rim !== 'none') { const it = []; let acc = 0; for (let i = 0; i < N * 4; i++) { const a = poly[Math.floor(i / 4) % N], b = poly[(Math.floor(i / 4) + 1) % N], t = (i % 4) / 4, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; acc += Math.hypot(b[0] - a[0], b[1] - a[1]) / 4; if (acc < .27) continue; acc = 0; const l = Math.hypot(x, z), s = R(.15, .25);
      it.push({ p: [x * (1 + .07 / l), s * .3, z * (1 + .07 / l)], e: [0, rnd() * 6, 0], s: [s * R(.9, 1.3), s * R(.55, .85), s * R(.8, 1.1)], c: shade('#9a958c', R(-.1, .08)) }); } inst(stoneGeo(), stoneMat(), it, g); }
  const inside = (k) => { for (let t = 0; t < 12; t++) { const x = R(-w / 2, w / 2), z = R(-d / 2, d / 2); if (inPoly(x / k, z / k, poly)) return [x, z]; } return [0, 0]; };
  if (lilies) { const pads = [], fl = []; for (let i = 0; i < Math.round(w * d * 1.1); i++) { const p = inside(.8); pads.push({ p: [p[0], .066, p[1]], e: [0, rnd() * 6, 0], s: R(.09, .19), c: pick(['#3f7a36', '#4f8a3c', '#35692e', '#5d9645']) }); if (rnd() < .22) fl.push({ p: [p[0] + .05, .11, p[1]], q: aim(new V3(0, 1, 0), rnd() * 6), s: R(.14, .2) }); }
    inst(once('padGeo', () => { const c = new THREE.CircleGeometry(1, 14, .35, 5.7); c.rotateX(-PI / 2); return c; }), once('padMat', () => mat('#ffffff', { roughness: .5 })), pads, g, false);
    if (fl.length) inst(tuftGeo(), leafMat(sprayTex('lotus', { type: 'flower', tones: ['#f2a7c3', '#f7c6d8'], centre: '#f5d24a' })), fl, g, false); }
  if (reeds) { const it = []; for (let c = 0; c < 3; c++) { const a = rnd() * TAU, bx = Math.cos(a) * w * .44, bz = Math.sin(a) * d * .44; for (let i = 0; i < 14; i++) it.push({ p: [bx + R(-.3, .3), .05, bz + R(-.3, .3)], e: [0, rnd() * 6, 0], s: [.4, R(.7, 1.25), .4], c: pick(GRASS_TONES) }); } inst(bladeGeo(), bladeMat(), it, g, false); }
  return done(g, w * 1.2, .2, d * 1.2, { water: .06, poly }); }

/** Round stone fountain with a raised bowl. */
export function fountain(o = {}) { const { r = 1.6, jets = true, stone = '#d9d3c6' } = o, g = root(o), sm = once('fstone' + stone, () => texMat(gtex('concrete'), { color: stone, roughness: .85 }));
  mesh(lathe([[0, 0], [r, 0], [r, .38], [r + .05, .4], [r + .05, .48], [r - .2, .48], [r - .2, .06], [0, .06]], 40), sm, 0, 0, 0, g); noShadow(cyl(r - .2, r - .2, .02, M.water, 0, .37, 0, g, 40));
  mesh(lathe([[0, .06], [.3, .06], [.3, .14], [.16, .2], [.12, .7], [.16, .78], [.6, .98], [.64, 1.0], [.64, 1.04], [.56, 1.04], [.14, .9], [0, .9]], 28), sm, 0, 0, 0, g); noShadow(cyl(.52, .52, .012, M.water, 0, 1.01, 0, g, 28));
  mesh(lathe([[0, .9], [.08, .9], [.06, 1.3], [.1, 1.36], [.05, 1.45], [0, 1.47]], 14), sm, 0, 0, 0, g);
  if (jets) { const wm = once('jetMat', () => mat('#eef6fa', { transparent: true, opacity: .5, roughness: .08 })), p = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2, c = Math.cos(a), s = Math.sin(a); p.push([tp(c * .62, 1.03, s * .62, .012), tp(c * .74, 1.0, s * .74, .012), tp(c * .84, .8, s * .84, .011), tp(c * .9, .38, s * .9, .01)]); }
    p.push([tp(0, 1.45, 0, .014), tp(0, 1.8, 0, .008)]); noShadow(mesh(tubes(p, 5), wm, 0, 0, 0, g)); }
  return done(g, 2 * r + .1, jets ? 1.8 : 1.47, 2 * r + .1, { water: .38 }); }

/** Group of garden rocks with a few plants. */
export function rockery(o = {}) { const { w = 2.4, d = 1.6, n = 8, plants = true } = o, g = root(o), it = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.3, .3), rr = i ? Math.sqrt(rnd()) * .85 : 0, s = R(.2, .42) * (i === 0 ? 1.6 : 1); it.push({ p: [Math.cos(a) * rr * w / 2, s * .3, Math.sin(a) * rr * d / 2], e: [R(-.15, .15), rnd() * 6, R(-.15, .15)], s: [s * R(.9, 1.3), s * R(.6, .9), s * R(.8, 1.1)], c: shade('#9a958c', R(-.1, .08)) }); }
  inst(stoneGeo(), stoneMat(), it.map(q => ({ ...q, c: shade(q.c, -.08) })), g); if (plants) { grassTufts({ parent: g, w, d, n: Math.round(w * d * 18), h: .3 }); shrub({ parent: g, kind: 'croton', h: .6, x: w * .28, z: -d * .2 }); }
  return done(g, w, .7, d); }

/** Paddy field patch (kampung backdrop): shallow water, rows of rice plants, earth bunds. */
export function paddy(o = {}) { const { w = 30, d = 20, rows = .32, stage = 'green' } = o, g = root(o), it = [], tones = stage === 'gold' ? ['#c9b24a', '#b8a03c', '#d6c260', '#a8a044'] : ['#6aa63c', '#7ab648', '#5a9634', '#86bc50'];
  const pg = new THREE.PlaneGeometry(w, d); pg.rotateX(-PI / 2); noShadow(mesh(pg, once('paddyW', () => mat('#4a5038', { roughness: .1, metalness: .4 })), 0, .03, 0, g));
  const step = Math.max(rows, Math.sqrt(w * d / 7000)); for (let x = -w / 2 + .3; x < w / 2 - .3; x += step) for (let z = -d / 2 + .3; z < d / 2 - .3; z += step) it.push({ p: [x + R(-.05, .05), .03, z + R(-.05, .05)], e: [0, rnd() * 6, 0], s: [.3, R(.45, .65), .3], c: pick(tones) });
  inst(bladeGeo(), bladeMat(), it, g, false); const em = groundMat('earth', '#8a7a62'); for (const s of [-1, 1]) { const a = new THREE.BoxGeometry(w + .8, .22, .4); metricUV(a, 3); mesh(a, em, 0, .11, s * (d / 2 + .2), g); const b = new THREE.BoxGeometry(.4, .22, d); metricUV(b, 3); mesh(b, em, s * (w / 2 + .2), .11, 0, g); }
  return done(g, w + .8, .6, d + .8); }

// =====================================================================================================
// 4. small animals
// =====================================================================================================
const fur = (c) => once('fur.' + c, () => mat(c, { roughness: .95 }));
const CAT = { orange: '#d08a3c', black: '#2a2623', white: '#ece7dd', grey: '#8d8b88', tabby: '#8f7b5e', calico: '#ece7dd', cream: '#dcc7a0' };
/** Cat. color: 'orange' | 'black' | 'white' | 'grey' | 'tabby' | 'calico' | 'cream' | css colour. pose: 'sit' | 'walk' | 'lie'. Head toward +z. */
export function cat(o = {}) { const { color = 'orange', pose = 'sit' } = o, g = root(o), c = CAT[color] || color, f = fur(c), f2 = fur(color === 'calico' ? '#d08a3c' : shade(c, -.09)), lt = fur(color === 'black' ? '#3a3531' : shade(c, .1)), dk = fur('#191715'), pink = fur('#d99a9a'), patchy = color === 'calico' || color === 'tabby';
  const head = (x, y, z, rx = 0, ry = 0) => { const hd = new THREE.Group(); hd.position.set(x, y, z); hd.rotation.set(rx, ry, 0); g.add(hd); ell(.062, .056, .058, f, 0, 0, 0, hd); ell(.034, .026, .03, lt, 0, -.016, .04, hd);
    for (const s of [-1, 1]) { const e = cyl(0, .027, .055, s > 0 && patchy ? f2 : f, s * .038, .06, -.004, hd, 6); e.rotation.z = -s * .28; e.scale.z = .6; noShadow(ell(.0085, .0105, .005, dk, s * .026, .012, .052, hd)); }
    noShadow(ell(.007, .005, .005, pink, 0, -.006, .069, hd)); if (patchy) ell(.04, .03, .04, f2, .025, .03, -.01, hd); return hd; };
  const tail = (pts) => mesh(tubes([pts.map((p, i) => tp(p[0], p[1], p[2], .019 - i * .002))], 7, 1, true), patchy ? f2 : f, 0, 0, 0, g);
  if (pose === 'walk') { ell(.07, .075, .19, f, 0, .215, 0, g); ell(.076, .08, .09, f, 0, .22, .12, g); ell(.078, .082, .1, f, 0, .215, -.12, g); ell(.05, .06, .065, f, 0, .262, .2, g, [-.6]); head(0, .31, .255);
    for (const [sx, z, sw] of [[-1, .14, .3], [1, .13, -.3], [-1, -.13, -.3], [1, -.14, .3]]) { rod([sx * .045, .012, z + sw * .07], [sx * .045, .2, z], .016, f, g, 7, .024); ell(.02, .013, .028, lt, sx * .045, .013, z + sw * .07 + .01, g); }
    tail([[0, .25, -.2], [0, .27, -.3], [0, .33, -.38], [0, .43, -.41]]); if (patchy) { ell(.06, .05, .09, f2, 0, .255, -.06, g); ell(.05, .04, .05, color === 'calico' ? dk : f2, .03, .25, .1, g); } return done(g, .16, .38, .7); }
  if (pose === 'lie') { ell(.095, .075, .2, f, 0, .072, 0, g); ell(.1, .078, .1, f, 0, .076, -.1, g); head(.01, .108, .215, .12, .3); for (const s of [-1, 1]) ell(.022, .018, .07, lt, s * .045, .02, .2, g);
    tail([[0, .04, -.19], [.1, .03, -.25], [.19, .03, -.15], [.18, .03, .0]]); if (patchy) { ell(.07, .05, .1, f2, 0, .1, -.05, g); ell(.05, .04, .05, color === 'calico' ? dk : f2, -.04, .1, .09, g); } return done(g, .3, .17, .6); }
  ell(.108, .1, .125, f, 0, .095, -.055, g); ell(.088, .15, .098, f, 0, .2, .0, g, [.3]); ell(.062, .085, .05, lt, 0, .215, .062, g, [.3]);
  for (const s of [-1, 1]) { rod([s * .04, .012, .085], [s * .04, .2, .06], .02, f, g, 7, .03); ell(.023, .014, .03, lt, s * .04, .014, .098, g); ell(.03, .022, .055, f, s * .088, .022, .03, g); }
  head(0, .375, .078); tail([[0, .03, -.14], [.1, .025, -.17], [.18, .025, -.07], [.16, .025, .06]]); if (patchy) { ell(.07, .09, .06, f2, 0, .19, -.045, g, [.3]); ell(.05, .04, .05, color === 'calico' ? dk : f2, -.05, .1, -.08, g); }
  return done(g, .26, .44, .36); }

/** Village chicken. kind: 'hen' | 'rooster'. pose: 'stand' | 'peck'. Head toward +z. */
export function chicken(o = {}) { const { kind = 'hen', pose = 'stand' } = o, g = root(o), roo = kind === 'rooster', k = roo ? 1.22 : 1, b = new THREE.Group(); b.scale.setScalar(k); g.add(b);
  const c = o.color || (roo ? '#7a3a1e' : '#a86a3a'), f = fur(c), nk = fur(roo ? '#d39a3a' : shade(c, .07)), tl = fur(roo ? '#1f2b24' : shade(c, -.14)), red = fur('#c8281e'), yel = fur('#d8a530'), dk = fur('#191715');
  const up = new THREE.Group(); up.position.set(0, .16, 0); b.add(up); if (pose === 'peck') { up.rotation.x = .65; up.position.z = .02; }
  ell(.085, .09, .135, f, 0, .03, -.01, up, [-.25]); ell(.07, .075, .07, f, 0, .045, .07, up); for (const s of [-1, 1]) ell(.022, .06, .1, fur(shade(c, -.07)), s * .082, .04, -.02, up, [-.25]);
  rod([0, .07, .09], [0, .2, .14], .042, nk, up, 8, .028); ell(.036, .036, .04, roo ? nk : f, 0, .225, .15, up); cyl(0, .014, .042, yel, 0, .22, .2, up, 6).rotation.x = PI / 2;
  for (let i = 0; i < 3; i++) ell(.007, roo ? .026 : .014, .014, red, 0, .258 + (roo ? .008 : 0), .135 + i * .017, up); for (const s of [-1, 1]) { ell(.007, roo ? .024 : .013, .009, red, s * .01, .193, .176, up); noShadow(ell(.006, .006, .004, dk, s * .031, .232, .166, up)); }
  if (roo) { const p = []; for (let i = 0; i < 5; i++) { const x = (i - 2) * .013, hh = R(.2, .32); p.push([tp(x, .07, -.12, .03), tp(x * 1.6, .07 + hh * .8, -.2, .032), tp(x * 2.2, .07 + hh, -.31, .026), tp(x * 2.6, hh * .55, -.4, .012), tp(x * 2.8, hh * .3, -.42, .004)]); } mesh(tubes(p, 6, 1, true), tl, 0, 0, 0, up).scale.x = 1; }
  else for (let i = 0; i < 4; i++) ell(.012, .085, .04, tl, (i - 1.5) * .022, .1, -.15, up, [-.75 - i % 2 * .15, 0, (i - 1.5) * .12]);
  const lp = []; for (const s of [-1, 1]) { const x = s * .04; lp.push([tp(x, .13, 0, .013), tp(x, .01, .005, .008)], [tp(x, .008, 0, .006), tp(x, .005, .055, .004)], [tp(x, .008, 0, .006), tp(x + .035, .005, .04, .004)], [tp(x, .008, 0, .006), tp(x - .035, .005, .04, .004)], [tp(x, .008, 0, .005), tp(x, .005, -.025, .004)]); }
  mesh(tubes(lp, 4), yel, 0, 0, 0, b); return done(g, .2 * k, (pose === 'peck' ? .3 : .43) * k, (roo ? .62 : .42) * k); }

const BIRDS = { sparrow: { s: .14, body: '#8a6a4a', head: '#6a4630', beak: '#3a332c' }, pigeon: { s: .3, body: '#8a8f98', head: '#5f6670', beak: '#4a4648' }, myna: { s: .23, body: '#4a3a30', head: '#1e1c1c', beak: '#e2b22a' }, dove: { s: .26, body: '#b9a694', head: '#a89684', beak: '#4a4038' } };
/** A few small birds (5 draw calls for the flock). kind: 'sparrow' | 'pigeon' | 'myna' | 'dove'. Scattered on the ground over w × d, or line: true → in a row along x at y = 0 (put the group on a wire or a roof edge). */
export function birds(o = {}) { const { n = 5, kind = 'sparrow', w = 1.6, d = 1.0, line = false } = o, g = root(o), B = BIRDS[kind] || BIRDS.sparrow, s = B.s, bodies = [], heads = [], beaks = [], tails = [], legs = [], list = [];
  for (let i = 0; i < n; i++) { const x = line ? -w / 2 + (i + R(.25, .75)) * w / n : R(-w / 2, w / 2), z = line ? 0 : R(-d / 2, d / 2), ry = line ? (rnd() < .7 ? 0 : PI) + R(-.2, .2) : rnd() * TAU, peck = !line && rnd() < .4, cs = Math.cos(ry), sn = Math.sin(ry), lh = (line ? .1 : .2) * s, at = (lx, ly, lz) => [x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs], v = R(.9, 1.1);
    bodies.push({ p: at(0, lh + .2 * s, 0), e: [peck ? .45 : -.35, ry, 0], s: [.22 * s, .2 * s, .36 * s], c: _col.set(B.body).multiplyScalar(v).clone() });
    const hp = peck ? at(0, lh + .2 * s, .38 * s) : at(0, lh + .44 * s, .22 * s); heads.push({ p: hp, s: .145 * s, c: B.head }); beaks.push({ p: peck ? at(0, lh + .09 * s, .47 * s) : at(0, lh + .43 * s, .4 * s), e: [peck ? 1.0 : .1, ry, 0], s, c: B.beak });
    tails.push({ p: at(0, lh + (peck ? .3 : .15) * s, -.36 * s), e: [peck ? .5 : -.25, ry, 0], s, c: _col.set(B.head).multiplyScalar(v).clone() }); for (const sx of [-1, 1]) legs.push({ p: at(sx * .07 * s, lh / 2, 0), s: [1, lh, 1], c: '#6a5548' }); list.push([x, 0, z]); }
  const wm = once('birdMat', () => mat('#ffffff', { roughness: .9 })); inst(unitSphere(), wm, bodies, g); inst(unitSphere(), wm, heads, g, false);
  inst(once('beakGeo', () => { const c = new THREE.ConeGeometry(.045, .16, 5); c.rotateX(PI / 2); return c; }), wm, beaks, g, false); inst(once('btailGeo', () => new THREE.BoxGeometry(.13, .025, .3)), wm, tails, g, false); inst(once('blegGeo', () => new THREE.CylinderGeometry(.004, .004, 1, 4)), wm, legs, g, false);
  return done(g, w, .6 * s, line ? .4 * s : d, { birds: list }); }
export function resetCaches() { _cache.clear(); }
