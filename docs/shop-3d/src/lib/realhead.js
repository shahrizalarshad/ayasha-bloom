// lib/realhead.js — realistic heads for the two owners: a sculpted head mesh with a face texture projected from
// their own photo (assets/people/<name>-face.png + .json, made by face/prep_face.py), sculpted ears, strand hair.
// Imports ONLY from ./core.js. Used by lib/people.js when a person has `real: 'shah' | 'aisyah'`.
import { THREE } from './core.js';

const asset = (rel) => new URL('../assets/' + rel, import.meta.url).href;
const loadImage = (rel) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = asset(rel); });
const loadJson = async (rel) => { try { const r = await fetch(asset(rel)); return r.ok ? await r.json() : null; } catch (e) { return null; } };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const G2 = (dx, dy, sx, sy) => Math.exp(-(dx * dx) / (sx * sx) - (dy * dy) / (sy * sy));
const lcg = (seed) => { let s = seed % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** Per-person face measurements, in metres in the photo plane (eye line = 0, +y up), read off the de-rolled photo.
 *  cam = camera distance of the selfie, yaw/pitch = head pose in the photo (radians), used to project the texture. */
export const FACES = {
  shah: { female: false, cam: 2.0, yaw: 0, pitch: 0, ipd: .064, noseTip: -.0316, subnasal: -.0362, alarHalf: .0162, lipTop: -.0557, lipLine: -.0631, lipBot: -.0742, mouthHalf: .0241, chin: -.1076, brow: .0167, jaw: .95, cheek: 0, hairColor: '#100e0d', wide: .87, tall: .87, deep: .93, photoHair: true },
  aisyah: { female: true, cam: .4, yaw: 0, pitch: 0, ipd: .061, noseTip: -.0338, subnasal: -.0448, alarHalf: .0165, lipTop: -.0528, lipLine: -.060, lipBot: -.0692, mouthHalf: .0295, chin: -.0968, brow: .019, jaw: .97, cheek: 1, hairColor: '#17110f', wide: .94, tall: .9, deep: .95 },
};
const DATA = {};
for (const n of Object.keys(FACES)) { const [img, meta, hair] = await Promise.all([loadImage(`people/${n}-face.png`), loadJson(`people/${n}-face.json`), FACES[n].photoHair ? loadImage(`people/${n}-hair.png`) : null]); if (img && meta) DATA[n] = { img, meta, hair }; }
export const hasReal = (name) => !!DATA[name];
export const realSkin = (name) => DATA[name]?.meta.skin || null;

// ---------------------------------------------------------------- head shape (lofted rings)
// rows: [y/ry, halfWidth/rx, frontDepth/rz, backDepth/rz, superellipse exponent, centre z/rz]
const ROWS = [
  [1.000, 0.00, 0.00, 0.00, 2.0, -.06], [0.985, 0.25, 0.27, 0.30, 2.0, -.06], [0.94, 0.47, 0.50, 0.56, 2.0, -.05], [0.86, 0.68, 0.70, 0.78, 2.05, -.04], [0.74, 0.84, 0.86, 0.92, 2.1, -.03],
  [0.58, 0.95, 0.95, 1.00, 2.15, -.015], [0.40, 0.995, 0.985, 1.03, 2.2, 0], [0.22, 1.00, 0.985, 1.03, 2.25, 0], [0.08, 0.985, 0.97, 1.01, 2.3, 0], [0.00, 0.975, 0.96, 0.99, 2.35, 0],
  [-0.15, 0.955, 0.955, 0.95, 2.4, 0], [-0.30, 0.93, 0.955, 0.88, 2.35, 0], [-0.45, 0.895, 0.95, 0.80, 2.3, 0], [-0.60, 0.845, 0.935, 0.70, 2.3, 0], [-0.74, 0.765, 0.90, 0.60, 2.3, 0],
  [-0.86, 0.635, 0.86, 0.50, 2.3, 0], [-0.95, 0.475, 0.80, 0.40, 2.2, 0], [-1.00, 0.30, 0.70, 0.30, 2.0, 0], [-1.006, 0.12, 0.36, 0.10, 2.0, .16], [-1.0, 0.0, 0.0, 0.0, 2.0, .2],
];
const cr = (p0, p1, p2, p3, t) => .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
/** Interpolated row at parameter p (0 … ROWS.length-1). */
function rowAt(p) { const n = ROWS.length, i = Math.max(0, Math.min(n - 2, Math.floor(p))), t = p - i, a = ROWS[Math.max(0, i - 1)], b = ROWS[i], c = ROWS[i + 1], d = ROWS[Math.min(n - 1, i + 2)]; return b.map((_, k) => k === 0 || k === 4 ? b[k] + (c[k] - b[k]) * t : Math.max(k < 4 ? 0 : -9, cr(a[k], b[k], c[k], d[k], t))); }
/** Row parameter for a relative height yRel (only valid on the monotonic part, crown → chin). */
function paramOfY(yRel) { for (let i = 0; i < ROWS.length - 3; i++) if (yRel <= ROWS[i][0] && yRel >= ROWS[i + 1][0]) return i + (ROWS[i][0] - yRel) / (ROWS[i][0] - ROWS[i + 1][0]); return yRel > 0 ? 0 : ROWS.length - 3; }
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** Head geometry description for one person at a given head size. Returns helpers shared by the head mesh, the hair and the hood. */
export function headShape(name, { rx, ry, rz }) {
  const F = FACES[name], ryB = Math.abs(F.chin) / 1.0;                       // lower half reaches the photo's chin
  rx *= F.wide ?? 1; ry *= F.tall ?? 1; rz *= F.deep ?? 1;
  const E = F.ipd / 2, fem = F.female;
  const ring = (p) => { const r = rowAt(p), yr = r[0], jawK = yr < -.5 ? 1 + (F.jaw - 1) * sstep(-.5, -.75, yr) * (1 - sstep(-.93, -1, yr)) : 1;
    return { y: yr >= 0 ? yr * ry : yr * ryB, w: r[1] * rx * jawK, zf: r[2] * rz, zb: r[3] * rz, n: r[4], zc: r[5] * rz }; };
  /** Face relief (metres, along +z) at head-space x, y. */
  const relief = (x, y) => {
    const ax = Math.abs(x); let d = 0;
    // eye sockets + lid bulge
    d += -.0088 * G2(ax - E, y - .001, .0175, .0115) + .0042 * G2(ax - E, y, .0115, .0072);
    // brow ridge and glabella
    d += (fem ? .0016 : .0030) * Math.exp(-Math.pow((y - F.brow - .002) / .0075, 2)) * (1 - sstep(.045, .068, ax));
    // nose: ridge from the nasion to the tip, steep underside, rounded tip, wings
    const yTop = .010, t = Math.max(0, Math.min(1, (yTop - y) / (yTop - F.noseTip)));
    const hRidge = y > F.noseTip ? (.0028 + (fem ? .0128 : .0142) * Math.pow(t, 1.25)) * sstep(yTop + .012, yTop - .004, y) : (fem ? .0152 : .0166) * Math.exp(-Math.pow((F.noseTip - y) / .0058, 2));
    const wRidge = .0058 + .0034 * t;
    d += hRidge * Math.exp(-(x * x) / (wRidge * wRidge));
    d += .0030 * G2(x, y - (F.noseTip + .0015), .0085, .0065);
    d += .0082 * G2(ax - F.alarHalf * .74, y - (F.subnasal + .0058), .0056, .0060);
    // cheekbones, cheek fullness
    d += .0024 * G2(ax - .043, y + .017, .017, .013) + F.cheek * .0034 * G2(ax - .037, y + .041, .021, .019);
    // mouth mound, lips, crease, corners, philtrum
    const ym = F.lipLine, up = (F.lipTop - ym), lo = (ym - F.lipBot);
    d += .0048 * G2(x, y - ym, .027, .020);
    d += .0021 * G2(x, y - (ym + up * .5), F.mouthHalf * .78, up / 1.9) + .0030 * G2(x, y - (ym - lo * .47), F.mouthHalf * .64, lo / 2.1);
    d += -.0014 * G2(x, y - ym, F.mouthHalf * .98, .0016) - .0012 * G2(ax - F.mouthHalf - .002, y - ym, .005, .005);
    d += -.0007 * G2(x, y - (F.subnasal + ym + up) / 2, .0030, (F.subnasal - ym - up) / 2);
    // chin and the fold under the lower lip
    d += (fem ? .0046 : .0060) * G2(x, y - (F.chin + .0145), .017, .0115) - .0017 * G2(x, y - (F.lipBot - .0055), .016, .0048);
    if (fem) d += .0018 * G2(x, y - .048, .034, .026);
    return d;
  };
  /** Surface point for row parameter p and azimuth phi (front = PI/2). `lift` pushes it out along the ring's own radial direction. */
  const point = (p, phi, withRelief = true, out = V()) => { const r = ring(p), c = Math.cos(phi), s = Math.sin(phi), ex = 2 / r.n, x = r.w * spow(c, ex);
    let z = r.zc + (s >= 0 ? r.zf : r.zb) * spow(s, ex); if (withRelief && s > 0) z += relief(x, r.y) * sstep(.04, .5, s) * sstep(-1.0, -.985, rowAt(p)[0]) * (r.w > 1e-5 ? 1 : 0); return out.set(x, r.y, z); };
  return { name, F, rx, ry, rz, ryB, E, ring, relief, point, paramOfY };
}

// ---------------------------------------------------------------- head mesh + texture
const _tex = new Map();
function faceTexture(name) { let t = _tex.get(name); if (!t) { t = new THREE.Texture(DATA[name].img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; _tex.set(name, t); } return t; }
function skinDetail() { let t = _tex.get('#pores'); if (!t) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = lcg(77), id = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) { const v = 128 + (r() - .5) * 46; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } g.putImageData(id, 0, 0);
  t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 11); _tex.set('#pores', t); } return t; }

