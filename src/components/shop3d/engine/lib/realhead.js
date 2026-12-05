// lib/realhead.js — Studio-grade sculpted photo-textured heads for Shah and Aisyah.
// Upgraded: exact metric facial landmarks, smooth studio PBR skin matching neck/ears,
// two-pass feathered photoHair with zero crown poke-out, and graceful tailored bawal tudung.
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
    noseTip: -0.0301,
    subnasal: -0.0376,
    alarHalf: 0.0163,
    lipTop: -0.0544,
    lipLine: -0.0628,
    lipBot: -0.0731,
    mouthHalf: 0.0248,
    chin: -0.1076,
    brow: 0.0185,
    jaw: 0.94,
    cheek: 0,
    hairColor: '#1a1513',
    wide: 0.87,
    tall: 0.84,
    deep: 0.92,
    photoHair: true,
  },
  aisyah: {
    female: true,
    cam: 0.65,
    yaw: 0,
    pitch: 0,
    ipd: 0.061,
    noseTip: -0.0378,
    subnasal: -0.0469,
    alarHalf: 0.0158,
    lipTop: -0.063,
    lipLine: -0.0709,
    lipBot: -0.0802,
    mouthHalf: 0.0212,
    chin: -0.104,
    brow: 0.0225,
    jaw: 0.9,
    cheek: 1.0,
    hairColor: '#181210',
    wide: 0.92,
    tall: 0.9,
    deep: 0.94,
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
    // Gentle eye sockets + lids
    d += -(fem ? 0.0072 : 0.0082) * G2(ax - E, y - 0.001, 0.0175, 0.0115) + 0.0038 * G2(ax - E, y, 0.0115, 0.0072);
    // Subtle brow ridge
    d += (fem ? 0.0014 : 0.0028) * Math.exp(-Math.pow((y - F.brow - 0.002) / 0.008, 2)) * (1 - sstep(0.045, 0.068, ax));
    // Softly sculpted nose bridge & rounded tip (wider soft bridge avoids harsh specular stripe on female nose)
    const yTop = 0.008,
      t = Math.max(0, Math.min(1, (yTop - y) / (yTop - F.noseTip)));
    const hRidge =
      y > F.noseTip
        ? (0.0024 + (fem ? 0.0112 : 0.0136) * Math.pow(t, 1.3)) * sstep(yTop + 0.012, yTop - 0.004, y)
        : (fem ? 0.0132 : 0.0158) * Math.exp(-Math.pow((F.noseTip - y) / 0.0062, 2));
    const wRidge = (fem ? 0.0074 : 0.006) + 0.0038 * t;
    d += hRidge * Math.exp(-(x * x) / (wRidge * wRidge));
    d += (fem ? 0.0028 : 0.003) * G2(x, y - (F.noseTip + 0.0015), 0.0092, 0.0068);
    d += (fem ? 0.0072 : 0.008) * G2(ax - F.alarHalf * 0.74, y - (F.subnasal + 0.0058), 0.006, 0.0062);
    // Cheekbone & warm smiling apple cheeks
    d += 0.0024 * G2(ax - 0.043, y + 0.017, 0.018, 0.014) + F.cheek * 0.0036 * G2(ax - 0.036, y + 0.039, 0.022, 0.02);
    // Natural mouth barrel & gentle lips (subtler lip-line crease on Aisyah's open smile)
    const ym = F.lipLine,
      up = F.lipTop - ym,
      lo = ym - F.lipBot;
    d += 0.0046 * G2(x, y - ym, 0.028, 0.021);
    d +=
      (fem ? 0.0018 : 0.0021) * G2(x, y - (ym + up * 0.5), F.mouthHalf * 0.8, Math.max(0.003, up / 1.9)) +
      (fem ? 0.0026 : 0.003) * G2(x, y - (ym - lo * 0.47), F.mouthHalf * 0.68, Math.max(0.003, lo / 2.1));
    d += -(fem ? 0.001 : 0.0013) * G2(x, y - ym, F.mouthHalf * 0.96, 0.0018) - 0.001 * G2(ax - F.mouthHalf - 0.002, y - ym, 0.0055, 0.0055);
    d += -0.0006 * G2(x, y - (F.subnasal + ym + up) / 2, 0.0032, Math.max(0.003, (F.subnasal - ym - up) / 2));
    // Soft chin pad & labiomental fold
    d += (fem ? 0.0042 : 0.0058) * G2(x, y - (F.chin + 0.015), 0.0175, 0.012) - (fem ? 0.0012 : 0.0016) * G2(x, y - (F.lipBot - 0.0055), 0.016, 0.005);
    if (fem) d += 0.0018 * G2(x, y - 0.048, 0.035, 0.026);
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
    t.anisotropy = 16;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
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
      const v = 128 + (r() - 0.5) * 32;
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v;
      id.data[i * 4 + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 12);
    _tex.set('#pores', t);
  }
  return t;
}

