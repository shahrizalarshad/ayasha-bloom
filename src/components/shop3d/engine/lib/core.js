// lib/core.js — Runtime-safe Three.js core for /shop in Next.js (no top-level await, full disposal, live resize).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };

export let W = 1600;
export let H = 1000;
export let renderer = null;
export let scene = null;
export let camera = null;

// Brand palette (Storybook Brick Garden)
export const PLUM = '#881D4E', PLUM_DARK = '#611237', PLUM_LIGHT = '#9A245A';
export const PETAL = '#EA8FB0', BLUSH = '#F7C0D4', GOLD = '#E5B74B', CREAM = '#FBF5EE', INK = '#2A1520';

export let FONT_SERIF = '"Cormorant Garamond", Georgia, serif';
export let FONT_SANS = '"Jost", system-ui, -apple-system, sans-serif';
export let FONT_LOGO = 'Georgia, serif';

export const ASSETS = {
  logoMark: null,
  logoBadge: null,
  wordmark: null,
  wordmarkLight: null,
  mascot: null,
  products: [],
};

const PRODUCT_FILES = [
  'thumbelina-bouquet',
  'wild-flower-bouquet',
  'wild-flower-box',
  'rose-bouquet',
  'pink-bouquet',
  'flower-bouquet',
  'petite-flower-box',
];

let _assetsPromise = null;
let _defaultEnvRT = null;

function loadImage(url) {
  return new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => {
      console.warn('shop3d asset failed:', url);
      res(null);
    };
    im.src = url;
  });
}

export async function preloadCoreAssets() {
  if (typeof window === 'undefined') return;
  if (!_assetsPromise) {
    _assetsPromise = (async () => {
      // Resolve exact next/font CSS variable families for crisp Canvas2D text
      try {
        const cs = getComputedStyle(document.documentElement);
        const jost = cs.getPropertyValue('--font-jost').trim();
        const cormorant = cs.getPropertyValue('--font-cormorant').trim();
        if (jost) FONT_SANS = `${jost}, "Jost", system-ui, sans-serif`;
        if (cormorant) FONT_SERIF = `${cormorant}, "Cormorant Garamond", Georgia, serif`;
        if (document.fonts?.ready) {
          await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
        }
      } catch {
        // Fallback fonts already configured
      }

      const [logoMark, logoBadge, wordmark, wordmarkLight, mascot, ...productImgs] = await Promise.all([
        loadImage('/brand/logo-mark.svg'),
        loadImage('/brand/logo-badge.svg'),
        loadImage('/shop3d/brand/logo-wordmark.png'),
        loadImage('/shop3d/brand/logo-wordmark-light.png'),
        loadImage('/brand/mascot-seal.png'),
        ...PRODUCT_FILES.map((f) => loadImage(`/shop3d/products/${f}.jpg`)),
      ]);

      ASSETS.logoMark = logoMark;
      ASSETS.logoBadge = logoBadge;
      ASSETS.wordmark = wordmark;
      ASSETS.wordmarkLight = wordmarkLight;
      ASSETS.mascot = mascot;
      ASSETS.products = productImgs
        .map((img, i) => ({ img, name: PRODUCT_FILES[i] }))
        .filter((p) => p.img);
    })();
  }
  await _assetsPromise;
}

const _beforeShot = [];
export const onBeforeShot = (fn) => {
  if (!_beforeShot.includes(fn)) _beforeShot.push(fn);
};
export function runBeforeHooks(cam = camera) {
  for (const fn of _beforeShot) fn(cam, 'live', null);
}

let _renderFrame = () => {
  if (!renderer || !scene || !camera) return;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  renderOverlay();
};
export const setRenderFrame = (fn) => {
  _renderFrame = fn;
};
export const renderFrame = () => {
  if (!renderer || !scene || !camera) return;
  camera.layers.set(0);
  _renderFrame();
};

