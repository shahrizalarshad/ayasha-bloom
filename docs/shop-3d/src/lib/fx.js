// lib/fx.js — the LOOK: sky, image-based lighting, sun/moon + shadows, practical-light helpers, post-processing, finalize().
// Imports ONLY from ./core.js (never from other lib files). Reference: lib/API-fx.md · conventions: lib/API-core.md
import { THREE, scene, camera, renderer, W, H, rnd, canvasTex, renderOverlay, setRenderFrame, onBeforeShot } from './core.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const DEG = Math.PI / 180;

// =====================================================================================================================
// presets (all colours here are LINEAR rgb; lights use css colours)
// =====================================================================================================================
/** Names of the atmosphere presets. */
export const PRESETS = ['morning', 'noon', 'golden', 'dusk', 'night', 'overcast', 'indoor'];
const P = {
  morning: { az: 35, el: 35, sunColor: '#fff3e4', sun: 2.7, env: .26, hdri: 'park', tint: [1, 1, 1], wb: .8, exposure: .7, mapSize: 4096, fill: [1, '#ffffff'],
    hemi: ['#cfe2ff', '#c9b79c', .12], fog: .0026, clouds: .34, bloom: [.1, .5, 1.25],
    sky: { zenith: [.085, .24, .7], horizon: [.66, .8, 1.0], away: [.52, .7, .98], ground: [.5, .53, .52], sunCol: [1, .9, .74], glow: 1, disc: 40, lit: [1.3, 1.28, 1.24], dark: [.6, .67, .8], grad: .42, opacity: .95 } },
  noon: { az: 20, el: 68, sunColor: '#fffaf0', sun: 2.8, env: .27, hdri: 'esplanade', tint: [1, 1, 1], wb: .9, exposure: .62, mapSize: 4096, fill: [1.1, '#ffffff'],
    hemi: ['#d6e6ff', '#d2c2a8', .1], fog: .0018, clouds: .28, bloom: [.1, .5, 1.3],
    sky: { zenith: [.07, .22, .72], horizon: [.64, .8, 1.02], away: [.64, .8, 1.0], ground: [.52, .55, .54], sunCol: [1, .97, .9], glow: .8, disc: 50, lit: [1.2, 1.2, 1.18], dark: [.7, .75, .85], grad: .55, opacity: .95 } },
  golden: { az: -50, el: 11, sunColor: '#ffb066', sun: 2.5, env: .22, hdri: 'sunset', tint: [1.18, .93, .78], exposure: .95, mapSize: 4096, fill: [.75, '#ffe6cc'],
    hemi: ['#c9c2f0', '#d89a66', .14], fog: .003, clouds: .46, bloom: [.16, .6, 1.1],
    sky: { zenith: [.16, .26, .58], horizon: [1.35, .66, .26], away: [.62, .5, .66], ground: [.42, .34, .32], sunCol: [1.2, .62, .22], glow: 1.5, disc: 30, lit: [1.5, .82, .5], dark: [.5, .36, .5], grad: .42, opacity: .92 } },
  dusk: { az: -30, el: 55, glowAz: 200, glowEl: -3, sunColor: '#bcc4e0', sun: .15, env: .075, hdri: 'venice', tint: [.82, .88, 1.06], exposure: 1.05, mapSize: 1024, fill: [.55, '#ffdcb6'],
    hemi: ['#8a96c0', '#3b3842', .07], fog: .003, clouds: .4, bloom: [.38, .6, .95], night: true,
    sky: { zenith: [.02, .042, .15], horizon: [.95, .4, .2], away: [.07, .1, .24], ground: [.05, .055, .09], sunCol: [.9, .4, .2], glow: .5, disc: 0, lit: [.2, .15, .24], dark: [.03, .04, .1], grad: .34, opacity: .85, band: 11 } },
  night: { az: 160, el: 32, sunColor: '#a9c1ff', sun: .3, env: .07, hdri: 'night', tint: [.55, .72, 1.25], exposure: 1.1, mapSize: 2048, fill: [.5, '#ffd3a4'],
    hemi: ['#3b4f8c', '#15141c', .14], fog: .0024, clouds: .26, bloom: [.45, .6, .9], night: true, stars: 1, moon: true,
    sky: { zenith: [.004, .008, .028], horizon: [.03, .045, .1], away: [.022, .034, .085], ground: [.01, .012, .022], sunCol: [.55, .68, 1], glow: .1, disc: 0, lit: [.075, .095, .16], dark: [.008, .012, .03], grad: .5, opacity: .8 } },
  overcast: { az: 30, el: 62, sunColor: '#f3f5ff', sun: .7, env: .55, hdri: 'bridge', tint: [.97, 1, 1.05], wb: .6, exposure: .72, mapSize: 1024, fill: [.9, '#f6f8ff'],
    hemi: ['#e8eef8', '#b8b2a8', .2], fog: .0045, clouds: 1, bloom: [.1, .5, 1.3],
    sky: { zenith: [.62, .66, .72], horizon: [.86, .88, .9], away: [.84, .86, .9], ground: [.5, .51, .52], sunCol: [1, 1, 1], glow: .25, disc: 0, lit: [.98, 1, 1.04], dark: [.52, .56, .63], grad: .7, opacity: .85 } },
  indoor: { az: 0, el: 90, sunColor: '#fff6ea', sun: .8, env: .5, hdri: 'hall', tint: [1, 1, 1], exposure: .7, mapSize: 1024, indoor: true, ceiling: 3.2, fill: [1, '#ffffff'],
    hemi: ['#ffffff', '#d8cfc6', .15], fog: 0, clouds: 0, bloom: [.18, .5, 1.05], background: ['#e9e4df', '#f7f4f0'],
    sky: { zenith: [.8, .78, .76], horizon: [.93, .91, .89], away: [.93, .91, .89], ground: [.93, .91, .89], sunCol: [0, 0, 0], glow: 0, disc: 0, lit: [1, 1, 1], dark: [1, 1, 1], grad: .8, opacity: 0 } },
};