/** The sculpted, photo-textured head. Returns { group, shape, skin (hex), skinMat }. Origin = head centre (eye level). */
export function realHead(name, dims, o = {}) {
  const sh = headShape(name, dims), { F, E } = sh, meta = DATA[name].meta;
  // ring parameters: fine through the face, coarse on the cranium
  const ps = []; for (let i = 0; i < ROWS.length - 1; i++) { const a = ROWS[i], b = ROWS[i + 1], face = a[0] <= .45 && b[0] >= -1.0, dy = Math.abs(a[0] - b[0]) * dims.ry, n = i >= ROWS.length - 3 ? 3 : Math.max(2, Math.ceil(dy / (face ? .0013 : .0045))); for (let k = 0; k < n; k++) ps.push(i + k / n); } ps.push(ROWS.length - 1);
  const NU = o.segments || 232, phis = []; for (let j = 0; j <= NU; j++) { const t = (j / NU) * 2 - 1; phis.push(Math.PI / 2 + Math.PI * (.38 * t + .62 * t * t * t)); }
  const nr = ps.length, nc = NU + 1, pos = new Float32Array(nr * nc * 3), uv = new Float32Array(nr * nc * 2), fw = new Float32Array(nr * nc), p = V();
  for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { sh.point(ps[i], phis[j], true, p); const k = i * nc + j; pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z; fw[k] = Math.sin(phis[j]); }
  // projection of the photo: the head as it was posed in front of the selfie camera
  const cy = Math.cos(F.yaw), sy = Math.sin(F.yaw), cp = Math.cos(F.pitch), sp = Math.sin(F.pitch);
  const zEye = sh.point(sh.paramOfY(0), Math.acos(Math.pow(E / sh.ring(sh.paramOfY(0)).w, sh.ring(sh.paramOfY(0)).n / 2)), true).z;
  const pose = (x, y, z) => { const z0 = z - zEye * .35, x1 = x * cy + z0 * sy, z1 = -x * sy + z0 * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp; return [x1, y2, z2]; };
  const proj = (x, y, z) => { const q = pose(x, y, z), k = F.cam / (F.cam - (q[2] - zRef)); return [q[0] * k, q[1] * k]; };
  let zRef = 0; { const a = pose(-E, 0, zEye), b = pose(E, 0, zEye); zRef = (a[2] + b[2]) / 2; }
  const eL = proj(E, 0, zEye), eR = proj(-E, 0, zEye), ox = (eL[0] + eR[0]) / 2, oy = (eL[1] + eR[1]) / 2, ks = F.ipd / Math.hypot(eL[0] - eR[0], eL[1] - eR[1]);
  for (let k = 0; k < nr * nc; k++) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
    if (fw[k] < .1) { uv[k * 2] = x >= 0 ? .992 : .008; uv[k * 2 + 1] = .5; continue; }
    const q = proj(x, y, z), X = (q[0] - ox) * ks, Y = (q[1] - oy) * ks; uv[k * 2] = Math.max(.004, Math.min(.996, (X - meta.x0) / (meta.x1 - meta.x0))); uv[k * 2 + 1] = Math.max(.004, Math.min(.996, (Y - meta.y0) / (meta.y1 - meta.y0))); }
  const idx = []; for (let i = 0; i < nr - 1; i++) for (let j = 0; j < NU; j++) { const a = i * nc + j, b = a + 1, c = a + nc, d = c + 1; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  { const nor = geo.attributes.normal, a = V(), b = V(); for (let i = 0; i < nr; i++) { const k0 = i * nc, k1 = i * nc + NU; a.fromBufferAttribute(nor, k0); b.fromBufferAttribute(nor, k1); a.add(b).normalize(); nor.setXYZ(k0, a.x, a.y, a.z); nor.setXYZ(k1, a.x, a.y, a.z); } }
  const skinMat = new THREE.MeshPhysicalMaterial({ map: faceTexture(name), color: new THREE.Color('#a8a8a8'), emissive: new THREE.Color('#ffffff'), emissiveMap: faceTexture(name), emissiveIntensity: .34, roughness: .5, bumpMap: skinDetail(), bumpScale: .12, sheen: .35, sheenRoughness: .55, sheenColor: new THREE.Color('#ffb9a0'), specularIntensity: .55 });
  const group = new THREE.Group(), m = new THREE.Mesh(geo, skinMat); m.castShadow = true; m.receiveShadow = false; group.add(m);
  const plain = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(meta.skin).multiplyScalar(.93 * .66).offsetHSL(-.008, .03, 0), emissive: new THREE.Color(meta.skin).multiplyScalar(.93), emissiveIntensity: .34, roughness: .55, sheen: .3, sheenRoughness: .6, sheenColor: new THREE.Color('#ffb9a0') });
  if (o.ears !== false) for (const s of [-1, 1]) group.add(ear(sh, s, plain));
  return { group, shape: sh, skin: meta.skin, skinMat: plain, mesh: m };
}