export function initCore(container, { maxDpr = 2 } = {}) {
  const rect = container.getBoundingClientRect();
  W = Math.max(320, Math.round(rect.width || window.innerWidth));
  H = Math.max(240, Math.round(rect.height || window.innerHeight));

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  _defaultEnvRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = _defaultEnvRT.texture;
  envScene.dispose();
  pmrem.dispose();

  camera = new THREE.PerspectiveCamera(56, W / H, 0.25, 340);
  reseed(11);

  return { renderer, scene, camera };
}

export function resizeCore(width, height, maxDpr = 2) {
  if (!renderer || !camera) return;
  W = Math.max(320, Math.round(width));
  H = Math.max(240, Math.round(height));
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}

export function disposeCore() {
  _beforeShot.length = 0;
  _renderFrame = () => {
    if (!renderer || !scene || !camera) return;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    renderOverlay();
  };
  if (scene) {
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        if (!m) continue;
        for (const key of [
          'map',
          'emissiveMap',
          'bumpMap',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'alphaMap',
          'aoMap',
        ]) {
          if (m[key] && typeof m[key].dispose === 'function') m[key].dispose();
        }
        if (typeof m.dispose === 'function') m.dispose();
      }
    });
    scene.clear();
  }
  if (_defaultEnvRT) {
    _defaultEnvRT.dispose();
    _defaultEnvRT = null;
  }
  if (renderer) {
    renderer.dispose();
    if (renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  }
  renderer = null;
  scene = null;
  camera = null;
}

// ---------------- helpers ----------------
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
export const glow = (color, i = 3) => new THREE.MeshStandardMaterial({ color: '#fff', emissive: color, emissiveIntensity: i });
export function mesh(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  (parent || scene).add(m);
  return m;
}
export const box = (w, h, d, m, x, y, z, parent, r = 0) =>
  mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
export const cyl = (rt, rb, h, m, x, y, z, parent, seg = 20) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent);
export const sph = (r, m, x, y, z, parent, seg = 16) =>
  mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), m, x, y, z, parent);
export const group = (x = 0, y = 0, z = 0, ry = 0, parent = scene) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  (parent || scene).add(g);
  return g;
};
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
export const texMat = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, ...o });
let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = (n) => {
  seed = n;
};
export const shade = (hex, f) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, f);
  return '#' + c.getHexString();
};
export function skyTex(top, bottom) {
  return canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

export function root(o = {}) {
  const g = new THREE.Group();
  g.position.set(o.x || 0, o.y || 0, o.z || 0);
  g.rotation.y = o.ry || 0;
  if (o.s && o.s !== 1) g.scale.setScalar(o.s);
  (o.parent || scene).add(g);
  return g;
}

export function textTex(
  lines,
  {
    w = 1024,
    h = 256,
    bg = CREAM,
    color = INK,
    font = FONT_SANS,
    weight = 600,
    italic = false,
    pad = 0.14,
    radius = 0,
    border = null,
    borderW = 8,
    lineGap = 0.22,
    spacing = 0,
    align = 'center',
  } = {},
) {
  const L = (Array.isArray(lines) ? lines : [lines]).map((l) => (typeof l === 'string' ? { t: l } : l));
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    if (bg) {
      g.fillStyle = bg;
      if (radius) {
        g.beginPath();
        g.roundRect(0, 0, w, h, radius);
        g.fill();
      } else g.fillRect(0, 0, w, h);
    }
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = borderW;
      const b = borderW / 2 + 2;
      g.beginPath();
      g.roundRect(b, b, w - 2 * b, h - 2 * b, Math.max(0, radius - b));
      g.stroke();
    }
    const px = h * pad;
    const availW = w - 2 * px - (border ? 2 * borderW : 0);
    const availH = h - 2 * px;
    const rel = L.map((l) => l.size || 1);
    const sum = rel.reduce((a, b) => a + b, 0) + lineGap * (L.length - 1);
    let base = availH / sum;
    const fontOf = (l, sz) =>
      `${(l.italic ?? italic) ? 'italic ' : ''}${l.weight || weight} ${Math.max(4, sz)}px ${l.font || font}`;
    for (let pass = 0; pass < 12; pass++) {
      let ok = true;
      L.forEach((l, i) => {
        g.font = fontOf(l, base * rel[i]);
        try {
          g.letterSpacing = `${l.spacing ?? spacing}px`;
        } catch {}
        if (g.measureText(l.t).width > availW) ok = false;
      });
      if (ok) break;
      base *= 0.92;
    }
    const total = base * sum;
    let y = (h - total) / 2;
    g.textBaseline = 'middle';
    g.textAlign = align === 'left' ? 'left' : 'center';
    L.forEach((l, i) => {
      const sz = base * rel[i];
      g.font = fontOf(l, sz);
      try {
        g.letterSpacing = `${l.spacing ?? spacing}px`;
      } catch {}
      g.fillStyle = l.color || color;
      g.fillText(l.t, align === 'left' ? px + (border ? borderW : 0) : w / 2, y + sz / 2 + sz * 0.04);
      y += sz + base * lineGap;
    });
    try {
      g.letterSpacing = '0px';
    } catch {}
  });
}