export function realHead(name, dims, o = {}) {
  const sh = headShape(name, dims),
    { F, E } = sh,
    meta = DATA[name].meta;
  // High-resolution smooth portrait rings (silky facial relief on laptop WebGL)
  const ps = [];
  for (let i = 0; i < ROWS.length - 1; i++) {
    const a = ROWS[i],
      b = ROWS[i + 1],
      face = a[0] <= 0.48 && b[0] >= -1.0,
      dy = Math.abs(a[0] - b[0]) * dims.ry;
    const n = i >= ROWS.length - 3 ? 2 : Math.max(2, Math.ceil(dy / (face ? 0.002 : 0.006)));
    for (let k = 0; k < n; k++) ps.push(i + k / n);
  }
  ps.push(ROWS.length - 1);
  const NU = o.segments || 156,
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
  const toUV = (x, y, z) => {
    const q = proj(x, y, z),
      X = (q[0] - ox) * ks,
      Y = (q[1] - oy) * ks;
    return [
      Math.max(0.004, Math.min(0.996, (X - meta.x0) / (meta.x1 - meta.x0))),
      Math.max(0.004, Math.min(0.996, (Y - meta.y0) / (meta.y1 - meta.y0))),
    ];
  };
  // Expose exact face projection on shape so photoHair aligns millimeter-perfectly!
  sh.toUV = toUV;

  for (let k = 0; k < nr * nc; k++) {
    const x = pos[k * 3],
      y = pos[k * 3 + 1],
      z = pos[k * 3 + 2];
    if (fw[k] < 0.1) {
      uv[k * 2] = x >= 0 ? 0.992 : 0.008;
      uv[k * 2 + 1] = 0.5;
      continue;
    }
    const [u, v] = toUV(x, y, z);
    uv[k * 2] = u;
    uv[k * 2 + 1] = v;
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
  // Rich natural studio portrait PBR skin (resists ACESFilmic chalky washout, matches neck/ears)
  const DIFF_R = 0.68,
    DIFF_G = 0.64,
    DIFF_B = 0.61;
  const EMISSIVE_K = 0.24;
  const skinMat = new THREE.MeshPhysicalMaterial({
    map: faceTexture(name),
    color: new THREE.Color(DIFF_R, DIFF_G, DIFF_B),
    emissive: new THREE.Color('#fff6ef'),
    emissiveMap: faceTexture(name),
    emissiveIntensity: EMISSIVE_K,
    roughness: 0.62,
    bumpMap: skinDetail(),
    bumpScale: 0.022,
    sheen: 0.24,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#ffbfa6'),
    specularIntensity: 0.22,
  });
  const group = new THREE.Group(),
    m = new THREE.Mesh(geo, skinMat);
  m.castShadow = true;
  m.receiveShadow = false;
  group.add(m);
  // Exact lighting-matched plain skin material for neck, ears & arms (zero tone seam!)
  const baseSkinCol = new THREE.Color(meta.skin);
  const plain = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(baseSkinCol.r * DIFF_R, baseSkinCol.g * DIFF_G, baseSkinCol.b * DIFF_B),
    emissive: baseSkinCol.clone().multiply(new THREE.Color('#fff6ef')),
    emissiveIntensity: EMISSIVE_K,
    roughness: 0.62,
    sheen: 0.24,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#ffbfa6'),
    specularIntensity: 0.22,
  });
  if (o.ears !== false) {
    const earMat = plain.clone();
    earMat.side = THREE.DoubleSide;
    earMat.color.multiplyScalar(0.95);
    earMat.emissive.multiplyScalar(0.95);
    for (const s of [-1, 1]) group.add(ear(sh, s, earMat));
  }
  return { group, shape: sh, skin: meta.skin, skinMat: plain, mesh: m };
}

