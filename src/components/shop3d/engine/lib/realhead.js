// lib/realhead.js — Sculpted photo-textured heads for Shah and Aisyah (runtime-safe, no top-level await, tuned poly budget).
import { THREE } from './core.js';

const loadImage = (url) =>
  new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = url;
  });
const loadJson = async (url) => {
  try {
    const r = await fetch(url);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const sstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const G2 = (dx, dy, sx, sy) => Math.exp(-(dx * dx) / (sx * sx) - (dy * dy) / (sy * sy));
const lcg = (seed) => {
  let s = seed % 2147483647 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export const FACES = {
  shah: {
    female: false,
    cam: 2.0,
    yaw: 0,
    pitch: 0,
    ipd: 0.064,
    noseTip: -0.0316,
    subnasal: -0.0362,
    alarHalf: 0.0162,
    lipTop: -0.0557,
    lipLine: -0.0631,
    lipBot: -0.0742,
    mouthHalf: 0.0241,
    chin: -0.1076,
    brow: 0.0167,
    jaw: 0.95,
    cheek: 0,
    hairColor: '#100e0d',
    wide: 0.87,
    tall: 0.87,
    deep: 0.93,
    photoHair: true,
  },
  aisyah: {
    female: true,
    cam: 0.4,
    yaw: 0,
    pitch: 0,
    ipd: 0.061,
    noseTip: -0.0338,
    subnasal: -0.0448,
    alarHalf: 0.0165,
    lipTop: -0.0528,
    lipLine: -0.06,
    lipBot: -0.0692,
    mouthHalf: 0.0295,
    chin: -0.0968,
    brow: 0.019,
    jaw: 0.97,
    cheek: 1,
    hairColor: '#17110f',
    wide: 0.94,
    tall: 0.9,
    deep: 0.95,
  },
};

const DATA = {};
let _preloadPromise = null;

export async function preloadRealHeads() {
  if (typeof window === 'undefined') return;
  if (!_preloadPromise) {
    _preloadPromise = Promise.all(
      Object.keys(FACES).map(async (n) => {
        const [img, meta, hair] = await Promise.all([
          loadImage(`/shop3d/people/${n}-face.png`),
          loadJson(`/shop3d/people/${n}-face.json`),
          FACES[n].photoHair ? loadImage(`/shop3d/people/${n}-hair.png`) : Promise.resolve(null),
        ]);
        if (img && meta) DATA[n] = { img, meta, hair };
      }),
    );
  }
  await _preloadPromise;
}

export const hasReal = (name) => !!DATA[name];
export const realSkin = (name) => DATA[name]?.meta.skin || null;

// ---------------------------------------------------------------- head shape (lofted rings)
const ROWS = [
  [1.0, 0.0, 0.0, 0.0, 2.0, -0.06],
  [0.985, 0.25, 0.27, 0.3, 2.0, -0.06],
  [0.94, 0.47, 0.5, 0.56, 2.0, -0.05],
  [0.86, 0.68, 0.7, 0.78, 2.05, -0.04],
  [0.74, 0.84, 0.86, 0.92, 2.1, -0.03],
  [0.58, 0.95, 0.95, 1.0, 2.15, -0.015],
  [0.4, 0.995, 0.985, 1.03, 2.2, 0],
  [0.22, 1.0, 0.985, 1.03, 2.25, 0],
  [0.08, 0.985, 0.97, 1.01, 2.3, 0],
  [0.0, 0.975, 0.96, 0.99, 2.35, 0],
  [-0.15, 0.955, 0.955, 0.95, 2.4, 0],
  [-0.3, 0.93, 0.955, 0.88, 2.35, 0],
  [-0.45, 0.895, 0.95, 0.8, 2.3, 0],
  [-0.6, 0.845, 0.935, 0.7, 2.3, 0],
  [-0.74, 0.765, 0.9, 0.6, 2.3, 0],
  [-0.86, 0.635, 0.86, 0.5, 2.3, 0],
  [-0.95, 0.475, 0.8, 0.4, 2.2, 0],
  [-1.0, 0.3, 0.7, 0.3, 2.0, 0],
  [-1.006, 0.12, 0.36, 0.1, 2.0, 0.16],
  [-1.0, 0.0, 0.0, 0.0, 2.0, 0.2],
];
const cr = (p0, p1, p2, p3, t) =>
  0.5 *
  (2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
function rowAt(p) {
  const n = ROWS.length,
    i = Math.max(0, Math.min(n - 2, Math.floor(p))),
    t = p - i;
  const a = ROWS[Math.max(0, i - 1)],
    b = ROWS[i],
    c = ROWS[i + 1],
    d = ROWS[Math.min(n - 1, i + 2)];
  return b.map((_, k) =>
    k === 0 || k === 4 ? b[k] + (c[k] - b[k]) * t : Math.max(k < 4 ? 0 : -9, cr(a[k], b[k], c[k], d[k], t)),
  );
}
function paramOfY(yRel) {
  for (let i = 0; i < ROWS.length - 3; i++)
    if (yRel <= ROWS[i][0] && yRel >= ROWS[i + 1][0]) return i + (ROWS[i][0] - yRel) / (ROWS[i][0] - ROWS[i + 1][0]);
  return yRel > 0 ? 0 : ROWS.length - 3;
}
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

export function headShape(name, { rx, ry, rz }) {
  const F = FACES[name],
    ryB = Math.abs(F.chin) / 1.0;
  rx *= F.wide ?? 1;
  ry *= F.tall ?? 1;
  rz *= F.deep ?? 1;
  const E = F.ipd / 2,
    fem = F.female;
  const ring = (p) => {
    const r = rowAt(p),
      yr = r[0];
    const jawK = yr < -0.5 ? 1 + (F.jaw - 1) * sstep(-0.5, -0.75, yr) * (1 - sstep(-0.93, -1, yr)) : 1;
    return { y: yr >= 0 ? yr * ry : yr * ryB, w: r[1] * rx * jawK, zf: r[2] * rz, zb: r[3] * rz, n: r[4], zc: r[5] * rz };
  };
  const relief = (x, y) => {
    const ax = Math.abs(x);
    let d = 0;
    d += -0.0088 * G2(ax - E, y - 0.001, 0.0175, 0.0115) + 0.0042 * G2(ax - E, y, 0.0115, 0.0072);
    d += (fem ? 0.0016 : 0.003) * Math.exp(-Math.pow((y - F.brow - 0.002) / 0.0075, 2)) * (1 - sstep(0.045, 0.068, ax));
    const yTop = 0.01,
      t = Math.max(0, Math.min(1, (yTop - y) / (yTop - F.noseTip)));
    const hRidge =
      y > F.noseTip
        ? (0.0028 + (fem ? 0.0128 : 0.0142) * Math.pow(t, 1.25)) * sstep(yTop + 0.012, yTop - 0.004, y)
        : (fem ? 0.0152 : 0.0166) * Math.exp(-Math.pow((F.noseTip - y) / 0.0058, 2));
    const wRidge = 0.0058 + 0.0034 * t;
    d += hRidge * Math.exp(-(x * x) / (wRidge * wRidge));
    d += 0.003 * G2(x, y - (F.noseTip + 0.0015), 0.0085, 0.0065);
    d += 0.0082 * G2(ax - F.alarHalf * 0.74, y - (F.subnasal + 0.0058), 0.0056, 0.006);
    d += 0.0024 * G2(ax - 0.043, y + 0.017, 0.017, 0.013) + F.cheek * 0.0034 * G2(ax - 0.037, y + 0.041, 0.021, 0.019);
    const ym = F.lipLine,
      up = F.lipTop - ym,
      lo = ym - F.lipBot;
    d += 0.0048 * G2(x, y - ym, 0.027, 0.02);
    d += 0.0021 * G2(x, y - (ym + up * 0.5), F.mouthHalf * 0.78, up / 1.9) + 0.003 * G2(x, y - (ym - lo * 0.47), F.mouthHalf * 0.64, lo / 2.1);
    d += -0.0014 * G2(x, y - ym, F.mouthHalf * 0.98, 0.0016) - 0.0012 * G2(ax - F.mouthHalf - 0.002, y - ym, 0.005, 0.005);
    d += -0.0007 * G2(x, y - (F.subnasal + ym + up) / 2, 0.003, (F.subnasal - ym - up) / 2);
    d += (fem ? 0.0046 : 0.006) * G2(x, y - (F.chin + 0.0145), 0.017, 0.0115) - 0.0017 * G2(x, y - (F.lipBot - 0.0055), 0.016, 0.0048);
    if (fem) d += 0.0018 * G2(x, y - 0.048, 0.034, 0.026);
    return d;
  };
  const point = (p, phi, withRelief = true, out = V()) => {
    const r = ring(p),
      c = Math.cos(phi),
      s = Math.sin(phi),
      ex = 2 / r.n,
      x = r.w * spow(c, ex);
    let z = r.zc + (s >= 0 ? r.zf : r.zb) * spow(s, ex);
    if (withRelief && s > 0) z += relief(x, r.y) * sstep(0.04, 0.5, s) * sstep(-1.0, -0.985, rowAt(p)[0]) * (r.w > 1e-5 ? 1 : 0);
    return out.set(x, r.y, z);
  };
  return { name, F, rx, ry, rz, ryB, E, ring, relief, point, paramOfY };
}

const _tex = new Map();
const _cloth = new Map();

export function resetRealHeadCaches() {
  for (const t of _tex.values()) t?.dispose?.();
  _tex.clear();
  for (const m of _cloth.values()) {
    m?.bumpMap?.dispose?.();
    m?.dispose?.();
  }
  _cloth.clear();
}

function faceTexture(name) {
  let t = _tex.get(name);
  if (!t) {
    t = new THREE.Texture(DATA[name].img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    _tex.set(name, t);
  }
  return t;
}
function skinDetail() {
  let t = _tex.get('#pores');
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'),
      r = lcg(77),
      id = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) {
      const v = 128 + (r() - 0.5) * 46;
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v;
      id.data[i * 4 + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 11);
    _tex.set('#pores', t);
  }
  return t;
}

export function realHead(name, dims, o = {}) {
  const sh = headShape(name, dims),
    { F, E } = sh,
    meta = DATA[name].meta;
  // Optimized ring density (~65% faster startup on laptop/WebGL, visually identical at boutique camera distances)
  const ps = [];
  for (let i = 0; i < ROWS.length - 1; i++) {
    const a = ROWS[i],
      b = ROWS[i + 1],
      face = a[0] <= 0.45 && b[0] >= -1.0,
      dy = Math.abs(a[0] - b[0]) * dims.ry;
    const n = i >= ROWS.length - 3 ? 2 : Math.max(2, Math.ceil(dy / (face ? 0.0024 : 0.007)));
    for (let k = 0; k < n; k++) ps.push(i + k / n);
  }
  ps.push(ROWS.length - 1);
  const NU = o.segments || 132,
    phis = [];
  for (let j = 0; j <= NU; j++) {
    const t = (j / NU) * 2 - 1;
    phis.push(Math.PI / 2 + Math.PI * (0.38 * t + 0.62 * t * t * t));
  }
  const nr = ps.length,
    nc = NU + 1,
    pos = new Float32Array(nr * nc * 3),
    uv = new Float32Array(nr * nc * 2),
    fw = new Float32Array(nr * nc),
    p = V();
  for (let i = 0; i < nr; i++)
    for (let j = 0; j < nc; j++) {
      sh.point(ps[i], phis[j], true, p);
      const k = i * nc + j;
      pos[k * 3] = p.x;
      pos[k * 3 + 1] = p.y;
      pos[k * 3 + 2] = p.z;
      fw[k] = Math.sin(phis[j]);
    }
  const cy = Math.cos(F.yaw),
    sy = Math.sin(F.yaw),
    cp = Math.cos(F.pitch),
    sp = Math.sin(F.pitch);
  const zEye = sh.point(sh.paramOfY(0), Math.acos(Math.pow(E / sh.ring(sh.paramOfY(0)).w, sh.ring(sh.paramOfY(0)).n / 2)), true).z;
  const pose = (x, y, z) => {
    const z0 = z - zEye * 0.35,
      x1 = x * cy + z0 * sy,
      z1 = -x * sy + z0 * cy,
      y2 = y * cp - z1 * sp,
      z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  };
  let zRef = 0;
  {
    const a = pose(-E, 0, zEye),
      b = pose(E, 0, zEye);
    zRef = (a[2] + b[2]) / 2;
  }
  const proj = (x, y, z) => {
    const q = pose(x, y, z),
      k = F.cam / (F.cam - (q[2] - zRef));
    return [q[0] * k, q[1] * k];
  };
  const eL = proj(E, 0, zEye),
    eR = proj(-E, 0, zEye),
    ox = (eL[0] + eR[0]) / 2,
    oy = (eL[1] + eR[1]) / 2,
    ks = F.ipd / Math.hypot(eL[0] - eR[0], eL[1] - eR[1]);
  for (let k = 0; k < nr * nc; k++) {
    const x = pos[k * 3],
      y = pos[k * 3 + 1],
      z = pos[k * 3 + 2];
    if (fw[k] < 0.1) {
      uv[k * 2] = x >= 0 ? 0.992 : 0.008;
      uv[k * 2 + 1] = 0.5;
      continue;
    }
    const q = proj(x, y, z),
      X = (q[0] - ox) * ks,
      Y = (q[1] - oy) * ks;
    uv[k * 2] = Math.max(0.004, Math.min(0.996, (X - meta.x0) / (meta.x1 - meta.x0)));
    uv[k * 2 + 1] = Math.max(0.004, Math.min(0.996, (Y - meta.y0) / (meta.y1 - meta.y0)));
  }
  const idx = [];
  for (let i = 0; i < nr - 1; i++)
    for (let j = 0; j < NU; j++) {
      const a = i * nc + j,
        b = a + 1,
        c = a + nc,
        d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  {
    const nor = geo.attributes.normal,
      a = V(),
      b = V();
    for (let i = 0; i < nr; i++) {
      const k0 = i * nc,
        k1 = i * nc + NU;
      a.fromBufferAttribute(nor, k0);
      b.fromBufferAttribute(nor, k1);
      a.add(b).normalize();
      nor.setXYZ(k0, a.x, a.y, a.z);
      nor.setXYZ(k1, a.x, a.y, a.z);
    }
  }
  const skinMat = new THREE.MeshPhysicalMaterial({
    map: faceTexture(name),
    color: new THREE.Color('#a8a8a8'),
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: faceTexture(name),
    emissiveIntensity: 0.34,
    roughness: 0.5,
    bumpMap: skinDetail(),
    bumpScale: 0.12,
    sheen: 0.35,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#ffb9a0'),
    specularIntensity: 0.55,
  });
  const group = new THREE.Group(),
    m = new THREE.Mesh(geo, skinMat);
  m.castShadow = true;
  m.receiveShadow = false;
  group.add(m);
  const plain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(meta.skin).multiplyScalar(0.93 * 0.66).offsetHSL(-0.008, 0.03, 0),
    emissive: new THREE.Color(meta.skin).multiplyScalar(0.93),
    emissiveIntensity: 0.34,
    roughness: 0.55,
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#ffb9a0'),
  });
  if (o.ears !== false) for (const s of [-1, 1]) group.add(ear(sh, s, plain));
  return { group, shape: sh, skin: meta.skin, skinMat: plain, mesh: m };
}

function ear(sh, s, material) {
  const { ry } = sh,
    H = 0.061,
    Wd = 0.031,
    NA = 24,
    NR = 6,
    pos = [],
    idx = [];
  const outline = (a) => {
    const c = Math.cos(a),
      sn = Math.sin(a),
      top = sn > 0 ? 1 : 0.78 + 0.22 * Math.pow(1 + sn, 1.2);
    return [(Wd / 2) * c * (sn > 0 ? 1 : top) * (1 + 0.12 * sn) - 0.002 * sn, (H / 2) * sn];
  };
  const depth = (r, a) => {
    const rim = 0.0052 * Math.exp(-Math.pow((r - 0.9) / 0.1, 2));
    const bowl = -0.0075 * Math.exp(-Math.pow((r - 0.42) / 0.26, 2)) * (0.55 + 0.45 * Math.max(0, Math.cos(a - 0.4)));
    const anti = 0.0026 * Math.exp(-Math.pow((r - 0.62) / 0.09, 2)) * Math.max(0, Math.cos(a - 1.2));
    return 0.0052 + rim + bowl + anti - 0.004 * (1 - r) * (1 - r);
  };
  for (let i = 0; i <= NR; i++)
    for (let j = 0; j <= NA; j++) {
      const r = i / NR,
        a = (j / NA) * TAU,
        o = outline(a);
      pos.push(o[0] * r, o[1] * r, depth(r, a));
    }
  const front = (NR + 1) * (NA + 1);
  for (let i = 0; i <= NR; i++)
    for (let j = 0; j <= NA; j++) {
      const r = i / NR,
        a = (j / NA) * TAU,
        o = outline(a);
      pos.push(o[0] * r, o[1] * r, r > 0.95 ? depth(r, a) - 0.0012 : 0.001 + 0.0016 * r);
    }
  for (let i = 0; i < NR; i++)
    for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j,
        b = a + 1,
        c = a + NA + 1,
        d = c + 1;
      idx.push(a, c, b, b, c, d);
      idx.push(front + a, front + b, front + c, front + b, front + d, front + c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  const yc = -0.135 * ry,
    pr = sh.paramOfY(yc / ry),
    r = sh.ring(pr),
    zc = -0.11 * sh.rz;
  const cs = Math.max(-1, Math.min(1, zc / (zc >= 0 ? r.zf : r.zb)));
  const phi = Math.asin(spow(cs, r.n / 2));
  const xs = r.w * Math.pow(Math.abs(Math.cos(phi)), 2 / r.n);
  const holder = new THREE.Group();
  holder.position.set(s * (xs - 0.0035), yc, zc);
  holder.rotation.y = s > 0 ? Math.PI / 2 - 0.3 : -(Math.PI / 2 - 0.3);
  holder.rotation.z = s * -0.1;
  if (s < 0) m.scale.x = -1;
  m.rotation.z = s * 0.12;
  m.position.x = s > 0 ? 0.011 : -0.011;
  holder.add(m);
  material.side = THREE.DoubleSide;
  return holder;
}

const lerpTab = (tab, x) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++)
    if (x <= tab[i][0]) {
      const a = tab[i - 1],
        b = tab[i],
        t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * (t * t * (3 - 2 * t));
    }
  return tab[tab.length - 1][1];
};
const HAIRLINE = [
  [0, 0.545],
  [0.45, 0.54],
  [0.8, 0.5],
  [1.0, 0.36],
  [1.14, 0.14],
  [1.24, -0.04],
  [1.36, -0.1],
  [1.46, 0.02],
  [1.56, 0.15],
  [1.8, 0.15],
  [1.98, -0.12],
  [2.3, -0.4],
  [Math.PI, -0.45],
];

export function photoHair(sh, name) {
  const D = DATA[name];
  if (!D || !D.hair) return null;
  const meta = D.meta,
    { ry } = sh,
    group = new THREE.Group(),
    color = sh.F.hairColor;
  const S = (yRel, az, out = V()) =>
    sh.point(sh.paramOfY(Math.max(-0.97, Math.min(0.9995, yRel)) * (yRel < 0 ? ry / sh.ryB : 1)), az + Math.PI / 2, false, out);
  const cen = V(0, 0.12 * ry, 0),
    t1 = V(),
    t2 = V(),
    q = V();
  const N = (yRel, az, out = V()) => {
    const e = 1e-3;
    S(yRel, az + e, t1).sub(S(yRel, az - e, q));
    S(yRel - 0.004, az, t2).sub(S(yRel + 0.004, az, q));
    out.crossVectors(t1, t2).normalize();
    S(yRel, az, q).sub(cen);
    if (out.dot(q) < 0) out.negate();
    if (yRel > 0.985) out.lerp(V(0, 1, 0), (yRel - 0.985) / 0.015).normalize();
    return out;
  };
  const shell = (lift, bottom, azMax, NA, NV) => {
    const pos = [],
      uv = [],
      idx = [],
      p = V(),
      n = V();
    for (let j = 0; j <= NA; j++)
      for (let i = 0; i <= NV; i++) {
        const az = -azMax + (j / NA) * 2 * azMax,
          yb = bottom(az),
          yRel = 1 - (i / NV) * (1 - yb);
        S(yRel, az, p);
        N(yRel, az, n);
        p.addScaledVector(n, lift(yRel, az));
        pos.push(p.x, p.y, p.z);
        uv.push((p.x - meta.x0) / (meta.x1 - meta.x0), (p.y - meta.y0) / (meta.y1 - meta.y0));
      }
    for (let j = 0; j < NA; j++)
      for (let i = 0; i < NV; i++) {
        const a = j * (NV + 1) + i,
          b = a + 1,
          c = a + NV + 1,
          d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const hl = (az) => lerpTab(HAIRLINE, Math.abs(az));
  const under = new THREE.Mesh(
    shell(() => 0.004, (az) => hl(az) + 0.03 + 0.15 * Math.exp(-Math.pow(az / 0.9, 4)), Math.PI, 96, 26),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, bumpMap: skinDetail(), bumpScale: 0.5, side: THREE.DoubleSide }),
  );
  under.castShadow = true;
  group.add(under);
  let tex = _tex.get(`#hair-${name}`);
  if (!tex) {
    tex = new THREE.Texture(D.hair);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    _tex.set(`#hair-${name}`, tex);
  }
  const bottom = (az) =>
    lerpTab(
      [
        [0, 0.03],
        [0.3, 0.0],
        [0.55, -0.07],
        [0.85, -0.16],
        [1.6, -0.16],
      ],
      Math.abs(az),
    );
  const lift = (yRel, az) => 0.0125 + 0.003 * Math.exp(-Math.pow(az / 0.9, 2)) * (yRel < 0.65 ? 1 : 0);
  const front = new THREE.Mesh(
    shell(lift, bottom, 1.5, 96, 44),
    new THREE.MeshStandardMaterial({
      map: tex,
      color: new THREE.Color('#b0b0b0'),
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.3,
      alphaTest: 0.45,
      roughness: 0.5,
      side: THREE.DoubleSide,
    }),
  );
  front.castShadow = true;
  group.add(front);
  return group;
}

export function realHair() {
  return new THREE.Group();
}

function weaveTex() {
  let t = _tex.get('#weave');
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'),
      r = lcg(55),
      id = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4,
          v = 128 + 26 * Math.sin(x * 1.57) * Math.sin(y * 1.57) + (r() - 0.5) * 26;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
        id.data[i + 3] = 255;
      }
    g.putImageData(id, 0, 0);
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(26, 26);
    _tex.set('#weave', t);
  }
  return t;
}