/** One ear: a cupped auricle with a rolled rim, lobe and concha. s = +1 → the person's left ear. */
function ear(sh, s, material) {
  const { ry } = sh, H = .061, Wd = .031, NA = 34, NR = 9, pos = [], idx = [];
  // outline (ear plane: u = back, v = up), egg-shaped with a narrower lobe
  const outline = (a) => { const c = Math.cos(a), sn = Math.sin(a), top = sn > 0 ? 1 : .78 + .22 * Math.pow(1 + sn, 1.2); return [Wd / 2 * c * (sn > 0 ? 1 : top) * (1 + .12 * sn) - .002 * sn, H / 2 * sn]; };
  const depth = (r, a) => { const rim = .0052 * Math.exp(-Math.pow((r - .9) / .1, 2)), bowl = -.0075 * Math.exp(-Math.pow((r - .42) / .26, 2)) * (.55 + .45 * Math.max(0, Math.cos(a - .4))), anti = .0026 * Math.exp(-Math.pow((r - .62) / .09, 2)) * Math.max(0, Math.cos(a - 1.2)); return .0052 + rim + bowl + anti - .004 * (1 - r) * (1 - r); };
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const r = i / NR, a = (j / NA) * TAU, o = outline(a); pos.push(o[0] * r, o[1] * r, depth(r, a)); }
  // back sheet (closes the ear so it is not paper-thin from behind)
  const front = (NR + 1) * (NA + 1); for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const r = i / NR, a = (j / NA) * TAU, o = outline(a); pos.push(o[0] * r, o[1] * r, r > .95 ? depth(r, a) - .0012 : .001 + .0016 * r); }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); idx.push(front + a, front + b, front + c, front + b, front + d, front + c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material); m.castShadow = true; m.receiveShadow = true;
  // place: centre at ear height on the side of the head, the plane swung out ~28° from the skull
  const yc = -.135 * ry, pr = sh.paramOfY(yc / ry), r = sh.ring(pr), zc = -.11 * sh.rz, cs = Math.max(-1, Math.min(1, zc / (zc >= 0 ? r.zf : r.zb))), phi = Math.asin(spow(cs, r.n / 2)), xs = r.w * Math.pow(Math.abs(Math.cos(phi)), 2 / r.n);
  const holder = new THREE.Group(); holder.position.set(s * (xs - .0035), yc, zc); holder.rotation.y = s > 0 ? Math.PI / 2 - .3 : -(Math.PI / 2 - .3); holder.rotation.z = s * -.1;
  if (s < 0) m.scale.x = -1; m.rotation.z = s * .12; m.position.x = s > 0 ? .011 : -.011; holder.add(m);
  if (s < 0) { const ix = geo.index.array; /* mirrored: keep as is, material is double sided below */ }
  material.side = THREE.DoubleSide; return holder;
}