export function panel(tex, wm, hm, o = {}) {
  const e = mat(o.edge || '#2b2226', { roughness: 0.6 });
  const m = texMat(tex, {
    roughness: o.rough ?? 0.6,
    transparent: !!o.transparent,
    alphaTest: o.transparent ? 0.02 : 0,
  });
  if (o.glow) {
    m.emissive = new THREE.Color('#fff');
    m.emissiveMap = tex;
    m.emissiveIntensity = o.glow;
  }
  const p = mesh(
    new THREE.BoxGeometry(wm, hm, o.depth ?? 0.02),
    o.transparent
      ? [m, m, m, m, m, m].map((x, i) => (i === 4 ? m : new THREE.MeshBasicMaterial({ visible: false })))
      : [e, e, e, e, m, e],
    o.x || 0,
    o.y || 0,
    o.z || 0,
    o.parent || scene,
  );
  p.rotation.y = o.ry || 0;
  if (o.rx) p.rotation.x = o.rx;
  if (o.transparent) p.castShadow = false;
  p.userData.faceMat = m;
  return p;
}

// ---------------- procedural textures ----------------
export const planks = (a, b, rep = [3, 3]) =>
  canvasTex(
    1024,
    1024,
    (g, w, h) => {
      const rows = 10;
      for (let r = 0; r < rows; r++) {
        let x = -rnd() * 400;
        while (x < w) {
          const len = 260 + rnd() * 300;
          g.fillStyle = shade(rnd() > 0.5 ? a : b, (rnd() - 0.5) * 0.05);
          g.fillRect(x, (r * h) / rows, len, h / rows);
          g.strokeStyle = 'rgba(0,0,0,.06)';
          for (let i = 0; i < 6; i++) {
            g.beginPath();
            const yy = (r * h) / rows + (rnd() * h) / rows;
            g.moveTo(x, yy);
            g.bezierCurveTo(x + len * 0.3, yy + 4, x + len * 0.6, yy - 4, x + len, yy);
            g.stroke();
          }
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.fillRect(x, (r * h) / rows, 2, h / rows);
          x += len;
        }
        g.fillStyle = 'rgba(0,0,0,.28)';
        g.fillRect(0, (r * h) / rows, w, 2);
      }
    },
    rep,
  );
export const tiles = (c, line, n = 4, rep = [4, 4], vary = 0.05) =>
  canvasTex(
    512,
    512,
    (g, w) => {
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = shade(c, (rnd() - 0.5) * vary);
          g.fillRect(i * s, j * s, s, s);
          g.fillStyle = line;
          g.fillRect(i * s, j * s, s, 3);
          g.fillRect(i * s, j * s, 3, s);
        }
    },
    rep,
  );