export function clothMaterial(color, o = {}) {
  const key = color + '|' + (o.rough ?? 0.78) + '|' + (o.rep ?? 26);
  let m = _cloth.get(key);
  if (!m) {
    const c = new THREE.Color(color),
      t = weaveTex().clone();
    t.repeat.set(o.rep ?? 26, o.rep ?? 26);
    t.needsUpdate = true;
    m = new THREE.MeshPhysicalMaterial({
      color: c,
      roughness: o.rough ?? 0.78,
      side: THREE.DoubleSide,
      bumpMap: t,
      bumpScale: o.bump ?? 0.35,
      sheen: 0.7,
      sheenRoughness: 0.5,
      sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.45),
    });
    _cloth.set(key, m);
  }
  return m;
}

const HOOD_EDGE = [
  [0, 0.705],
  [0.3, 0.665],
  [0.6, 0.53],
  [0.85, 0.36],
  [1.05, 0.14],
  [1.18, -0.02],
  [1.27, -0.15],
  [1.29, -0.6],
  [1.3, -1.0],
  [Math.PI, -1.0],
];
const LOWER_EDGE = [
  [0, -1.0],
  [0.25, -0.975],
  [0.55, -0.905],
  [0.8, -0.79],
  [1.0, -0.63],
  [1.18, -0.41],
  [1.27, -0.15],
  [1.3, -0.05],
];
const INNER_EDGE = [
  [0, 0.625],
  [0.3, 0.59],
  [0.55, 0.5],
  [0.72, 0.43],
  [0.82, 0.4],
];