// ---------------------------------------------------------------- strand hair (ribbons that follow the scalp)
const lerpTab = (tab, x) => { if (x <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const a = tab[i - 1], b = tab[i], t = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t)); } return tab[tab.length - 1][1]; };
/** Hairline height (relative y) by |azimuth from the front|: forehead → temple → sideburn → over the ear → nape. */
const HAIRLINE = [[0, .545], [.45, .54], [.8, .50], [1.0, .36], [1.14, .14], [1.24, -.04], [1.36, -.10], [1.46, .02], [1.56, .15], [1.8, .15], [1.98, -.12], [2.3, -.40], [Math.PI, -.45]];
function strandTex(color) { const key = '#strand' + color; let t = _tex.get(key); if (t) return t; const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'), r = lcg(911), base = new THREE.Color(color);
  g.clearRect(0, 0, 128, 512); g.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const x = 4 + r() * 120, w = 2.5 + r() * 6, k = .55 + r() * 1.5, col = base.clone().multiplyScalar(k).offsetHSL(0, 0, r() * .035), end = 512 * (.8 + r() * .2), sway = (r() - .5) * 10;
    g.strokeStyle = '#' + col.getHexString(); g.lineWidth = w; g.beginPath(); g.moveTo(x, -4); g.bezierCurveTo(x + sway, 170, x - sway, 340, x + sway * .6, end); g.stroke(); }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; _tex.set(key, t); return t; }
function stubbleTex(color) { const key = '#stubble' + color; let t = _tex.get(key); if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = lcg(313), id = g.createImageData(256, 256), base = new THREE.Color(color);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, k = .7 + r() * .9, fade = 1 - y / 255; id.data[i] = Math.min(255, base.r * 255 * k * 1.6 + 6); id.data[i + 1] = Math.min(255, base.g * 255 * k * 1.6 + 5); id.data[i + 2] = Math.min(255, base.b * 255 * k * 1.6 + 5); id.data[i + 3] = (fade + (r() - .5) * .9) > .5 ? 255 : 0; }
  g.putImageData(id, 0, 0); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; _tex.set(key, t); return t; }