// =====================================================================================================================
// sky: procedural equirectangular HDR texture rendered once on the GPU (gradient + haze + sun glow / disc + fbm clouds)
// =====================================================================================================================
const SKY_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec3 uSun, uZenith, uHorizon, uAway, uGround, uSunCol, uLit, uDark;
uniform float uGlow, uDisc, uClouds, uOpacity, uGrad, uSeed, uSunDip, uBand;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(17.1, 9.2); a *= .5; } return s; }
void main(){
  float phi = (vUv.x - .5) * 6.28318530718, th = (vUv.y - .5) * 3.14159265359;
  vec3 d = vec3(cos(th) * cos(phi), sin(th), cos(th) * sin(phi));
  float y = max(d.y, 0.);
  vec3 s = normalize(uSun + vec3(0., uSunDip, 0.));
  vec2 sa = normalize(s.xz + vec2(1e-5)), da = normalize(d.xz + vec2(1e-5));
  float az = dot(sa, da) * .5 + .5;
  vec3 hz = mix(uAway, uHorizon, pow(az, 1.6) * exp(-y * uBand));   // uBand > 0 keeps the warm colour low on the horizon (dusk)
  vec3 col = mix(hz, uZenith, pow(y, uGrad));
  col = mix(col, hz, exp(-y * 10.) * .55);                       // horizon haze band
  float cg = max(dot(d, s), 0.);
  col += uSunCol * uGlow * (pow(cg, 6.) * .16 + pow(cg, 48.) * .4 + pow(cg, 700.) * 2.2);
  col += uSunCol * uDisc * smoothstep(.99972, .99990, cg);        // sun disc (HDR)
  if (uClouds > 0. && d.y > -.01) {
    vec2 p = d.xz / (d.y + .16) * 1.25 + vec2(uSeed, uSeed * .37);
    float n = fbm(p), cover = mix(.74, .3, uClouds);
    float dens = smoothstep(cover, cover + .17, n);
    float n2 = fbm(p + sa * .3);
    float lit = clamp((n - n2) * 2.6 + .62, 0., 1.);
    vec3 cc = mix(uDark, uLit, lit);
    cc = mix(cc, uDark, smoothstep(.55, 1., dens) * .3);
    cc += uSunCol * uGlow * pow(cg, 5.) * .22;
    cc = mix(cc, hz, exp(-y * 7.) * .7);                           // clouds sink into the haze near the horizon
    col = mix(col, cc, dens * uOpacity * smoothstep(0., .09, d.y));
  }
  if (d.y < 0.) col = mix(col, uGround, smoothstep(0., -.22, d.y));
  gl_FragColor = vec4(max(col, vec3(0.)), 1.);
}`;
let skyQuad = null, pmrem = null;
const skyCache = new Map(), fallbackEnv = new Map();
const getPmrem = () => (pmrem ||= new THREE.PMREMGenerator(renderer));
const sunVec = (az, el) => new THREE.Vector3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG));
function lin(c) { return Array.isArray(c) ? c : new THREE.Color(c).toArray(); }

function makeSky(sk, dir, clouds, seed) {
  const key = JSON.stringify([sk, dir.toArray().map(v => +v.toFixed(4)), clouds, seed]);
  if (skyCache.has(key)) return skyCache.get(key);
  if (!skyQuad) skyQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: Object.fromEntries(['uSun', 'uZenith', 'uHorizon', 'uAway', 'uGround', 'uSunCol', 'uLit', 'uDark'].map(k => [k, { value: new THREE.Vector3() }])
      .concat(['uGlow', 'uDisc', 'uClouds', 'uOpacity', 'uGrad', 'uSeed', 'uSunDip', 'uBand'].map(k => [k, { value: 0 }]))),
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: SKY_FS, depthTest: false, depthWrite: false, toneMapped: false }));
  const u = skyQuad.material.uniforms;
  u.uSun.value.copy(dir); u.uZenith.value.fromArray(sk.zenith); u.uHorizon.value.fromArray(sk.horizon); u.uAway.value.fromArray(sk.away); u.uGround.value.fromArray(sk.ground);
  u.uSunCol.value.fromArray(sk.sunCol); u.uLit.value.fromArray(sk.lit); u.uDark.value.fromArray(sk.dark);
  u.uGlow.value = sk.glow; u.uDisc.value = sk.disc; u.uClouds.value = clouds; u.uOpacity.value = sk.opacity; u.uGrad.value = sk.grad; u.uSeed.value = seed; u.uSunDip.value = sk.sunDip || 0; u.uBand.value = sk.band || 0;
  const rt = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
  const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
  renderer.autoClear = true; renderer.setRenderTarget(rt); skyQuad.render(renderer); renderer.setRenderTarget(prev); renderer.autoClear = ac;
  rt.texture.mapping = THREE.EquirectangularReflectionMapping; rt.texture.colorSpace = THREE.LinearSRGBColorSpace; rt.texture.name = 'fx-sky';
  if (skyCache.size > 12) { const k0 = skyCache.keys().next().value; skyCache.get(k0).dispose(); skyCache.delete(k0); fallbackEnv.delete(k0); }
  rt.texture.userData.key = key; skyCache.set(key, rt); return rt;
}

// ---- stars + moon (real objects that follow the camera; sharp at any field of view) ----
let starPts = null, moonMesh = null;
function getStars() {
  if (starPts) return starPts;
  const n = 1700, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = rnd() * .98 + .015, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    const b = Math.pow(rnd(), 3.2) * 1.5 + .22, t = rnd(), fade = Math.min(1, y * 5 + .15);
    col.set([b * (.82 + .3 * t) * fade, b * .92 * fade, b * (1.12 - .3 * t) * fade], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  starPts = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.1, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  starPts.frustumCulled = false; starPts.name = 'fx-stars'; starPts.renderOrder = -10; return starPts;
}
function getMoon() {
  if (moonMesh) return moonMesh;
  const t = canvasTex(256, 256, (g, w) => {
    const c = w / 2, R = w * .47; g.clearRect(0, 0, w, w);
    const gr = g.createRadialGradient(c - R * .2, c - R * .25, R * .1, c, c, R); gr.addColorStop(0, '#fffdf2'); gr.addColorStop(.8, '#eef0ea'); gr.addColorStop(1, '#cfd6dc');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill(); g.save(); g.clip();
    for (const [x, y, r, a] of [[-.3, -.25, .26, .16], [.12, -.38, .17, .13], [.3, .05, .22, .12], [-.12, .22, .3, .1], [-.42, .2, .12, .1], [.2, .45, .14, .1], [.02, -.05, .1, .08]]) {
      g.fillStyle = `rgba(110,122,140,${a})`; g.beginPath(); g.ellipse(c + x * R, c + y * R, r * R, r * R * .85, x * 3, 0, 7); g.fill(); }
    g.restore();
  });
  moonMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }));
  moonMesh.castShadow = moonMesh.receiveShadow = false; moonMesh.frustumCulled = false; moonMesh.name = 'fx-moon'; moonMesh.renderOrder = -9; return moonMesh;
}

// =====================================================================================================================
// HDRI environment (local @pmndrs/assets EXR → normalised, sun-clamped, tinted → PMREM)
// =====================================================================================================================
const hdriCache = new Map(), hdriPending = new Map();
const hdriKey = (name, tint, wb = 0) => name + '|' + tint.map(v => +v.toFixed(3)).join(',') + '|' + (+wb).toFixed(2);
const WB_TARGET = [.93, .99, 1.1];   // mean colour of daylight sky light after white balance: slightly cool, never navy or violet
async function loadHdri(name, tint = [1, 1, 1], wb = 0) {
  const key = hdriKey(name, tint, wb);
  if (hdriCache.has(key)) return hdriCache.get(key);
  if (hdriPending.has(key)) return hdriPending.get(key);
  const job = (async () => {
    let rec = null;
    try {
      const url = (await import(`@pmndrs/assets/hdri/${name}.exr.js`)).default;
      const buf = await (await fetch(url)).arrayBuffer();
      const ld = new EXRLoader(); ld.setDataType(THREE.FloatType);
      const { data, width: w, height: h } = ld.parse(buf), n = w * h, ch = data.length / n;
      const lumAt = (i) => .2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2];
      let m0 = 0, ws = 0, mx = 0, mu = 0, mv = 0;                     // rows run bottom → top (v up)
      for (let y = h >> 1; y < h; y++) { const cw = Math.cos(((y + .5) / h - .5) * Math.PI);
        for (let x = 0; x < w; x++) { const L = lumAt((y * w + x) * ch); m0 += Math.min(L, 40) * cw; ws += cw; if (L > mx) { mx = L; mu = (x + .5) / w; mv = (y + .5) / h; } } }
      m0 /= ws; let m1 = 0; const cap = m0 * 10, mc = [0, 0, 0];
      for (let y = h >> 1; y < h; y++) { const cw = Math.cos(((y + .5) / h - .5) * Math.PI); for (let x = 0; x < w; x++) { const i = (y * w + x) * ch, L = lumAt(i), q = Math.min(L, cap);
        m1 += q * cw; if (L > 1e-6) { const f = q / L * cw; mc[0] += data[i] * f; mc[1] += data[i + 1] * f; mc[2] += data[i + 2] * f; } } }
      m1 = (m1 / ws) || 1;
      // white balance: pull the MEAN colour of the sky half toward WB_TARGET by `wb` (0 = HDRI as it is). Without it shadows turn navy / violet.
      const ml = .2126 * mc[0] + .7152 * mc[1] + .0722 * mc[2] || 1, gain = mc.map((v, c) => (wb > 0 && v / ml > .05 ? 1 + wb * (WB_TARGET[c] / (v / ml) - 1) : 1));
      const out = new Uint16Array(n * 4), k = 1 / m1, top = 10, one = THREE.DataUtils.toHalfFloat(1), GT = [1.04, 1, .94];
      for (let i = 0; i < n; i++) { const L = lumAt(i * ch), f = (L * k > top ? top / (L * k) : 1) * k;      // clamp luminance (no unshadowed HDRI sun), keep hue
        const row = (i / w) | 0, g = Math.min(1, Math.max(0, (h * .5 - row) / (h * .06))) * .85;             // lower hemisphere → neutral warm grey (the HDRI's own lawn / water must not tint our ceilings)
        for (let c = 0; c < 3; c++) out[i * 4 + c] = THREE.DataUtils.toHalfFloat(Math.min(60000, ((data[i * ch + c] * gain[c] * (1 - g) + L * GT[c] * g) * f) * tint[c]));
        out[i * 4 + 3] = one; }
      const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping);
      tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.needsUpdate = true;
      const env = getPmrem().fromEquirectangular(tex).texture; tex.dispose(); env.name = 'fx-hdri-' + name;
      rec = { name, tex: env, sunPhi: mx > m0 * 25 && mv > .5 ? (mu - .5) * Math.PI * 2 : null };
    } catch (e) { console.warn(`fx: HDRI "${name}" could not be loaded, using the generated sky as environment (${String(e).slice(0, 120)})`); }
    hdriCache.set(key, rec); hdriPending.delete(key); return rec;
  })();
  hdriPending.set(key, job); return job;
}
/** Load HDRIs ahead of time so that later `atmosphere()` calls (and per-shot `atmosphere:` keys) apply synchronously.
 *  Arguments: preset names and / or HDRI names. `await fx.preload('golden', 'night')`. */
export async function preload(...names) {
  await Promise.all(names.flat().map(n => (P[n] ? loadHdri(P[n].hdri, P[n].tint, P[n].wb || 0) : loadHdri(n))));
}

// =====================================================================================================================
// atmosphere
// =====================================================================================================================
let cur = null, base = null, hooked = false, shotSpec = null;
const envRec = (st) => (st.hdri ? hdriCache.get(hdriKey(st.hdri, st.tint, st.wb)) || null : null);
const keepBase = (st, patch) => { if (base && st.isBase) { base.opts = { ...base.opts, ...patch }; st.tag = JSON.stringify([base.preset, base.opts]); } };
/** The ONE live handle returned by atmosphere(): its fields always describe the atmosphere that is active right now (also after a per-shot switch). */
const AT = {
  /** Re-centre the sun-shadow area: setFocus([x, y, z], radiusMetres). Smaller radius = sharper, more detailed shadows. */
  setFocus(center, radius) { const st = cur; if (!st) return AT; if (center) st.focus.set(...(center.isVector3 ? center.toArray() : center)); if (radius) st.radius = radius;
    st.baseFocus.copy(st.focus); st.baseRadius = st.radius; fitShadow(st); keepBase(st, { focus: st.focus.toArray(), radius: st.radius }); return AT; },
  /** Move the sun / moon: setSun(azimuthDeg, elevationDeg). Redraws the sky and realigns the HDRI. */
  setSun(azimuth, elevation) { const st = cur; if (!st) return AT; st.az = azimuth ?? st.az; st.el = elevation ?? st.el; st.dir.copy(sunVec(st.az, st.el)); if (st.p.glowAz == null) st.skyDir = st.dir; fitShadow(st);
    buildSky(st); AT.sky = st.skyRT.texture; setEnv(st, envRec(st)); follow(camera); keepBase(st, { sunAzimuth: st.az, sunElevation: st.el }); return AT; },
  /** Tone-mapping exposure of the current atmosphere (a shot's own `exposure` still wins). */
  setExposure(e) { const st = cur; if (!st) return AT; renderer.toneMappingExposure = st.exposure = e; keepBase(st, { exposure: e }); return AT; },
};
function clearAtmosphere() {
  if (!cur) return;
  for (const o of [cur.sun, cur.sun?.target, cur.ambient, cur.stars, cur.moon]) if (o && o.parent) o.parent.remove(o);
  if (cur.sun) cur.sun.shadow.dispose();
  cur = null;
}
function fitShadow(st) {
  const L = st.sun; if (!L) return;
  const r = st.radius, c = L.shadow.camera, clip = st.ceiling != null && st.dir.y > .2;
  // `ceiling` (indoor preset): the shadow camera starts just under that height, so a mall / shop ceiling above it cannot block the overhead key light
  const dist = clip ? Math.max(.5, (st.ceiling - st.focus.y) / st.dir.y) : r * 2.2 + 30;
  L.target.position.copy(st.focus); L.position.copy(st.focus).addScaledVector(st.dir, dist); L.target.updateMatrixWorld(); L.updateMatrixWorld();
  c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = clip ? .02 : 1; c.far = clip ? dist + 6 : dist * 2; c.updateProjectionMatrix();
  const texel = 2 * r / L.shadow.mapSize.x;
  L.shadow.bias = -.02 / (c.far - c.near); L.shadow.normalBias = Math.min(.07, Math.max(.014, texel * 2.2)); L.shadow.radius = 1.5; L.shadow.needsUpdate = true;
}
function follow(cam = camera) {
  if (!cur) return;
  const R = cam.far * .9;
  if (cur.stars) { cur.stars.position.copy(cam.position); cur.stars.scale.setScalar(R); cur.stars.updateMatrixWorld(true); }
  if (cur.moon) { cur.moon.position.copy(cam.position).addScaledVector(cur.dir, R * .98); cur.moon.scale.setScalar(R * Math.tan(cur.moonSize * DEG)); cur.moon.lookAt(cam.position); cur.moon.updateMatrixWorld(true); }
}
function setEnv(st, rec) {
  if (rec) { scene.environment = rec.tex; st.env = rec.tex; st.envReady = true;
    const sp = Math.atan2(st.dir.z, st.dir.x); scene.environmentRotation.set(0, rec.sunPhi != null && !st.p.indoor ? rec.sunPhi - sp : 0, 0); }
  else {                                                            // fallback: environment generated from our own sky (or a neutral room indoors)
    const k = st.p.indoor ? 'room' : st.skyRT.texture.userData.key;
    if (!fallbackEnv.has(k)) fallbackEnv.set(k, st.p.indoor ? getPmrem().fromScene(new RoomEnvironment(), .04).texture : getPmrem().fromEquirectangular(st.skyRT.texture).texture);
    scene.environment = fallbackEnv.get(k); st.env = scene.environment; scene.environmentRotation.set(0, 0, 0);
  }
  scene.environmentIntensity = st.envIntensity * (rec || st.p.indoor ? 1 : 1.15);
  if (st.handle) st.handle.env = st.env;
}
function buildSky(st) {
  const o = st.o, p = st.p; let sk = { ...p.sky }, clouds = o.clouds ?? p.clouds;
  if (clouds === true) clouds = p.clouds || .35; if (clouds === false) clouds = 0;
  const bg = o.background ?? p.background ?? 'sky';
  if (bg !== 'sky') {                                               // flat colour or [top, bottom] gradient, still routed through the same HDR path
    const [top, bot] = Array.isArray(bg) && typeof bg[0] !== 'number' ? bg.map(lin) : [lin(bg), lin(bg)];
    sk = { ...sk, zenith: top, horizon: bot, away: bot, ground: bot, glow: 0, disc: 0, opacity: 0, grad: .8 }; clouds = 0;
  }
  st.skyRT = makeSky(sk, st.skyDir, clouds, o.cloudSeed ?? 3.7); st.horizon = sk.horizon.map((v, i) => (v + sk.away[i]) / 2);
  scene.background = st.skyRT.texture; scene.backgroundIntensity = o.skyIntensity ?? 1; scene.backgroundBlurriness = 0; scene.backgroundRotation.set(0, 0, 0);
}
function apply(preset, o) {
  const p = P[preset] || P.morning; if (!P[preset]) console.warn(`fx.atmosphere: unknown preset "${preset}", using "morning"`);
  clearAtmosphere();
  const st = cur = { preset: P[preset] ? preset : 'morning', p, o, envReady: false };
  const az = o.sunAzimuth ?? p.az, el = o.sunElevation ?? p.el;
  st.az = az; st.el = el; st.dir = sunVec(az, el); st.focus = new THREE.Vector3(...(o.focus || [0, 0, 0])); st.radius = o.radius ?? 24; st.baseFocus = st.focus.clone(); st.baseRadius = st.radius;
  st.skyDir = p.glowAz != null ? sunVec(o.glowAzimuth ?? p.glowAz, p.glowEl) : st.dir;   // dusk: the afterglow sits on the horizon, independent of the weak sky key light
  st.night = !!p.night; st.bloom = p.bloom; st.moonSize = o.moonSize ?? 1.5; st.ceiling = o.ceiling ?? p.ceiling ?? null; st.fill = p.fill;
  // sun / moon (indoors: a soft overhead key light standing in for the mall's ceiling lighting)
  const I = o.sunIntensity ?? p.sun, sun = st.sun = new THREE.DirectionalLight(o.sunColor || p.sunColor, I);
  sun.name = 'fx-sun'; sun.castShadow = I > 0 && o.shadows !== false; const ms = o.shadowMapSize ?? p.mapSize; sun.shadow.mapSize.set(ms, ms);
  scene.add(sun); scene.add(sun.target); fitShadow(st);
  // weak sky / ground-bounce fill on top of the image-based light
  const hm = p.hemi, amb = st.ambient = new THREE.HemisphereLight(hm[0], hm[1], o.ambient ?? hm[2]); amb.name = 'fx-ambient'; scene.add(amb);
  buildSky(st);
  if ((o.stars ?? p.stars) && (o.background ?? p.background ?? 'sky') === 'sky') { st.stars = getStars(); scene.add(st.stars); }
  if ((o.moon ?? p.moon) && (o.background ?? p.background ?? 'sky') === 'sky') { st.moon = getMoon(); scene.add(st.moon); }
  // haze
  const fog = o.fog ?? true, dens = fog === true ? p.fog : (typeof fog === 'number' ? fog : 0);
  scene.fog = dens > 0 ? new THREE.FogExp2(new THREE.Color().setRGB(...st.horizon.map(v => Math.min(v, 1.2))), dens) : null;
  renderer.toneMappingExposure = st.exposure = o.exposure ?? p.exposure;
  st.envIntensity = o.envIntensity ?? p.env;
  st.hdri = o.hdri === false ? null : (o.hdri || p.hdri); st.tint = o.hdri && o.hdri !== p.hdri ? (o.envTint || [1, 1, 1]) : (o.envTint || p.tint); st.wb = o.envBalance ?? p.wb ?? 0;
  setEnv(st, envRec(st));
  if (!st.hdri) st.envReady = true;
  if (!hooked) { hooked = true; onBeforeShot(beforeShot); }
  follow(camera);
  for (const g of fills) tuneFill(g);
  Object.assign(AT, { preset: st.preset, sun, ambient: amb, sky: st.skyRT.texture, env: st.env, stars: st.stars || null, moon: st.moon || null, sunDirection: st.dir });
  st.handle = AT;
  return st;
}
function beforeShot(cam, name, spec) {
  shotSpec = spec || null;
  // per-shot atmosphere: { atmosphere: 'night' } or { atmosphere: ['night', { ...opts }] }; shots without the key use the one set by the world
  if (base) {
    const want = spec?.atmosphere ? (Array.isArray(spec.atmosphere) ? spec.atmosphere : [spec.atmosphere, {}]) : [base.preset, base.opts];
    const tag = JSON.stringify(want);
    if (!cur || cur.tag !== tag) { const st = apply(want[0], { focus: base.opts.focus, radius: base.opts.radius, ...want[1] }); st.tag = tag; st.isBase = !spec?.atmosphere;
      if (!st.envReady) console.warn(`fx: shot "${name}" switches to atmosphere "${want[0]}" but its HDRI is not loaded; add  await fx.preload('${want[0]}')  before finish()`); }
    if (spec?.exposure != null) renderer.toneMappingExposure = spec.exposure; else if (spec?.atmosphere) renderer.toneMappingExposure = cur.exposure;
  }
  if (cur) {                                                        // per-shot shadow fitting: { focus: [x, y, z], shadowRadius: 8 }
    const f = spec?.focus, r = spec?.shadowRadius;
    const fx_ = f ? new THREE.Vector3(...f) : cur.baseFocus, rr = r || cur.baseRadius;
    if (!cur.focus.equals(fx_) || cur.radius !== rr) { cur.focus.copy(fx_); cur.radius = rr; fitShadow(cur); }
  }
  follow(cam);
}
/**
 * Sky + image-based light + sun / moon with fitted soft shadows + haze + exposure, from one preset.
 * ASYNC because the HDRI is loaded on demand:  `const atmo = await fx.atmosphere('morning', { focus: [0, 0, 4], radius: 22 });`
 * (Everything except the HDRI is applied synchronously, and the returned promise also carries the handle fields, so a missing `await` degrades gracefully.)
 * presets: 'morning' | 'noon' | 'golden' | 'dusk' | 'night' | 'overcast' | 'indoor'   — options and handle: see lib/API-fx.md
 */
export function atmosphere(preset = 'morning', opts = {}) {
  if (preset && typeof preset === 'object') { opts = preset; preset = opts.preset || 'morning'; }
  const st = apply(preset, opts); base = { preset: st.preset, opts }; st.tag = JSON.stringify([base.preset, base.opts]); st.isBase = true;
  const done = st.envReady ? Promise.resolve(st.handle)
    : loadHdri(st.hdri, st.tint, st.wb).then((rec) => { if (cur === st) { setEnv(st, rec); st.envReady = true; } return st.handle; });
  return Object.assign(done, st.handle);
}

// =====================================================================================================================
// practical lights
// =====================================================================================================================
const place = (o) => { const v = new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0); return v; };
function shadowSetup(L, o, size = 1024) {
  L.castShadow = !!o.shadow; if (!o.shadow) return;
  L.shadow.mapSize.set(o.shadowMapSize || size, o.shadowMapSize || size); L.shadow.bias = -.0006; L.shadow.normalBias = .03; L.shadow.radius = 2;
  if (L.shadow.camera.isPerspectiveCamera) { L.shadow.camera.near = .12; L.shadow.camera.far = o.distance || 14; }
}
/** Omnidirectional practical light (bulb, pendant, lantern). Returns the THREE.PointLight.
 *  { parent = scene, x, y, z, color = '#ffd9a8', intensity = 6 (candela), distance = 10, decay = 2, shadow = false } */
export function lamp(o = {}) {
  const L = new THREE.PointLight(o.color || '#ffd9a8', o.intensity ?? 6, o.distance ?? 10, o.decay ?? 2);
  L.position.copy(place(o)); shadowSetup(L, { ...o, distance: o.distance ?? 10 }, 512); (o.parent || scene).add(L); L.name = 'fx-lamp'; return L;
}
/** Spot light (track spot, downlight, street lamp, shop-window accent). Returns the THREE.SpotLight.
 *  { parent, from = [x, y, z] (or x, y, z), to = straight down to y = 0, angle = 40 (full cone, degrees), penumbra = .6, color = '#ffe2bd', intensity = 40 (candela), distance = 14, decay = 2, shadow = false } */
export function spot(o = {}) {
  const from = o.from || [o.x || 0, o.y ?? 3, o.z || 0], to = o.to || [from[0], 0, from[2]];
  const L = new THREE.SpotLight(o.color || '#ffe2bd', o.intensity ?? 40, o.distance ?? 14, (o.angle ?? 40) * DEG / 2, o.penumbra ?? .6, o.decay ?? 2);
  const par = o.parent || scene; L.position.set(...from); L.target.position.set(...to); par.add(L); par.add(L.target); L.target.updateMatrixWorld();
  shadowSetup(L, { ...o, distance: o.distance ?? 14 }, 1024); L.name = 'fx-spot'; return L;
}
/** Tell the library which objects are under a roof: they then receive only a fraction of the sky's image-based light (which otherwise
 *  shines straight through roofs and makes interiors flat and as bright as outdoors). Sets `envMapIntensity` on every material found under the
 *  given object(s). Materials are shared, so pass interior-only things (floor finish, ceiling, furniture, stations), not a facade that is also seen from outside.
 *  indoors(objectOrArray, k = .45) → number of materials changed. */
export function indoors(objs, k = .45) {
  const seen = new Set();
  for (const ob of (Array.isArray(objs) ? objs : [objs])) if (ob && ob.traverse) ob.traverse((m) => { for (const x of (Array.isArray(m.material) ? m.material : [m.material])) if (x && 'envMapIntensity' in x && !seen.has(x)) { seen.add(x); x.envMapIntensity = k; } });
  return seen.size;
}
let rectInit = false;
const fills = new Set(), _c = new THREE.Color();
function tuneFill(g) {                                               // interior fills follow the active atmosphere (daylight bounce by day, warm and dimmer in the evening)
  const u = g.userData, f = u.follow && cur && cur.fill ? cur.fill : [1, '#ffffff'];
  u.down.intensity = u.intensity * f[0]; u.down.color.set(u.color).multiply(_c.set(f[1]));
  if (u.up) { u.up.intensity = u.intensity * u.bounce * f[0]; u.up.color.set(u.bounceColor).multiply(_c.set(f[1])); }
}
/** Soft bounced daylight / general ceiling lighting for a roofed room, without shadows and without hot spots:
 *  one RectAreaLight just under the ceiling shining down plus one at floor level shining up (floor bounce onto the ceiling).
 *  { parent, x = 0, z = 0 (room centre), ry = 0, w = 6, d = 8 (room size), h = 3.2 (ceiling height), y = 0 (floor level), intensity = .42, color = '#fff6ec',
 *    bounce = 1.5, bounceColor = '#ffffff', inset = .3, follow = true (strength and warmth follow the atmosphere preset, also per shot) }
 *  Returns a Group; userData.down / userData.up are the two lights. Costs 2 real lights. */
export function interiorFill(o = {}) {
  if (!rectInit) { try { RectAreaLightUniformsLib.init(); } catch (e) { console.warn('fx.interiorFill: RectAreaLight init failed', String(e)); } rectInit = true; }
  const { w = 6, d = 8, h = 3.2, intensity = .42, color = '#fff6ec', bounce = 1.5, bounceColor = '#ffffff', inset = .3, follow = true } = o;
  const g = new THREE.Group(); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0; (o.parent || scene).add(g); g.name = 'fx-interiorFill';
  const lw = Math.max(.5, w - 2 * inset), ld = Math.max(.5, d - 2 * inset);
  const down = new THREE.RectAreaLight(color, intensity, lw, ld); down.position.set(0, h - .06, 0); down.rotation.x = -Math.PI / 2; g.add(down);
  Object.assign(g.userData, { down, up: null, lights: [down], intensity, color, bounce, bounceColor, follow, size: { w, h, d }, anchors: { centre: [0, h / 2, 0], ceiling: [0, h, 0] } });
  if (bounce > 0) { const up = new THREE.RectAreaLight(bounceColor, intensity * bounce, lw, ld); up.position.set(0, .04, 0); up.rotation.x = Math.PI / 2; g.add(up); g.userData.up = up; g.userData.lights.push(up); }
  fills.add(g); tuneFill(g); return g;
}

// =====================================================================================================================
// post-processing
// =====================================================================================================================
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.06 }, uContrast: { value: 1.03 }, uVig: { value: .14 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uContrast, uVig; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(.2126, .7152, .0722));
      c.rgb = mix(vec3(l), c.rgb, uSat); c.rgb = (c.rgb - .5) * uContrast + .5;
      vec2 q = (vUv - .5) * vec2(1., .82); c.rgb *= 1. - uVig * smoothstep(.32, .78, length(q)); gl_FragColor = vec4(clamp(c.rgb, 0., 1.), 1.); }`,
};
const isSeeThrough = (m) => Array.isArray(m) ? m.some(x => x && x.visible !== false && isSeeThrough(x)) : !!m && ((m.transparent && (m.opacity < .95 || !m.alphaTest)) || m.transmission > 0 || m.visible === false);
let postState = null;
/**
 * Install post-processing: ambient occlusion (GTAO) → bloom → tone mapping + sRGB → gentle grade (saturation, contrast, vignette) → overlay layer.
 * { ao: true | false | { radius = .6 (m), intensity = 1, samples = 16, thickness = 1 },
 *   bloom: 'auto' | false | { strength, radius, threshold }   ('auto' follows the current atmosphere: barely there by day, visible at dusk / night),
 *   aa: 'auto' ('msaa') | 'fxaa' | 'none', samples = 4,
 *   grade: true | false | { saturation = 1.06, contrast = 1.03, vignette = .14 } }
 * Returns { composer, gtao, bloom, grade, enabled } (set `.enabled = false` to go back to the plain renderer). A shot can skip it with `post: false`.
 */