function ear(sh, s, material) {
  const { ry } = sh,
    H = 0.058,
    Wd = 0.028,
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
    const rim = 0.0048 * Math.exp(-Math.pow((r - 0.9) / 0.1, 2));
    const bowl = -0.007 * Math.exp(-Math.pow((r - 0.42) / 0.26, 2)) * (0.55 + 0.45 * Math.max(0, Math.cos(a - 0.4)));
    const anti = 0.0024 * Math.exp(-Math.pow((r - 0.62) / 0.09, 2)) * Math.max(0, Math.cos(a - 1.2));
    return 0.0048 + rim + bowl + anti - 0.0038 * (1 - r) * (1 - r);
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
      pos.push(o[0] * r, o[1] * r, r > 0.95 ? depth(r, a) - 0.0012 : 0.001 + 0.0015 * r);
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
  const yc = -0.145 * ry,
    pr = sh.paramOfY(yc / ry),
    r = sh.ring(pr),
    zc = -0.13 * sh.rz;
  const cs = Math.max(-1, Math.min(1, zc / (zc >= 0 ? r.zf : r.zb)));
  const phi = Math.asin(spow(cs, r.n / 2));
  const xs = r.w * Math.pow(Math.abs(Math.cos(phi)), 2 / r.n);
  const holder = new THREE.Group();
  // Tucked cleanly against head so ears look natural (not flaring flaps) from front & 3/4 views
  holder.position.set(s * (xs - 0.0052), yc, zc);
  holder.rotation.y = s > 0 ? Math.PI / 2 - 0.16 : -(Math.PI / 2 - 0.16);
  holder.rotation.z = s * -0.08;
  if (s < 0) m.scale.x = -1;
  m.rotation.z = s * 0.1;
  m.position.x = s > 0 ? 0.0082 : -0.0082;
  holder.add(m);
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
  [0, 0.54],
  [0.45, 0.52],
  [0.8, 0.44],
  [1.0, 0.28],
  [1.14, 0.04],
  [1.26, -0.09],
  [1.4, -0.1],
  [1.52, 0.03],
  [1.64, 0.08],
  [1.82, 0.04],
  [2.02, -0.15],
  [2.32, -0.4],
  [Math.PI, -0.44],
];

function hairStrandTex() {
  let t = _tex.get('#hair-strands');
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'),
      r = lcg(91);
    g.fillStyle = '#231b18';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = r() * 256,
        shade = 24 + Math.floor(r() * 34);
      g.strokeStyle = `rgb(${shade + 8},${shade + 2},${shade})`;
      g.lineWidth = 0.8 + r() * 1.4;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 14, 85, x + (r() - 0.5) * 14, 170, x + (r() - 0.5) * 8, 256);
      g.stroke();
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    _tex.set('#hair-strands', t);
  }
  return t;
}

