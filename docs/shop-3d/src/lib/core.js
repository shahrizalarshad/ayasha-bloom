// lib/core.js — renderer, scene, camera, helpers, procedural textures, brand assets, lighting, multi-shot finish().
// Everything here is imported by the other lib files and by the world files (w1.js … w5.js).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };

export const params = new URLSearchParams(location.search);
export const W = Number(params.get('w') || 1600), H = Number(params.get('h') || 1000);

// ---------------- brand palette (taken from the real logo SVGs in assets/brand) ----------------
export const PLUM = '#881D4E', PLUM_DARK = '#611237', PLUM_LIGHT = '#9A245A';
export const PETAL = '#EA8FB0', BLUSH = '#F7C0D4', GOLD = '#E5B74B', CREAM = '#FBF5EE', INK = '#2A1520';

// ---------------- fonts (real brand fonts, loaded before any canvas text is drawn) ----------------
// Usable in canvas `ctx.font`: "Jost" (400/500/600/700), "Cormorant Garamond" (500/600/700, italic 500/600), "Gelasio" (600; Georgia look-alike used by the logo wordmark).
const fontFile = (pkg, file) => new URL(`../node_modules/@fontsource/${pkg}/files/${file}`, import.meta.url).href;
const FONT_FACES = [
  ['Jost', 'jost', 'jost-latin-400-normal.woff2', '400', 'normal'], ['Jost', 'jost', 'jost-latin-500-normal.woff2', '500', 'normal'],
  ['Jost', 'jost', 'jost-latin-600-normal.woff2', '600', 'normal'], ['Jost', 'jost', 'jost-latin-700-normal.woff2', '700', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-500-normal.woff2', '500', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-600-normal.woff2', '600', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-700-normal.woff2', '700', 'normal'],
  ['Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-500-italic.woff2', '500', 'italic'],
  ['Cormorant Garamond', 'cormorant-garamond', 'cormorant-garamond-latin-600-italic.woff2', '600', 'italic'],
  ['Gelasio', 'gelasio', 'gelasio-latin-600-normal.woff2', '600', 'normal'], ['Gelasio', 'gelasio', 'gelasio-latin-600-italic.woff2', '600', 'italic'],
];
await Promise.all(FONT_FACES.map(async ([family, pkg, file, weight, style]) => {
  try { const f = new FontFace(family, `url(${fontFile(pkg, file)})`, { weight, style }); await f.load(); document.fonts.add(f); }
  catch (e) { console.warn('font failed', family, weight, style, String(e)); }
}));
export const FONT_SERIF = '"Cormorant Garamond", "Gelasio", Georgia, serif';
export const FONT_SANS = '"Jost", "Inter", "DejaVu Sans", sans-serif';
export const FONT_LOGO = '"Gelasio", Georgia, serif';

// ---------------- brand + product images (real assets) ----------------
const loadImage = (rel) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => { console.warn('image failed', rel); res(null); }; im.src = new URL('../assets/' + rel, import.meta.url).href; });
const PRODUCT_FILES = ['thumbelina-bouquet', 'wild-flower-bouquet', 'wild-flower-box', 'rose-bouquet', 'pink-bouquet', 'flower-bouquet', 'petite-flower-box'];
const [logoMark, logoBadge, wordmark, wordmarkLight, mascot, ...productImgs] = await Promise.all([
  loadImage('brand/logo-mark.png'), loadImage('brand/logo-badge.png'), loadImage('brand/logo-wordmark.png'), loadImage('brand/logo-wordmark-light.png'), loadImage('brand/mascot-seal.png'),
  ...PRODUCT_FILES.map(f => loadImage(`products/${f}.jpg`)),
]);
/** Real brand/product images (HTMLImageElement, may be null if missing).
 *  logoMark: brick flower, transparent bg (1024²) · logoBadge: flower on plum rounded tile (1024²)
 *  wordmark: badge + "Ayasha" (plum) + gold BLOOMS brick pill, transparent bg, for LIGHT backgrounds (1800×400)
 *  wordmarkLight: same with cream "Ayasha", for DARK / plum backgrounds · mascot: round girl mascot seal (512²)
 *  products: 7 real product photos (283×424 portrait) with `name`. */
export const ASSETS = { logoMark, logoBadge, wordmark, wordmarkLight, mascot, products: productImgs.map((img, i) => ({ img, name: PRODUCT_FILES[i] })).filter(p => p.img) };