export function post(opts = {}) {
  const o = { ao: true, bloom: 'auto', aa: 'auto', grade: true, ...opts };
  const st = postState = { enabled: true, composer: null, gtao: null, bloom: null, grade: null, fxaa: null, opts: o };
  const plain = () => { renderer.setRenderTarget(null); renderer.render(scene, camera); };
  try {
    const msaa = (o.aa === 'auto' || o.aa === 'msaa' || o.aa === true) ? Math.min(o.samples ?? 4, renderer.capabilities.maxSamples || 4) : 0;
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa });
    const composer = st.composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
    composer.addPass(new RenderPass(scene, camera));
    if (o.ao) try {
      const a = o.ao === true ? {} : o.ao, gtao = new GTAOPass(scene, camera, W, H);
      gtao.updateGtaoMaterial({ radius: a.radius ?? .7, distanceExponent: 1.2, thickness: a.thickness ?? .45, scale: 2.2 * (a.intensity ?? 1), samples: a.samples ?? 16, distanceFallOff: 1, screenSpaceRadius: false });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1.3, rings: 2, samples: 16 });
      gtao.blendIntensity = 1;
      const ov = gtao.overrideVisibility.bind(gtao);                 // glass, sprites and other see-through things must not occlude
      gtao.overrideVisibility = function () { ov(); scene.traverse((ob) => { if (ob.visible && (ob.isSprite || ((ob.isMesh) && (isSeeThrough(ob.material) || ob.userData.noAO)))) ob.visible = false; }); };
      if (o.debug === 'ao') gtao.output = GTAOPass.OUTPUT.Denoise;
      composer.addPass(gtao); st.gtao = gtao;
    } catch (e) { console.warn('fx.post: ambient occlusion disabled (' + String(e).slice(0, 160) + ')'); }
    if (o.bloom) try {
      const b = new UnrealBloomPass(new THREE.Vector2(W, H), .15, .5, 1.2); composer.addPass(b); st.bloom = b;
    } catch (e) { console.warn('fx.post: bloom disabled (' + String(e).slice(0, 160) + ')'); }
    composer.addPass(new OutputPass());
    if (o.grade) try {
      const gp = new ShaderPass(GRADE), g = o.grade === true ? {} : o.grade;
      gp.uniforms.uSat.value = g.saturation ?? 1.06; gp.uniforms.uContrast.value = g.contrast ?? 1.03; gp.uniforms.uVig.value = g.vignette ?? .14; composer.addPass(gp); st.grade = gp;
    } catch (e) { console.warn('fx.post: grade disabled (' + String(e).slice(0, 160) + ')'); }
    if (o.aa === 'fxaa') try { const f = new ShaderPass(FXAAShader); f.uniforms.resolution.value.set(1 / W, 1 / H); composer.addPass(f); st.fxaa = f; } catch (e) { console.warn('fx.post: fxaa disabled'); }
  } catch (e) { console.warn('fx.post: post-processing unavailable, rendering directly (' + String(e).slice(0, 200) + ')'); st.composer = null; }
  let failed = false;
  setRenderFrame(() => {
    if (!st.composer || !st.enabled || failed || shotSpec?.post === false) { plain(); renderOverlay(); return; }
    const sm = renderer.shadowMap, au = sm.autoUpdate;
    try {
      if (st.bloom) {
        const b = o.bloom === 'auto' || o.bloom === true ? (cur ? cur.bloom : [.12, .5, 1.25]) : [o.bloom.strength ?? .3, o.bloom.radius ?? .5, o.bloom.threshold ?? 1];
        st.bloom.strength = b[0]; st.bloom.radius = b[1]; st.bloom.threshold = b[2]; st.bloom.enabled = b[0] > 0;
      }
      sm.autoUpdate = false; sm.needsUpdate = true;                   // shadow maps are drawn once per frame, not once per pass
      st.composer.render();
    } catch (e) { failed = true; console.warn('fx.post: frame failed, falling back to direct rendering (' + String(e).slice(0, 200) + ')'); sm.autoUpdate = au; plain(); }
    sm.autoUpdate = au;
    renderOverlay();
  });
  return st;
}