export function photoHair(sh, name) {
  const D = DATA[name];
  if (!D || !D.hair) return null;
  const meta = D.meta,
    { ry } = sh,
    group = new THREE.Group();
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
  const shell = (lift, bottom, azMax, NA, NV, useProj = false) => {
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
        if (useProj && sh.toUV) {
          const [u, v] = sh.toUV(p.x, p.y, p.z);
          uv.push(u, v);
        } else {
          uv.push((az + Math.PI) / TAU, (1 - yRel) * 0.85);
        }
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
  // Full back/crown/side scalp hair shell: ALWAYS >= +3.8mm outside skull (zero bald patch from 3/4 or top!),
  // smoothly matches Shah's real dark espresso hair tone and blends seamlessly into front photo bangs!
  const hl = (az) => lerpTab(HAIRLINE, Math.abs(az));
  const underLift = (yRel, az) => {
    const a = Math.abs(az);
    const back = sstep(0.85, 1.85, a);
    const crown = sstep(0.55, 0.98, yRel);
    return 0.0038 + 0.0062 * back + 0.002 * crown * back;
  };
  const strandTex = hairStrandTex();
  const underMat = new THREE.MeshPhysicalMaterial({
    map: strandTex,
    color: new THREE.Color('#8e847e'),
    emissive: new THREE.Color('#221b18'),
    emissiveMap: strandTex,
    emissiveIntensity: 0.24,
    roughness: 0.56,
    sheen: 0.22,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color('#44352d'),
    bumpMap: strandTex,
    bumpScale: 0.05,
    side: THREE.DoubleSide,
  });
  const under = new THREE.Mesh(
    shell(underLift, (az) => hl(az) + 0.015 + 0.15 * Math.exp(-Math.pow(az / 0.78, 4)), Math.PI, 120, 34, false),
    underMat,
  );
  under.castShadow = true;
  group.add(under);

  let tex = _tex.get(`#hair-${name}`);
  if (!tex) {
    tex = new THREE.Texture(D.hair);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    _tex.set(`#hair-${name}`, tex);
  }
  const bottom = (az) =>
    lerpTab(
      [
        [0, 0.02],
        [0.32, -0.01],
        [0.58, -0.08],
        [0.88, -0.15],
        [1.26, -0.14],
      ],
      Math.abs(az),
    );
  // Smoothly tuck both outer side edges and the top crown edge into the 3D scalp shell so front photo bangs
  // flow organically into the side/back/crown hair volume with ZERO horizontal or vertical seam!
  const liftCore = (yRel, az) => {
    const a = Math.abs(az);
    const front = Math.exp(-Math.pow(a / 0.88, 2));
    const sideTuck = sstep(0.84, 1.16, a);
    const crownTuck = sstep(0.76, 0.98, yRel);
    const uLift = underLift(yRel, az);
    const frontLift = uLift + (0.0046 + 0.0028 * front) * (1 - 0.78 * crownTuck);
    return frontLift * (1 - sideTuck) + (uLift - 0.0018) * sideTuck;
  };
  const liftFringe = (yRel, az) => liftCore(yRel, az) + 0.00045 * (1 - sstep(0.84, 1.12, Math.abs(az)));

  // Two-pass soft feathered photoHair (confined to azMax=1.24 so sides never stretch!)
  // 1) Solid depth-writing inner core (crisp shadows, zero depth-sorting artifacts)
  const frontCore = new THREE.Mesh(
    shell(liftCore, bottom, 1.24, 112, 48, true),
    new THREE.MeshPhysicalMaterial({
      map: tex,
      color: new THREE.Color('#c0c0c0'),
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.20,
      alphaTest: 0.62,
      roughness: 0.54,
      sheen: 0.24,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color('#4a3930'),
      side: THREE.DoubleSide,
    }),
  );
  frontCore.castShadow = true;
  group.add(frontCore);

  // 2) Feathered alpha-blended outer fringe (silky anti-aliased bangs & sideburns on forehead!)
  const frontFringe = new THREE.Mesh(
    shell(liftFringe, bottom, 1.24, 112, 48, true),
    new THREE.MeshPhysicalMaterial({
      map: tex,
      color: new THREE.Color('#c0c0c0'),
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.22,
      transparent: true,
      alphaTest: 0.03,
      depthWrite: false,
      roughness: 0.48,
      sheen: 0.32,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color('#5a463c'),
      side: THREE.DoubleSide,
    }),
  );
  frontFringe.castShadow = false;
  frontFringe.renderOrder = 2;
  group.add(frontFringe);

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
          v = 128 + 20 * Math.sin(x * 1.57) * Math.sin(y * 1.57) + (r() - 0.5) * 20;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
        id.data[i + 3] = 255;
      }
    g.putImageData(id, 0, 0);
    t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 28);
    _tex.set('#weave', t);
  }
  return t;
}

export function clothMaterial(color, o = {}) {
  const key = color + '|' + (o.rough ?? 0.78) + '|' + (o.rep ?? 28) + '|' + (o.bump ?? 0.16);
  let m = _cloth.get(key);
  if (!m) {
    const c = new THREE.Color(color),
      t = weaveTex().clone();
    t.repeat.set(o.rep ?? 28, o.rep ?? 28);
    t.needsUpdate = true;
    m = new THREE.MeshPhysicalMaterial({
      color: c,
      roughness: o.rough ?? 0.78,
      side: THREE.DoubleSide,
      bumpMap: t,
      bumpScale: o.bump ?? 0.16,
      sheen: 0.65,
      sheenRoughness: 0.52,
      sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.42),
    });
    _cloth.set(key, m);
  }
  return m;
}

// Photo-true Malaysian bawal face opening (calibrated to Aisyah's actual forehead arch & snug cheek frame)
const HOOD_EDGE = [
  [0, 0.595],
  [0.28, 0.562],
  [0.54, 0.455],
  [0.78, 0.295],
  [0.98, 0.095],
  [1.1, -0.06],
  [1.18, -0.18],
  [1.22, -0.6],
  [1.24, -1.0],
  [Math.PI, -1.0],
];
const LOWER_EDGE = [
  [0, -0.97],
  [0.26, -0.938],
  [0.54, -0.855],
  [0.78, -0.72],
  [0.98, -0.535],
  [1.11, -0.33],
  [1.18, -0.18],
  [1.22, -0.07],
];