// ---------------- renderer / scene / camera ----------------
export const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
export const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
export const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 400);

// ---------------- helpers ----------------
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
export const glow = (color, i = 3) => new THREE.MeshStandardMaterial({ color: '#fff', emissive: color, emissiveIntensity: i });
export function mesh(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export const box = (w, h, d, m, x, y, z, parent, r = 0) => mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m, x, y, z, parent);
export const cyl = (rt, rb, h, m, x, y, z, parent, seg = 20) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, parent);
export const sph = (r, m, x, y, z, parent, seg = 16) => mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * .75)), m, x, y, z, parent);
export const group = (x = 0, y = 0, z = 0, ry = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
export const texMat = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: .8, ...o });
let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = (n) => { seed = n; };
export const shade = (hex, f) => { const c = new THREE.Color(hex); c.offsetHSL(0, 0, f); return '#' + c.getHexString(); };
export function skyTex(top, bottom) { const t = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); return t; }



/** Root group for a library object, placed from a common options bag: { parent = scene, x = 0, y = 0, z = 0, ry = 0, s = 1 }. */
export function root(o = {}) {
  const g = new THREE.Group(); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0; if (o.s && o.s !== 1) g.scale.setScalar(o.s);
  (o.parent || scene).add(g); return g;
}
/** Canvas texture with centred lines of text (crisp signage, labels, tags, screens).
 *  lines: 'TEXT' or ['LINE 1', { t: 'line 2', size: .5, color: '#fff', font: FONT_SERIF, weight: 500, italic: true, spacing: 6 }]
 *  `size` of a line is relative to the first line (1 = same). Text is auto-shrunk to fit the width.
 *  opts: w,h (px) · bg (css colour or null = transparent) · color · font · weight · italic · pad (fraction of h) · radius (px, rounded card) ·
 *        border (css colour) · borderW (px) · lineGap (fraction of line height) · spacing (px letter spacing) · align ('center'|'left') */
export function textTex(lines, { w = 1024, h = 256, bg = CREAM, color = INK, font = FONT_SANS, weight = 600, italic = false, pad = .14, radius = 0, border = null, borderW = 8, lineGap = .22, spacing = 0, align = 'center' } = {}) {
  const L = (Array.isArray(lines) ? lines : [lines]).map(l => (typeof l === 'string' ? { t: l } : l));
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    if (bg) { g.fillStyle = bg; if (radius) { g.beginPath(); g.roundRect(0, 0, w, h, radius); g.fill(); } else g.fillRect(0, 0, w, h); }
    if (border) { g.strokeStyle = border; g.lineWidth = borderW; const b = borderW / 2 + 2; g.beginPath(); g.roundRect(b, b, w - 2 * b, h - 2 * b, Math.max(0, radius - b)); g.stroke(); }
    const px = h * pad, availW = w - 2 * px - (border ? 2 * borderW : 0), availH = h - 2 * px;
    const rel = L.map(l => l.size || 1), sum = rel.reduce((a, b) => a + b, 0) + lineGap * (L.length - 1);
    let base = availH / sum;
    const fontOf = (l, sz) => `${(l.italic ?? italic) ? 'italic ' : ''}${l.weight || weight} ${Math.max(4, sz)}px ${l.font || font}`;
    for (let pass = 0; pass < 12; pass++) { // shrink until every line fits the width
      let ok = true; L.forEach((l, i) => { g.font = fontOf(l, base * rel[i]); try { g.letterSpacing = `${l.spacing ?? spacing}px`; } catch (e) {} if (g.measureText(l.t).width > availW) ok = false; });
      if (ok) break; base *= .92;
    }
    const total = base * sum; let y = (h - total) / 2;
    g.textBaseline = 'middle'; g.textAlign = align === 'left' ? 'left' : 'center';
    L.forEach((l, i) => { const sz = base * rel[i]; g.font = fontOf(l, sz); try { g.letterSpacing = `${l.spacing ?? spacing}px`; } catch (e) {} g.fillStyle = l.color || color;
      g.fillText(l.t, align === 'left' ? px + (border ? borderW : 0) : w / 2, y + sz / 2 + sz * .04); y += sz + base * lineGap; });
    try { g.letterSpacing = '0px'; } catch (e) {}
  });
}
/** Thin physical panel (box) showing a texture on its +z face: signs, posters, screens, labels. Returns the mesh.
 *  o: { parent, x, y, z, ry, rx, depth = .02, edge = '#2b2226', glow = 0 (emissive intensity, for screens / lit signs), rough = .6, transparent = false } */