/** Hair for a realHead shape: a dark scalp cap, a long top block (curtain fringe, parted) and a short lower block.
 *  o: { color, part = -.1 (azimuth of the parting, radians from the front, negative = his left), long = 1600, short = 1500, volume = 1, seed } */
export function realHair(sh, o = {}) {
  const { rx, ry, rz } = sh, color = o.color || sh.F.hairColor, rnd = lcg(o.seed || 4242), part = o.part ?? -.03, vol = o.volume ?? 1, group = new THREE.Group();
  const yr = (p) => sh.ring(p).y / ry, S = (yRel, az, out = V()) => sh.point(sh.paramOfY(Math.max(-.97, Math.min(.9995, yRel)) * (yRel < 0 ? ry / sh.ryB : 1)), az + Math.PI / 2, false, out);
  const cen = V(0, .12 * ry, 0), t1 = V(), t2 = V(), q = V();
  const N = (yRel, az, out = V()) => { const e = 1e-3; S(yRel, az + e, t1).sub(S(yRel, az - e, q)); S(yRel - .004, az, t2).sub(S(yRel + .004, az, q)); out.crossVectors(t1, t2).normalize(); S(yRel, az, q).sub(cen); if (out.dot(q) < 0) out.negate(); if (yRel > .985) out.lerp(V(0, 1, 0), (yRel - .985) / .015).normalize(); return out; };
  const hairline = (az) => lerpTab(HAIRLINE, Math.abs(az));
  const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

  // ---- scalp cap (so no skin shows between strands), with a stippled hairline
  { const NY = 70, NA = 150, pos = [], uv = [], idx = [], nrm = [], p = V(), n = V();
    for (let i = 0; i <= NY; i++) for (let j = 0; j <= NA; j++) { const az = -Math.PI + (j / NA) * TAU, hl = hairline(az), yRel = 1 - (i / NY) * (1 - (hl - .035)); S(yRel, az, p); N(yRel, az, n); p.addScaledVector(n, .0012);
      pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); uv.push(j / NA * 40, Math.min(1, (yRel - (hl - .035)) / .05)); }
    for (let i = 0; i < NY; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: stubbleTex(color), alphaTest: .5, roughness: .8, side: THREE.DoubleSide })); m.receiveShadow = true; m.castShadow = false; group.add(m); }

  // ---- strands
  const P = [], UV = [], NR = [], IDX = []; let vcount = 0;
  const dsdy = (yRel, az) => S(yRel + .01, az, t1).distanceTo(S(yRel - .01, az, t2)) / .02;      // metres of surface per unit of relative y
  const cutTop = (az) => { const d = az - part; if (Math.abs(az) < 1.05) { if (d >= 0) return lerpTab([[0, .56], [.1, .48], [.2, .40], [.33, .19], [.8, .12], [1.0, .05]], d); return lerpTab([[0, .56], [.3, .52], [.65, .46], [.95, .21], [1.05, .05], [1.2, 0]], -d); }
    return lerpTab([[1.05, .04], [1.3, .02], [1.9, .12], [2.3, -.02], [Math.PI, -.14]], Math.abs(az)); };
  const clumps = Array.from({ length: 70 }, () => ({ ph: rnd() * TAU, ph2: rnd() * TAU, amp: .35 + rnd() * .5, lift: .86 + rnd() * .28, cut: (rnd() - .35) * .11 }));
  const strand = (y0, a0, kind) => {
    const cl = clumps[Math.floor(((a0 + Math.PI) / TAU * 23 + y0 * 7) % 1 * 70 + 70) % 70], long = kind === 'long', NS = long ? 12 : 4;
    const d = a0 - part, front = Math.abs(a0) < 1.15;
    // lateral drift: away from the parting at the front, a slight backward sweep on the sides
    let drift = 0; if (front) drift = Math.sign(d || 1) * (.2 * Math.exp(-Math.abs(d) / .5) + .05); else drift = Math.sign(a0) * .10 * (long ? 1 : .4);
    const yEnd0 = long ? cutTop(wrap(a0 + drift)) + (rnd() - .5) * .04 + (front ? cl.cut : cl.cut * .4) : y0 - (.10 + rnd() * .09), Lmax = long ? (.115 + rnd() * .04) : (.012 + rnd() * .012);
    // sample the path, stop at the cut line or at the strand's own length
    const pts = [], M = 28; let len = 0, prev = null, tStop = 1;
    const at = (t, out) => { const yRel = y0 - (y0 - yEnd0) * Math.pow(t, 1.2), az = a0 + drift * (1 - Math.pow(1 - t, 2.2)) + (long ? .035 : .012) * cl.amp * Math.sin(cl.ph + t * 5.5) * t; return [yRel, az]; };
    for (let i = 0; i <= M; i++) { const t = i / M, [yRel, az] = at(t), pp = S(yRel, az); if (prev) { len += pp.distanceTo(prev); if (len > Lmax) { tStop = t; break; } } prev = pp; }
    if (!long && y0 - (y0 - yEnd0) * tStop < hairline(a0) - .05) return;
    const lmax = (long ? (y0 > .8 ? .021 : .015) : .0045) * vol * cl.lift * (.92 + rnd() * .16) * (front ? .3 + .7 * sstep(0, .35, Math.abs(d)) : long ? .72 + .28 * sstep(.6, .9, y0) : 1), ltip = long ? (front ? .0085 : .0075) * (.8 + rnd() * .5) : .003, w0 = long ? .0068 : .0028, twist = (rnd() - .5) * .9;
    const pth = [];
    for (let i = 0; i <= NS; i++) { const t = (i / NS) * tStop, [yRel, az] = at(t), pp = S(yRel, az), nn = N(yRel, az);
      const bump = Math.max(0, 1 - Math.pow((i / NS - .38) / .62, 2)), rise = sstep(0, .2, i / NS), lift = .0016 + rise * (ltip + (lmax - ltip) * bump) * (1 + .22 * Math.sin(cl.ph2 + (i / NS) * 6));
      pp.addScaledVector(nn, lift); pth.push([pp, nn]); }
    const base = vcount, B = V(), T = V(), n2 = V();
    for (let i = 0; i <= NS; i++) { const [pp, nn] = pth[i]; T.copy(pth[Math.min(NS, i + 1)][0]).sub(pth[Math.max(0, i - 1)][0]).normalize(); B.crossVectors(T, nn).normalize(); n2.copy(nn).applyAxisAngle(T, twist).normalize();
      const w = w0 * (1 - .45 * (i / NS)) * (.8 + .4 * cl.amp / 1.4), u0 = rnd() * .5;
      for (const s of [-1, 1]) { P.push(pp.x + B.x * s * w / 2, pp.y + B.y * s * w / 2, pp.z + B.z * s * w / 2); const nx = n2.x + B.x * s * .45, ny = n2.y + B.y * s * .45, nz = n2.z + B.z * s * .45, nl = Math.hypot(nx, ny, nz); NR.push(nx / nl, ny / nl, nz / nl); UV.push(s < 0 ? u0 : u0 + .5, 1 - (i / NS) * (long ? 1 : .8)); } vcount += 2; }
    for (let i = 0; i < NS; i++) { const a = base + i * 2; IDX.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  };
  const sample = (n, yMin, kind) => { let made = 0, guard = 0; while (made < n && guard++ < n * 60) { const az = -Math.PI + rnd() * TAU, hl = hairline(az), lo = Math.max(hl + .01, yMin(az)), y0 = lo + rnd() * (1 - lo); if (y0 >= .999) continue;
      const wgt = (sh.ring(sh.paramOfY(y0)).w / rx) * Math.min(4, dsdy(y0, az) / ry) / 4; if (rnd() > Math.max(.06, wgt)) continue; if (kind === 'short' && y0 > cutTop(az) + .12) continue; strand(y0, az, kind); made++; } };
  const blockLine = (az) => Math.abs(az) < 1.0 ? hairline(az) : lerpTab([[1.0, .36], [1.25, .30], [2.0, .26], [Math.PI, .16]], Math.abs(az));
  sample(o.short ?? 1500, (az) => -1, 'short');
  sample(o.long ?? 3000, blockLine, 'long');
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(IDX);
  const mat = new THREE.MeshPhysicalMaterial({ map: strandTex(color), alphaTest: .4, side: THREE.DoubleSide, roughness: .52, specularIntensity: .38, sheen: .4, sheenRoughness: .4, sheenColor: new THREE.Color('#5a4a40') });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; group.add(m); group.userData.strands = vcount;
  return group;
}