export function realHood(sh, o = {}) {
  const { ry, ryB } = sh,
    group = new THREE.Group(),
    material = o.material || clothMaterial('#d49aac');
  // Include subtle facial relief on S so inner cap & bawal hem NEVER Z-intersect the forehead/cheeks!
  const S = (yRel, az, out = V(), withRelief = false) =>
    sh.point(sh.paramOfY(Math.max(-1, Math.min(0.9995, yRel))), az + Math.PI / 2, withRelief, out);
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
      front = Math.exp(-Math.pow(a / 0.68, 2)),
      back = Math.exp(-Math.pow((Math.PI - a) / 1.0, 2));
    // Soft tailored Malaysian bawal awning peak at center forehead (sleek & natural from 3/4 view!)
    const awn = front * Math.exp(-Math.pow(e / 0.22, 2)) * 0.0082;
    const bun = back * Math.exp(-Math.pow((yRel + 0.12) / 0.42, 2)) * 0.017;
    const top = Math.exp(-Math.pow((yRel - 0.85) / 0.45, 2)) * 0.0055;
    const fold =
      (0.001 * Math.sin(az * 8 + yRel * 5) + 0.00025 * Math.sin(az * 19 - yRel * 11)) * sstep(0.08, 0.34, e);
    return 0.0062 + awn + bun + top + fold - 0.0016 * Math.exp(-Math.pow(e / 0.07, 2)) * (1 - front);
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
    S(yRel, az, p, false);
    N(yRel, az, n);
    p.addScaledVector(n, liftAt(yRel, az, e));
    if (yRel < -0.9) {
      const k = sstep(-0.9, -1, yRel);
      p.x *= 1 - 0.08 * k;
      p.z = p.z * (1 - 0.1 * k) - 0.004 * k;
    }
    return p.clone();
  };
  const NA = 144,
    NV = 44;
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
  const AW = 1.22;
  const lowPt = (az, t) => {
    const yl = lowY(az),
      yRel = -1 + (yl + 1) * t;
    S(yRel, az, p, false);
    N(yRel, az, n);
    // Smooth hem under chin (fold fades out smoothly at the chin rim t=1)
    const fold = 0.00045 * Math.sin(az * 12 + t * 4) * (1 - sstep(0.65, 1.0, t));
    p.addScaledVector(n, 0.0042 + 0.002 * (1 - t) + fold);
    return p.clone();
  };
  add(grid(72, 12, (u, v) => lowPt(-AW + u * 2 * AW, v)));
  const nz = o.neckZ ?? -0.012,
    nR = o.neckR ?? 0.062,
    yb = -ryB - 0.034;
  add(
    grid(64, 8, (u, v) => {
      const az = -1.5 + u * 3.0,
        a = lowPt(Math.max(-AW, Math.min(AW, az)), 0);
      const b = V(nR * Math.sin(az * 1.05), yb, nz + nR * 1.06 * Math.cos(az * 1.05)),
        k = v * v * (3 - 2 * v);
      return V(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * v, a.z + (b.z - a.z) * k + 0.004 * Math.sin(v * Math.PI));
    }),
  );
  // Smooth continuous closed rim around face oval (no chin double-bump pinch!)
  {
    const pts = [],
      A = 1.18,
      K = 36;
    // Lower chin & cheek arc from +A -> 0 -> -A
    for (let i = 0; i < 2 * K; i++) {
      const az = A - 2 * A * (i / (2 * K));
      pts.push(lowPt(az, 1));
    }
    // Upper temple & bawal awning arc from -A -> 0 -> +A (exclusive of duplicate +A)
    for (let i = 0; i < 2 * K; i++) {
      const az = -A + 2 * A * (i / (2 * K));
      pts.push(hoodPt(az, edgeY(az), 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    add(new THREE.TubeGeometry(curve, 180, 0.0011, 8, true));
  }
  // Razor-smooth subtle inner anak tudung (pure smooth cosine arch tucked neatly inside bawal opening, zero bumps!)
  if (o.inner !== null)
    add(
      grid(160, 14, (u, v) => {
        const az = -0.86 + u * 1.72,
          ye = edgeY(az),
          peek = 0.032 * Math.pow(Math.max(0, Math.cos((az / 0.86) * (Math.PI / 2))), 1.35),
          y0 = ye - peek,
          y1 = Math.min(0.95, ye + 0.24);
        const yRel = y0 + (y1 - y0) * v;
        S(yRel, az, p, false);
        N(yRel, az, n);
        p.addScaledVector(n, 0.0048 + 0.0016 * v);
        return p.clone();
      }),
      clothMaterial(o.inner || '#2a2226', { rough: 0.88, bump: 0.08 }),
      false,
    );
  return group;
}

export function headScale(n) {
  const F = FACES[n];
  return F ? 1 / Math.sqrt((F.wide ?? 1) * (F.tall ?? 1)) : 1;
}