export const noiseTex = (c, rep = [4, 4], amt = 0.06) =>
  canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * amt})`;
        g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5);
      }
    },
    rep,
  );
export const grassTex = (rep = [12, 12]) =>
  canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#6f9a4a';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        g.strokeStyle = ['#5d8a3c', '#7fae55', '#88b55d', '#557f36'][i % 4];
        g.beginPath();
        const x = rnd() * w,
          y = rnd() * h;
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 4, y - 6 - rnd() * 6);
        g.stroke();
      }
    },
    rep,
  );
export const brickTex = (c, rep) =>
  canvasTex(
    1024,
    512,
    (g, w, h) => {
      g.fillStyle = '#d9c8b4';
      g.fillRect(0, 0, w, h);
      const bh = 32,
        bw = 96;
      for (let r = 0; r < h / bh; r++)
        for (let x = -(r % 2) * (bw / 2); x < w; x += bw) {
          g.fillStyle = shade(c, (rnd() - 0.5) * 0.12);
          g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
        }
    },
    rep,
  );
export const corrugated = (c, rep) =>
  canvasTex(
    256,
    256,
    (g, w, h) => {
      for (let x = 0; x < w; x += 16) {
        const gr = g.createLinearGradient(x, 0, x + 16, 0);
        gr.addColorStop(0, shade(c, -0.08));
        gr.addColorStop(0.5, shade(c, 0.06));
        gr.addColorStop(1, shade(c, -0.08));
        g.fillStyle = gr;
        g.fillRect(x, 0, 16, h);
      }
    },
    rep,
  );

export function signTex(
  text,
  sub,
  { bg = PLUM, fg = '#fff6f0', font = 'italic 600 128px Georgia, serif', w = 2048, h = 256, flowers = true, frame = 'rgba(255,255,255,.5)' } = {},
) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (frame) {
      g.strokeStyle = frame;
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);
    }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = font;
    g.fillText(text, w / 2, sub ? h / 2 - 14 : h / 2);
    if (sub) {
      g.font = `500 ${Math.round(h * 0.15)}px ${FONT_SANS}`;
      g.globalAlpha = 0.85;
      g.fillText(sub, w / 2, h / 2 + h * 0.3);
      g.globalAlpha = 1;
    }
    if (flowers) {
      const r = h * 0.13;
      for (const cx of [h * 0.8, w - h * 0.8]) {
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          g.fillStyle = BLUSH;
          g.fillRect(cx + Math.cos(a) * r - r * 0.6, h / 2 + Math.sin(a) * r - r * 0.6, r * 1.2, r * 1.2);
        }
        g.fillStyle = '#f3d36b';
        g.beginPath();
        g.arc(cx, h / 2, r * 0.6, 0, 7);
        g.fill();
      }
    }
  });
}

export function signBoard(text, sub, opts, w, h, x, y, z, ry = 0, parent = scene, edge = '#3a2a22') {
  const e = mat(edge);
  const m = texMat(signTex(text, sub, opts), { roughness: 0.5, ...(opts?.glow ? { emissive: '#fff', emissiveMap: null } : {}) });
  if (opts?.glow) {
    m.emissiveMap = m.map;
    m.emissiveIntensity = opts.glow;
  }
  const s = mesh(new THREE.BoxGeometry(w, h, 0.08), [e, e, e, e, m, e], x, y, z, parent);
  s.rotation.y = ry;
  return s;
}

export function imgTex(img, { w, h, bg = null, pad = 0 } = {}) {
  if (!img)
    return canvasTex(8, 8, (g) => {
      g.fillStyle = bg || '#ccc';
      g.fillRect(0, 0, 8, 8);
    });
  const cw = w || img.naturalWidth || img.width || 256;
  const ch = h || img.naturalHeight || img.height || 256;
  return canvasTex(cw, ch, (g) => {
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, cw, ch);
    }
    const iw = img.naturalWidth || img.width || cw;
    const ih = img.naturalHeight || img.height || ch;
    const s = Math.min((cw - 2 * pad) / iw, (ch - 2 * pad) / ih);
    g.drawImage(img, (cw - iw * s) / 2, (ch - ih * s) / 2, iw * s, ih * s);
  });
}

export function brandSignTex({
  bg = PLUM,
  variant = 'light',
  tagline = null,
  taglineColor = null,
  w = 2048,
  h = 512,
  frame = null,
  scale = 0.62,
} = {}) {
  const img = variant === 'light' ? ASSETS.wordmarkLight : ASSETS.wordmark;
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (frame) {
      g.strokeStyle = frame;
      g.lineWidth = Math.max(4, h * 0.018);
      g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    }
    const th = tagline ? h * 0.16 : 0;
    if (img) {
      const k = (img.naturalWidth || img.width) / 1800;
      const ih = (h - th) * scale;
      const iw = (ih * 1036) / 344;
      const s = Math.min(1, (w * 0.9) / iw);
      g.drawImage(img, 28 * k, 28 * k, 1036 * k, 344 * k, (w - iw * s) / 2, (h - th - ih * s) / 2, iw * s, ih * s);
    } else {
      g.fillStyle = variant === 'light' ? CREAM : PLUM;
      g.font = `600 ${h * 0.4}px ${FONT_LOGO}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('Ayasha Blooms', w / 2, (h - th) / 2);
    }
    if (tagline) {
      g.fillStyle = taglineColor || (variant === 'light' ? CREAM : PLUM);
      g.globalAlpha = 0.9;
      g.font = `500 ${h * 0.1}px ${FONT_SANS}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      try {
        g.letterSpacing = `${h * 0.03}px`;
      } catch {}
      g.fillText(tagline, w / 2, h - th * 0.95);
      g.globalAlpha = 1;
    }
  });
}

export function brandSign(wm, hm, x, y, z, ry = 0, parent = scene, opts = {}) {
  const e = mat(opts.edge || shade(opts.bg || PLUM, -0.08));
  const t = brandSignTex({ ...opts, w: 2048, h: Math.round((2048 * hm) / wm) });
  const m = texMat(t, { roughness: 0.5 });
  if (opts.glow) {
    m.emissive = new THREE.Color('#fff');
    m.emissiveMap = t;
    m.emissiveIntensity = opts.glow;
  }
  const s = mesh(new THREE.BoxGeometry(wm, hm, opts.depth || 0.1), [e, e, e, e, m, e], x, y, z, parent);
  s.rotation.y = ry;
  s.userData.faceMat = m;
  return s;
}

export function lights({
  sky = ['#9ccbe8', '#eaf3f6'],
  sunColor = '#fff1de',
  sun = 2.6,
  sunPos = [7, 11, 8],
  hemi = ['#fff6ec', '#c9b8a6', 1.1],
  env = 0.5,
  exposure = 1.05,
  fog,
} = {}) {
  scene.background = skyTex(...sky);
  scene.environmentIntensity = env;
  renderer.toneMappingExposure = exposure;
  scene.add(new THREE.HemisphereLight(...hemi));
  const d = new THREE.DirectionalLight(sunColor, sun);
  d.position.set(...sunPos);
  d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  d.shadow.bias = -0.0004;
  d.shadow.radius = 4;
  scene.add(d);
  if (fog) scene.fog = new THREE.Fog(...fog);
}

// ---------------- overlay layer (name tags, floating notification pills) ----------------
export const OVERLAY_LAYER = 1;
export function toOverlay(obj) {
  obj.traverse((o) => o.layers.set(OVERLAY_LAYER));
  return obj;
}
export function renderOverlay() {
  if (!renderer || !scene || !camera) return;
  const ac = renderer.autoClear,
    bg = scene.background,
    fog = scene.fog;
  renderer.autoClear = false;
  scene.background = null;
  scene.fog = null;
  renderer.setRenderTarget(null);
  renderer.clearDepth();
  camera.layers.set(OVERLAY_LAYER);
  renderer.render(scene, camera);
  camera.layers.set(0);
  scene.background = bg;
  scene.fog = fog;
  renderer.autoClear = ac;
}