export function panel(tex, wm, hm, o = {}) {
  const e = mat(o.edge || '#2b2226', { roughness: .6 }), m = texMat(tex, { roughness: o.rough ?? .6, transparent: !!o.transparent, alphaTest: o.transparent ? .02 : 0 });
  if (o.glow) { m.emissive = new THREE.Color('#fff'); m.emissiveMap = tex; m.emissiveIntensity = o.glow; }
  const p = mesh(new THREE.BoxGeometry(wm, hm, o.depth ?? .02), o.transparent ? [m, m, m, m, m, m].map((x, i) => (i === 4 ? m : new THREE.MeshBasicMaterial({ visible: false }))) : [e, e, e, e, m, e], o.x || 0, o.y || 0, o.z || 0, o.parent || scene);
  p.rotation.y = o.ry || 0; if (o.rx) p.rotation.x = o.rx; if (o.transparent) p.castShadow = false; return p;
}

// ---------------- procedural textures ----------------
export const planks = (a, b, rep = [3, 3]) => canvasTex(1024, 1024, (g, w, h) => {
  const rows = 10;
  for (let r = 0; r < rows; r++) { let x = -rnd() * 400; while (x < w) { const len = 260 + rnd() * 300; g.fillStyle = shade(rnd() > .5 ? a : b, (rnd() - .5) * .05); g.fillRect(x, r * h / rows, len, h / rows);
    g.strokeStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 6; i++) { g.beginPath(); const yy = r * h / rows + rnd() * h / rows; g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + 4, x + len * .6, yy - 4, x + len, yy); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, r * h / rows, 2, h / rows); x += len; }
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, r * h / rows, w, 2); }
}, rep);
export const tiles = (c, line, n = 4, rep = [4, 4], vary = .05) => canvasTex(512, 512, (g, w, h) => { const s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = shade(c, (rnd() - .5) * vary); g.fillRect(i * s, j * s, s, s); g.fillStyle = line; g.fillRect(i * s, j * s, s, 3); g.fillRect(i * s, j * s, 3, s); } }, rep);
export const noiseTex = (c, rep = [4, 4], amt = .06) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * amt})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5); } }, rep);
export const grassTex = (rep = [12, 12]) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.strokeStyle = ['#5d8a3c', '#7fae55', '#88b55d', '#557f36'][i % 4]; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 4, y - 6 - rnd() * 6); g.stroke(); } }, rep);
export const brickTex = (c, rep) => canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#d9c8b4'; g.fillRect(0, 0, w, h); const bh = 32, bw = 96;
  for (let r = 0; r < h / bh; r++) for (let x = -(r % 2) * bw / 2; x < w; x += bw) { g.fillStyle = shade(c, (rnd() - .5) * .12); g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6); } }, rep);
export const corrugated = (c, rep) => canvasTex(256, 256, (g, w, h) => { for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, shade(c, -.08)); gr.addColorStop(.5, shade(c, .06)); gr.addColorStop(1, shade(c, -.08)); g.fillStyle = gr; g.fillRect(x, 0, 16, h); } }, rep);
export function signTex(text, sub, { bg = PLUM, fg = '#fff6f0', font = 'italic 600 128px Georgia, serif', w = 2048, h = 256, flowers = true, frame = 'rgba(255,255,255,.5)' } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); if (frame) { g.strokeStyle = frame; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.fillText(text, w / 2, sub ? h / 2 - 14 : h / 2);
    if (sub) { g.font = `500 ${Math.round(h * .15)}px "DejaVu Sans", sans-serif`; g.globalAlpha = .85; g.fillText(sub, w / 2, h / 2 + h * .3); g.globalAlpha = 1; }
    if (flowers) { const r = h * .13; for (const cx of [h * .8, w - h * .8]) { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.fillStyle = BLUSH; g.fillRect(cx + Math.cos(a) * r - r * .6, h / 2 + Math.sin(a) * r - r * .6, r * 1.2, r * 1.2); } g.fillStyle = '#f3d36b'; g.beginPath(); g.arc(cx, h / 2, r * .6, 0, 7); g.fill(); } }
  });
}
export function signBoard(text, sub, opts, w, h, x, y, z, ry = 0, parent = scene, edge = '#3a2a22') {
  const e = mat(edge), m = texMat(signTex(text, sub, opts), { roughness: .5, ...(opts?.glow ? { emissive: '#fff', emissiveMap: null } : {}) });
  if (opts?.glow) { m.emissiveMap = m.map; m.emissiveIntensity = opts.glow; }
  const s = mesh(new THREE.BoxGeometry(w, h, 0.08), [e, e, e, e, m, e], x, y, z, parent); s.rotation.y = ry; return s;
}