export function realHood(sh, o = {}) {
  const { ry, ryB } = sh,
    group = new THREE.Group(),
    material = o.material || clothMaterial('#d49aac');
  const S = (yRel, az, out = V()) => sh.point(sh.paramOfY(Math.max(-1, Math.min(0.9995, yRel))), az + Math.PI / 2, false, out);
  const cen = V(0, 0.12 * ry, 0),
    t1 = V(),
    t2 = V(),
    q = V();
  const N = (yRel, az, out = V()) => {
    const e = 1e-3,
      y1 = Math.min(0.995, yRel + 0.004),
      y0 = Math.max(-0.995, yRel - 0.004);
    S(yRel, az + e, t1).sub(S(yRel, az - e, q));
    S(y0, az, t2).sub(S(y1, az, q));
    out.crossVectors(t1, t2).normalize();
    S(yRel, az, q).sub(cen);
    if (out.dot(q) < 0) out.negate();
    if (yRel > 0.985) out.lerp(V(0, 1, 0), (yRel - 0.985) / 0.015).normalize();
    return out;
  };
  const edgeY = (az) => lerpTab(HOOD_EDGE, Math.abs(az)),
    lowY = (az) => lerpTab(LOWER_EDGE, Math.abs(az));
  const liftAt = (yRel, az, e) => {
    const a = Math.abs(az),
      front = Math.exp(-Math.pow(a / 0.8, 2)),
      back = Math.exp(-Math.pow((Math.PI - a) / 1.0, 2));
    const awn = front * Math.exp(-Math.pow(e / 0.2, 2)) * 0.01;
    const bun = back * Math.exp(-Math.pow((yRel + 0.12) / 0.42, 2)) * 0.017;
    const top = Math.exp(-Math.pow((yRel - 0.85) / 0.45, 2)) * 0.0055;
    const fold = 0.0012 * Math.sin(az * 9 + yRel * 6) * sstep(0.05, 0.3, e) + 0.0003 * Math.sin(az * 23 - yRel * 13);
    return 0.0058 + awn + bun + top + fold - 0.0028 * Math.exp(-Math.pow(e / 0.06, 2)) * (1 - front);
  };
  const grid = (cols, rows, at) => {
    const pos = [],
      idx = [];
    for (let j = 0; j <= cols; j++)
      for (let i = 0; i <= rows; i++) {
        const p = at(j / cols, i / rows);
        pos.push(p.x, p.y, p.z);
      }
    for (let j = 0; j < cols; j++)
      for (let i = 0; i < rows; i++) {
        const a = j * (rows + 1) + i,
          b = a + 1,
          c = a + rows + 1,
          d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const add = (geo, mat = material, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const p = V(),
    n = V();
  const hoodPt = (az, yRel, e) => {
    S(yRel, az, p);
    N(yRel, az, n);
    p.addScaledVector(n, liftAt(yRel, az, e));
    if (yRel < -0.9) {
      const k = sstep(-0.9, -1, yRel);
      p.x *= 1 - 0.08 * k;
      p.z = p.z * (1 - 0.1 * k) - 0.004 * k;
    }
    return p.clone();
  };
  const NA = 112,
    NV = 36;
  const geo = grid(NA, NV, (u, v) => {
    const az = -Math.PI + u * TAU,
      ye = edgeY(az),
      yRel = ye + (1 - ye) * (1 - Math.pow(1 - v, 1.35));
    return hoodPt(az, yRel, yRel - ye);
  });
  {
    const nor = geo.attributes.normal,
      a = V(),
      b = V();
    for (let i = 0; i <= NV; i++) {
      const k0 = i,
        k1 = NA * (NV + 1) + i;
      a.fromBufferAttribute(nor, k0);
      b.fromBufferAttribute(nor, k1);
      a.add(b).normalize();
      nor.setXYZ(k0, a.x, a.y, a.z);
      nor.setXYZ(k1, a.x, a.y, a.z);
    }
  }
  add(geo);
  const AW = 1.3;
  const lowPt = (az, t) => {
    const yl = lowY(az),
      yRel = -1 + (yl + 1) * t;
    S(yRel, az, p);
    N(yRel, az, n);
    p.addScaledVector(n, 0.0034 + 0.0022 * (1 - t) + 0.0006 * Math.sin(az * 14 + t * 5));
    return p.clone();
  };
  add(grid(56, 10, (u, v) => lowPt(-AW + u * 2 * AW, v)));
  const nz = o.neckZ ?? -0.012,
    nR = o.neckR ?? 0.062,
    yb = -ryB - 0.034;
  add(
    grid(56, 6, (u, v) => {
      const az = -1.5 + u * 3.0,
        a = lowPt(Math.max(-AW, Math.min(AW, az)), 0);
      const b = V(nR * Math.sin(az * 1.05), yb, nz + nR * 1.06 * Math.cos(az * 1.05)),
        k = v * v * (3 - 2 * v);
      return V(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * v, a.z + (b.z - a.z) * k + 0.004 * Math.sin(v * Math.PI));
    }),
  );
  {
    const pts = [],
      A = 1.27,
      K = 28;
    for (let i = 0; i <= K; i++) pts.push(lowPt(-A * (i / K), 1));
    for (let i = 1; i <= 2 * K; i++) {
      const az = -A + 2 * A * (i / (2 * K));
      pts.push(hoodPt(az, edgeY(az), 0));
    }
    for (let i = 1; i <= K; i++) pts.push(lowPt(A * (1 - i / K), 1));
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    add(new THREE.TubeGeometry(curve, 140, 0.0013, 6, true));
  }
  if (o.inner !== null)
    add(
      grid(40, 8, (u, v) => {
        const az = -0.82 + u * 1.64,
          y0 = lerpTab(INNER_EDGE, Math.abs(az)),
          y1 = Math.min(0.97, edgeY(az) + 0.3);
        const yRel = y0 + (y1 - y0) * v;
        S(yRel, az, p);
        N(yRel, az, n);
        p.addScaledVector(n, 0.0042 + 0.0008 * v);
        return p.clone();
      }),
      clothMaterial(o.inner || '#2a2226', { rough: 0.9, bump: 0.2 }),
      false,
    );
  return group;
}

export function headScale(n) {
  const F = FACES[n];
  return F ? 1 / Math.sqrt((F.wide ?? 1) * (F.tall ?? 1)) : 1;
}