// =====================================================================================================================
// finalize
// =====================================================================================================================
/** Light budget used by finalize() for its warnings. */
export const LIGHT_BUDGET = { lights: 14, shadowLights: 3 };
/**
 * Call right before `finish()`. Walks the scene (default) and fixes the usual render-quality problems; safe on any scene, idempotent.
 * { root = scene, anisotropy = 8, tinyShadow = .012 (m; smaller meshes stop casting shadows, 0 = keep all), log = true }
 * Returns counts: { meshes, materials, textures, lights, shadowLights, fixed: {...} }.
 */
export function finalize(o = {}) {
  const top = o.root || scene, aniso = Math.min(o.anisotropy ?? 8, renderer.capabilities.getMaxAnisotropy()), tiny = o.tinyShadow ?? .012;
  const mats = new Map(), texs = new Set(), fixed = { anisotropy: 0, colorSpace: 0, glassShadow: 0, tinyShadow: 0, planeShadow: 0, depthWrite: 0, lightBias: 0, nonCasters: 0 };
  const lightsFound = [], v = new THREE.Vector3();
  const COLOR = ['map', 'emissiveMap', 'sheenColorMap', 'specularColorMap'], DATA = ['normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'alphaMap', 'displacementMap', 'clearcoatNormalMap'];
  let meshes = 0;
  top.traverse((ob) => {
    if (ob.isLight) { lightsFound.push(ob); return; }
    if (ob.isSprite || ob.isPoints || ob.isLine) { if (ob.castShadow) { ob.castShadow = false; fixed.nonCasters++; } }
    if (!(ob.isMesh || ob.isSprite || ob.isPoints || ob.isLine)) return;
    if (ob.isMesh) meshes++;
    const list = Array.isArray(ob.material) ? ob.material : [ob.material];
    const flat = ob.isMesh && ob.geometry && /^(Plane|Circle|Shape|Ring)Geometry$/.test(ob.geometry.type);
    for (const m of list) { if (!m) continue; let r = mats.get(m); if (!r) mats.set(m, r = { flat: true, casts: false }); if (!flat) r.flat = false; if (ob.castShadow) r.casts = true; }
    if (ob.isMesh && ob.castShadow) {
      if (list.every(m => !m || isSeeThrough(m))) { ob.castShadow = false; fixed.glassShadow++; }
      else if (tiny > 0 && !ob.isInstancedMesh && !ob.isSkinnedMesh && ob.geometry) {
        if (!ob.geometry.boundingSphere) ob.geometry.computeBoundingSphere();
        const bs = ob.geometry.boundingSphere;
        if (bs && Number.isFinite(bs.radius)) { ob.updateWorldMatrix(true, false); ob.getWorldScale(v); if (bs.radius * Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < tiny) { ob.castShadow = false; fixed.tinyShadow++; } }
      }
    }
  });
  for (const [m, r] of mats) {
    for (const k of COLOR) { const t = m[k]; if (t && t.isTexture) { texs.add(t);
      if (t.colorSpace === THREE.NoColorSpace && (t.isCanvasTexture || (t.image && (t.image instanceof HTMLImageElement || t.image instanceof HTMLCanvasElement))) && !t.isRenderTargetTexture) { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; m.needsUpdate = true; fixed.colorSpace++; } } }
    for (const k of DATA) { const t = m[k]; if (t && t.isTexture) { texs.add(t); if (t.colorSpace === THREE.SRGBColorSpace && !COLOR.some(c => m[c] === t)) { t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; m.needsUpdate = true; fixed.colorSpace++; } } }
    if (m.transparent && !m.alphaTest && m.opacity < .95 && m.depthWrite && !m.isShaderMaterial) { m.depthWrite = false; fixed.depthWrite++; }
    if (r.flat && r.casts && m.side === THREE.FrontSide && m.shadowSide == null) { m.shadowSide = THREE.DoubleSide; m.needsUpdate = true; fixed.planeShadow++; }   // single-sided planes facing the sun cast no shadow otherwise
  }
  for (const t of texs) {
    if (t.isRenderTargetTexture || t.isDataTexture || t.isCompressedTexture) continue;
    if ((t.anisotropy || 1) < aniso && t.minFilter !== THREE.NearestFilter) { t.anisotropy = aniso; t.needsUpdate = true; fixed.anisotropy++; }
  }
  let shadowLights = 0, real = 0;
  for (const L of lightsFound) {
    if (!L.visible || L.intensity === 0) continue;
    if (!(L.isAmbientLight || L.isHemisphereLight || L.isLightProbe)) real++;
    if (L.castShadow && L.shadow) { shadowLights++;
      if (L.name !== 'fx-sun' && L.shadow.bias === 0 && L.shadow.normalBias === 0) { L.shadow.bias = -.0006; L.shadow.normalBias = .03; fixed.lightBias++; }
      if (L.name !== 'fx-sun' && L.shadow.mapSize.x > 2048) L.shadow.mapSize.set(2048, 2048); }
  }
  if (real > LIGHT_BUDGET.lights) console.warn(`fx.finalize: ${real} real lights (budget ${LIGHT_BUDGET.lights}): every light is evaluated for every pixel, renders get slow. Make fittings emissive-only.`);
  if (shadowLights > LIGHT_BUDGET.shadowLights) console.warn(`fx.finalize: ${shadowLights} shadow-casting lights (budget ${LIGHT_BUDGET.shadowLights} including the sun).`);
  const res = { meshes, materials: mats.size, textures: texs.size, lights: real, shadowLights, fixed };
  if (o.log !== false) console.log(`fx.finalize: ${meshes} meshes, ${mats.size} materials, ${texs.size} textures, ${real} lights (${shadowLights} with shadows); fixed ${JSON.stringify(fixed)}`);
  return res;
}