/** Texture from a loaded image (e.g. ASSETS.logoBadge). `fit`: optional [w,h] canvas size. */
export function imgTex(img, { w, h, bg = null, pad = 0 } = {}) {
  if (!img) return canvasTex(8, 8, (g) => { g.fillStyle = bg || '#ccc'; g.fillRect(0, 0, 8, 8); });
  const cw = w || img.naturalWidth || img.width, ch = h || img.naturalHeight || img.height;
  return canvasTex(cw, ch, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); }
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.min((cw - 2 * pad) / iw, (ch - 2 * pad) / ih);
    g.drawImage(img, (cw - iw * s) / 2, (ch - ih * s) / 2, iw * s, ih * s); });
}
/** Canvas texture of the REAL logo wordmark centred on a coloured board. variant 'light' = cream text for dark/plum boards, 'dark' = plum text for light boards. */
export function brandSignTex({ bg = PLUM, variant = 'light', tagline = null, taglineColor = null, w = 2048, h = 512, frame = null, scale = 0.62 } = {}) {
  const img = variant === 'light' ? ASSETS.wordmarkLight : ASSETS.wordmark;
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (frame) { g.strokeStyle = frame; g.lineWidth = Math.max(4, h * .018); g.strokeRect(h * .05, h * .05, w - h * .1, h - h * .1); }
    const th = tagline ? h * .16 : 0;
    if (img) { const k = (img.naturalWidth || img.width) / 1800, ih = (h - th) * scale, iw = ih * 1036 / 344, s = Math.min(1, (w * .9) / iw); g.drawImage(img, 28 * k, 28 * k, 1036 * k, 344 * k, (w - iw * s) / 2, (h - th - ih * s) / 2, iw * s, ih * s); }
    else { g.fillStyle = variant === 'light' ? CREAM : PLUM; g.font = `600 ${h * .4}px ${FONT_LOGO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ayasha Blooms', w / 2, (h - th) / 2); }
    if (tagline) { g.fillStyle = taglineColor || (variant === 'light' ? CREAM : PLUM); g.globalAlpha = .9; g.font = `500 ${h * .1}px ${FONT_SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.letterSpacing = `${h * .03}px`; } catch (e) {} g.fillText(tagline, w / 2, h - th * .95); g.globalAlpha = 1; }
  });
}
/** A physical sign board (box) carrying the real logo. Returns the mesh. Front face looks toward +z before `ry` rotation. */
export function brandSign(wm, hm, x, y, z, ry = 0, parent = scene, opts = {}) {
  const e = mat(opts.edge || shade(opts.bg || PLUM, -.08)), t = brandSignTex({ ...opts, w: 2048, h: Math.round(2048 * hm / wm) });
  const m = texMat(t, { roughness: .5 }); if (opts.glow) { m.emissive = new THREE.Color('#fff'); m.emissiveMap = t; m.emissiveIntensity = opts.glow; }
  const s = mesh(new THREE.BoxGeometry(wm, hm, opts.depth || 0.1), [e, e, e, e, m, e], x, y, z, parent); s.rotation.y = ry; return s;
}

// ---------------- lighting ----------------
export function lights({ sky = ['#9ccbe8', '#eaf3f6'], sunColor = '#fff1de', sun = 2.6, sunPos = [7, 11, 8], hemi = [ '#fff6ec', '#c9b8a6', 1.1 ], env = .5, exposure = 1.05, fog } = {}) {
  scene.background = skyTex(...sky); scene.environmentIntensity = env; renderer.toneMappingExposure = exposure;
  scene.add(new THREE.HemisphereLight(...hemi));
  const d = new THREE.DirectionalLight(sunColor, sun); d.position.set(...sunPos); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 }); d.shadow.bias = -.0004; d.shadow.radius = 4; scene.add(d);
  if (fog) scene.fog = new THREE.Fog(...fog);
}