/** Hair taken straight from the person's photo: a dark under-shell over the scalp plus a front shell that carries the photo's own hair (with its outline as alpha). */
export function photoHair(sh, name) {
  const D = DATA[name]; if (!D || !D.hair) return null;
  const meta = D.meta, { ry } = sh, group = new THREE.Group(), color = sh.F.hairColor;
  const S = (yRel, az, out = V()) => sh.point(sh.paramOfY(Math.max(-.97, Math.min(.9995, yRel)) * (yRel < 0 ? ry / sh.ryB : 1)), az + Math.PI / 2, false, out);
  const cen = V(0, .12 * ry, 0), t1 = V(), t2 = V(), q = V();
  const N = (yRel, az, out = V()) => { const e = 1e-3; S(yRel, az + e, t1).sub(S(yRel, az - e, q)); S(yRel - .004, az, t2).sub(S(yRel + .004, az, q)); out.crossVectors(t1, t2).normalize(); S(yRel, az, q).sub(cen); if (out.dot(q) < 0) out.negate(); if (yRel > .985) out.lerp(V(0, 1, 0), (yRel - .985) / .015).normalize(); return out; };
  const shell = (lift, bottom, azMax, NA, NV) => { const pos = [], uv = [], idx = [], p = V(), n = V();
    for (let j = 0; j <= NA; j++) for (let i = 0; i <= NV; i++) { const az = -azMax + (j / NA) * 2 * azMax, yb = bottom(az), yRel = 1 - (i / NV) * (1 - yb); S(yRel, az, p); N(yRel, az, n); p.addScaledVector(n, lift(yRel, az));
      pos.push(p.x, p.y, p.z); uv.push((p.x - meta.x0) / (meta.x1 - meta.x0), (p.y - meta.y0) / (meta.y1 - meta.y0)); }
    for (let j = 0; j < NA; j++) for (let i = 0; i < NV; i++) { const a = j * (NV + 1) + i, b = a + 1, c = a + NV + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const hl = (az) => lerpTab(HAIRLINE, Math.abs(az));
  // under-shell: plain dark hair all round, above the hairline only
  const under = new THREE.Mesh(shell(() => .004, (az) => hl(az) + .03 + .15 * Math.exp(-Math.pow(az / .9, 4)), Math.PI, 160, 40), new THREE.MeshStandardMaterial({ color, roughness: .6, bumpMap: skinDetail(), bumpScale: .5, side: THREE.DoubleSide })); under.castShadow = true; group.add(under);
  // front shell with the photo's hair
  const tex = new THREE.Texture(D.hair); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
  const bottom = (az) => lerpTab([[0, .03], [.3, .0], [.55, -.07], [.85, -.16], [1.6, -.16]], Math.abs(az));
  const lift = (yRel, az) => .0125 + .003 * Math.exp(-Math.pow(az / .9, 2)) * (yRel < .65 ? 1 : 0);
  const front = new THREE.Mesh(shell(lift, bottom, 1.5, 150, 70), new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color('#b0b0b0'), emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: .3, alphaTest: .5, roughness: .5, side: THREE.DoubleSide })); front.castShadow = true; group.add(front);
  return group;
}

// ---------------------------------------------------------------- tudung hood (fits the sculpted head, opening shaped like the photo)
function weaveTex() { let t = _tex.get('#weave'); if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = lcg(55), id = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, v = 128 + 26 * Math.sin(x * 1.57) * Math.sin(y * 1.57) + (r() - .5) * 26; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); _tex.set('#weave', t); return t; }
const _cloth = new Map();
/** Soft woven cloth (sheen) for scarves and tops of the realistic characters. */
export function clothMaterial(color, o = {}) { const key = color + '|' + (o.rough ?? .78) + '|' + (o.rep ?? 26); let m = _cloth.get(key); if (!m) { const c = new THREE.Color(color), t = weaveTex().clone(); t.repeat.set(o.rep ?? 26, o.rep ?? 26); t.needsUpdate = true;
    m = new THREE.MeshPhysicalMaterial({ color: c, roughness: o.rough ?? .78, side: THREE.DoubleSide, bumpMap: t, bumpScale: o.bump ?? .35, sheen: .7, sheenRoughness: .5, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), .45) }); _cloth.set(key, m); } return m; }
const HOOD_EDGE = [[0, .705], [.3, .665], [.6, .53], [.85, .36], [1.05, .14], [1.18, -.02], [1.27, -.15], [1.29, -.6], [1.3, -1.0], [Math.PI, -1.0]];
const LOWER_EDGE = [[0, -1.0], [.25, -.975], [.55, -.905], [.8, -.79], [1.0, -.63], [1.18, -.41], [1.27, -.15], [1.3, -.05]];
const INNER_EDGE = [[0, .625], [.3, .59], [.55, .5], [.72, .43], [.82, .40]];
/** Hood of a bawal / shawl over a realHead shape: cloth over the head, wrapped along the jaw and under the chin, a rolled edge
 *  around the face and the dark inner band at the forehead. o: { material, inner = '#2a2226' | null, neckZ = -.012, neckR = .062 } → Group (head space). */