// ---------------- overlay layer (name tags, floating labels) ----------------
/** Objects on OVERLAY_LAYER are drawn in a second pass AFTER the main frame (and after any post-processing): always on top, never
 *  darkened by ambient occlusion / bloom / fog. Use toOverlay(obj) on sprites such as name tags (use SpriteMaterial({ toneMapped:false, depthTest:false })). */
export const OVERLAY_LAYER = 1;
export function toOverlay(obj) { obj.traverse(o => o.layers.set(OVERLAY_LAYER)); return obj; }
/** Draws the overlay layer on top of the current frame. A custom frame function installed with setRenderFrame() MUST call this last. */
export function renderOverlay() {
  const ac = renderer.autoClear, bg = scene.background, fog = scene.fog;
  renderer.autoClear = false; scene.background = null; scene.fog = null; renderer.setRenderTarget(null); renderer.clearDepth();
  camera.layers.set(OVERLAY_LAYER); renderer.render(scene, camera); camera.layers.set(0);
  scene.background = bg; scene.fog = fog; renderer.autoClear = ac;
}

// ---------------- multi-shot rendering ----------------
/** The function that draws one frame. Replace with setRenderFrame() (e.g. to route through a post-processing composer).
 *  Contract for a custom function: render the main scene with `camera` (camera.layers is already set to layer 0), then call renderOverlay(). */
let _renderFrame = () => { renderer.setRenderTarget(null); renderer.render(scene, camera); renderOverlay(); };
export const setRenderFrame = (fn) => { _renderFrame = fn; };
export const renderFrame = () => { camera.layers.set(0); _renderFrame(); };
/** Register fn(camera, shotName, shotSpec) to run for every shot after the camera is positioned and before the frame is drawn
 *  (e.g. keep name tags a constant pixel size, refit the shadow camera, set focus distance). */
const _beforeShot = [];
export const onBeforeShot = (fn) => { _beforeShot.push(fn); };
/** Call ONCE, as the LAST statement of a world/test file.
 *  shots = { ext: { pos:[x,y,z], look:[x,y,z], fov:40, near:.1, far:400, hide:[Object3D…], show:[Object3D…], exposure:1.0, before(){}, after(){} }, int: {…}, top: {…} }
 *  `hide` objects are made invisible only for that shot (roof / ceiling / front wall for a cut-away view; they also stop casting shadows);
 *  `show` objects (created with .visible=false) are visible only for that shot. render.cjs calls window.renderShot(name) for every shot. */
export function finish(shots = {}) {
  const names = Object.keys(shots);
  window.SHOTS = names;
  window.renderShot = (name) => {
    const s = shots[name]; if (!s) throw new Error('unknown shot ' + name);
    const baseExposure = renderer.toneMappingExposure;
    camera.fov = s.fov ?? 40; camera.near = s.near ?? .1; camera.far = s.far ?? 400; camera.up.set(0, 1, 0);
    camera.position.set(...s.pos); camera.lookAt(...s.look); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    const hidden = (s.hide || []).filter(o => o && o.visible); hidden.forEach(o => { o.visible = false; });
    const shown = (s.show || []).filter(o => o && !o.visible); shown.forEach(o => { o.visible = true; });
    if (s.exposure != null) renderer.toneMappingExposure = s.exposure;
    renderer.info.autoReset = false; renderer.info.reset();
    try { for (const fn of _beforeShot) fn(camera, name, s); s.before?.(); renderFrame(); s.after?.(); }
    finally { hidden.forEach(o => { o.visible = true; }); shown.forEach(o => { o.visible = false; }); renderer.toneMappingExposure = baseExposure; }
    return true;
  };
  /** Quick numeric sanity check of the frame that is currently on the canvas (printed by render.cjs after every shot). */
  window.frameStats = () => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 100; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(renderer.domElement, 0, 0, 160, 100);
    const d = g.getImageData(0, 0, 160, 100).data; let sum = 0, white = 0, black = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { const l = (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; sum += l; if (l > .97) white++; if (l < .04) black++; }
    const info = renderer.info;
    return { lum: +(sum / n).toFixed(3), white: +(100 * white / n).toFixed(1), black: +(100 * black / n).toFixed(1), calls: info.render.calls, tris: info.render.triangles };
  };
  const first = params.get('shot');
  if (first) window.renderShot(first);
  window.DONE = true;
}