export function realHood(sh, o = {}) {
  const { ry, ryB } = sh, group = new THREE.Group(), material = o.material || clothMaterial('#d49aac');
  const S = (yRel, az, out = V()) => sh.point(sh.paramOfY(Math.max(-1, Math.min(.9995, yRel))), az + Math.PI / 2, false, out);
  const cen = V(0, .12 * ry, 0), t1 = V(), t2 = V(), q = V();
  const N = (yRel, az, out = V()) => { const e = 1e-3, y1 = Math.min(.995, yRel + .004), y0 = Math.max(-.995, yRel - .004); S(yRel, az + e, t1).sub(S(yRel, az - e, q)); S(y0, az, t2).sub(S(y1, az, q)); out.crossVectors(t1, t2).normalize(); S(yRel, az, q).sub(cen); if (out.dot(q) < 0) out.negate(); if (yRel > .985) out.lerp(V(0, 1, 0), (yRel - .985) / .015).normalize(); return out; };
  const edgeY = (az) => lerpTab(HOOD_EDGE, Math.abs(az)), lowY = (az) => lerpTab(LOWER_EDGE, Math.abs(az));
  // lift of the cloth above the head: snug on the cheeks, an awning at the forehead, room for the hair at the back
  const liftAt = (yRel, az, e) => { const a = Math.abs(az), front = Math.exp(-Math.pow(a / .8, 2)), back = Math.exp(-Math.pow((Math.PI - a) / 1.0, 2));
    const awn = front * Math.exp(-Math.pow(e / .2, 2)) * .010, bun = back * Math.exp(-Math.pow((yRel + .12) / .42, 2)) * .017, top = Math.exp(-Math.pow((yRel - .85) / .45, 2)) * .0055;
    const fold = .0012 * Math.sin(az * 9 + yRel * 6) * sstep(.05, .3, e) + .0003 * Math.sin(az * 23 - yRel * 13);
    return .0058 + awn + bun + top + fold - .0028 * Math.exp(-Math.pow(e / .06, 2)) * (1 - front); };
  const grid = (cols, rows, at) => { const pos = [], idx = []; for (let j = 0; j <= cols; j++) for (let i = 0; i <= rows; i++) { const p = at(j / cols, i / rows); pos.push(p.x, p.y, p.z); }
    for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) { const a = j * (rows + 1) + i, b = a + 1, c = a + rows + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo; };
  const add = (geo, mat = material, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const p = V(), n = V();
  const hoodPt = (az, yRel, e) => { S(yRel, az, p); N(yRel, az, n); p.addScaledVector(n, liftAt(yRel, az, e)); if (yRel < -.9) { const k = sstep(-.9, -1, yRel); p.x *= 1 - .08 * k; p.z = p.z * (1 - .1 * k) - .004 * k; } return p.clone(); };
  // main hood
  const NA = 220, NV = 64, geo = grid(NA, NV, (u, v) => { const az = -Math.PI + u * TAU, ye = edgeY(az), yRel = ye + (1 - ye) * (1 - Math.pow(1 - v, 1.35)); return hoodPt(az, yRel, yRel - ye); });
  { const nor = geo.attributes.normal, a = V(), b = V(); for (let i = 0; i <= NV; i++) { const k0 = i, k1 = NA * (NV + 1) + i; a.fromBufferAttribute(nor, k0); b.fromBufferAttribute(nor, k1); a.add(b).normalize(); nor.setXYZ(k0, a.x, a.y, a.z); nor.setXYZ(k1, a.x, a.y, a.z); } }
  add(geo);
  // wrap along the jaw (cheek sides, under the lower lip level) …
  const AW = 1.3, lowPt = (az, t) => { const yl = lowY(az), yRel = -1 + (yl + 1) * t; S(yRel, az, p); N(yRel, az, n); p.addScaledVector(n, .0034 + .0022 * (1 - t) + .0006 * Math.sin(az * 14 + t * 5)); return p.clone(); };
  add(grid(90, 14, (u, v) => lowPt(-AW + u * 2 * AW, v)));
  // … and the bib that runs from the jaw line under the chin down into the drape
  const nz = o.neckZ ?? -.012, nR = o.neckR ?? .062, yb = -ryB - .034;
  add(grid(90, 8, (u, v) => { const az = -1.5 + u * 3.0, a = lowPt(Math.max(-AW, Math.min(AW, az)), 0), b = V(nR * Math.sin(az * 1.05), yb, nz + nR * 1.06 * Math.cos(az * 1.05)), k = v * v * (3 - 2 * v); return V(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * v, a.z + (b.z - a.z) * k + .004 * Math.sin(v * Math.PI)); }));
  // rolled edge all around the face: over the forehead, down the cheeks, along the jaw to the chin
  { const pts = [], A = 1.27, K = 46; for (let i = 0; i <= K; i++) { const az = -A * (i / K); pts.push(lowPt(az, 1)); }                           // chin → his right cheek along the lower edge
    for (let i = 1; i <= 2 * K; i++) { const az = -A + (2 * A) * (i / (2 * K)), ye = edgeY(az); pts.push(hoodPt(az, ye, 0)); }                       // over the forehead
    for (let i = 1; i <= K; i++) { const az = A * (1 - i / K); pts.push(lowPt(az, 1)); }                                                           // left cheek → chin
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); add(new THREE.TubeGeometry(curve, 260, .0013, 8, true)); }
  // inner band (anak tudung) under the awning
  if (o.inner !== null) add(grid(60, 10, (u, v) => { const az = -.82 + u * 1.64, y0 = lerpTab(INNER_EDGE, Math.abs(az)), y1 = Math.min(.97, edgeY(az) + .3), yRel = y0 + (y1 - y0) * v; S(yRel, az, p); N(yRel, az, n); p.addScaledVector(n, .0042 + .0008 * v); return p.clone(); }), clothMaterial(o.inner || '#2a2226', { rough: .9, bump: .2 }), false);
  return group;
}

/** How much bigger the whole head must be so the photo-scaled face keeps a life-size head. */
export function headScale(n) { const F = FACES[n]; return F ? 1 / Math.sqrt((F.wide ?? 1) * (F.tall ?? 1)) : 1; }
