// lib/fx.js — Procedural GPU HDR sky + IBL, Malaysian time-of-day atmosphere, shadows, adaptive laptop post-processing.
import { THREE, scene, camera, renderer, W, H, rnd, canvasTex, renderOverlay, setRenderFrame } from './core.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const DEG = Math.PI / 180;

export const PRESETS = ['morning', 'noon', 'golden', 'dusk', 'night', 'overcast', 'indoor'];
const P = {
  morning: {
    az: 42,
    el: 40,
    sunColor: '#fff3e4',
    sun: 2.65,
    env: 0.32,
    exposure: 0.78,
    mapSize: 2048,
    fill: [1.05, '#ffffff'],
    lampBoost: 0.75,
    hemi: ['#cfe2ff', '#c9b79c', 0.22],
    fog: 0.0022,
    clouds: 0.34,
    bloom: [0.09, 0.48, 1.25],
    sky: {
      zenith: [0.085, 0.24, 0.7],
      horizon: [0.66, 0.8, 1.0],
      away: [0.52, 0.7, 0.98],
      ground: [0.5, 0.53, 0.52],
      sunCol: [1, 0.9, 0.74],
      glow: 1,
      disc: 40,
      lit: [1.3, 1.28, 1.24],
      dark: [0.6, 0.67, 0.8],
      grad: 0.42,
      opacity: 0.95,
    },
  },
  noon: {
    az: 20,
    el: 68,
    sunColor: '#fffaf0',
    sun: 2.8,
    env: 0.34,
    exposure: 0.72,
    mapSize: 2048,
    fill: [1.15, '#ffffff'],
    lampBoost: 0.6,
    hemi: ['#d6e6ff', '#d2c2a8', 0.2],
    fog: 0.0016,
    clouds: 0.28,
    bloom: [0.08, 0.45, 1.3],
    sky: {
      zenith: [0.07, 0.22, 0.72],
      horizon: [0.64, 0.8, 1.02],
      away: [0.64, 0.8, 1.0],
      ground: [0.52, 0.55, 0.54],
      sunCol: [1, 0.97, 0.9],
      glow: 0.8,
      disc: 50,
      lit: [1.2, 1.2, 1.18],
      dark: [0.7, 0.75, 0.85],
      grad: 0.55,
      opacity: 0.95,
    },
  },
  golden: {
    az: -52,
    el: 13,
    sunColor: '#ffb066',
    sun: 2.55,
    env: 0.28,
    exposure: 0.96,
    mapSize: 2048,
    fill: [0.82, '#ffe4c4'],
    lampBoost: 1.15,
    hemi: ['#c9c2f0', '#d89a66', 0.2],
    fog: 0.0028,
    clouds: 0.46,
    bloom: [0.16, 0.55, 1.08],
    sky: {
      zenith: [0.16, 0.26, 0.58],
      horizon: [1.35, 0.66, 0.26],
      away: [0.62, 0.5, 0.66],
      ground: [0.42, 0.34, 0.32],
      sunCol: [1.2, 0.62, 0.22],
      glow: 1.5,
      disc: 30,
      lit: [1.5, 0.82, 0.5],
      dark: [0.5, 0.36, 0.5],
      grad: 0.42,
      opacity: 0.92,
    },
  },
  dusk: {
    az: -30,
    el: 55,
    glowAz: 200,
    glowEl: -3,
    sunColor: '#bcc4e0',
    sun: 0.22,
    env: 0.14,
    exposure: 0.94,
    mapSize: 1024,
    fill: [0.58, '#ffdcb6'],
    lampBoost: 1.25,
    hemi: ['#8a96c0', '#3b3842', 0.14],
    fog: 0.0028,
    clouds: 0.4,
    bloom: [0.16, 0.48, 1.12],
    night: true,
    sky: {
      zenith: [0.02, 0.042, 0.15],
      horizon: [0.95, 0.4, 0.2],
      away: [0.07, 0.1, 0.24],
      ground: [0.05, 0.055, 0.09],
      sunCol: [0.9, 0.4, 0.2],
      glow: 0.5,
      disc: 0,
      lit: [0.2, 0.15, 0.24],
      dark: [0.03, 0.04, 0.1],
      grad: 0.34,
      opacity: 0.85,
      band: 11,
    },
  },
  night: {
    az: 160,
    el: 32,
    sunColor: '#a9c1ff',
    sun: 0.35,
    env: 0.12,
    exposure: 0.92,
    mapSize: 1024,
    fill: [0.46, '#ffd8ae'],
    lampBoost: 1.25,
    hemi: ['#3b4f8c', '#15141c', 0.16],
    fog: 0.0024,
    clouds: 0.26,
    bloom: [0.16, 0.46, 1.18],
    night: true,
    stars: 1,
    moon: true,
    sky: {
      zenith: [0.004, 0.008, 0.028],
      horizon: [0.03, 0.045, 0.1],
      away: [0.022, 0.034, 0.085],
      ground: [0.01, 0.012, 0.022],
      sunCol: [0.55, 0.68, 1],
      glow: 0.1,
      disc: 0,
      lit: [0.075, 0.095, 0.16],
      dark: [0.008, 0.012, 0.03],
      grad: 0.5,
      opacity: 0.8,
    },
  },
};

const RAIN_SKY_DAY = {
  zenith: [0.18, 0.23, 0.31],
  horizon: [0.44, 0.49, 0.56],
  away: [0.36, 0.41, 0.48],
  ground: [0.24, 0.26, 0.29],
  sunCol: [0.62, 0.66, 0.72],
  glow: 0.12,
  disc: 0,
  lit: [0.56, 0.60, 0.66],
  dark: [0.22, 0.25, 0.30],
  grad: 0.48,
  opacity: 0.96,
};

const SKY_FS = /* glsl */ `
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
  vec3 hz = mix(uAway, uHorizon, pow(az, 1.6) * exp(-y * uBand));
  vec3 col = mix(hz, uZenith, pow(y, uGrad));
  col = mix(col, hz, exp(-y * 10.) * .55);
  float cg = max(dot(d, s), 0.);
  col += uSunCol * uGlow * (pow(cg, 6.) * .16 + pow(cg, 48.) * .4 + pow(cg, 700.) * 2.2);
  col += uSunCol * uDisc * smoothstep(.99972, .99990, cg);
  if (uClouds > 0. && d.y > -.01) {
    vec2 p = d.xz / (d.y + .16) * 1.25 + vec2(uSeed, uSeed * .37);
    float n = fbm(p), cover = mix(.74, .3, uClouds);
    float dens = smoothstep(cover, cover + .17, n);
    float n2 = fbm(p + sa * .3);
    float lit = clamp((n - n2) * 2.6 + .62, 0., 1.);
    vec3 cc = mix(uDark, uLit, lit);
    cc = mix(cc, uDark, smoothstep(.55, 1., dens) * .3);
    cc += uSunCol * uGlow * pow(cg, 5.) * .22;
    cc = mix(cc, hz, exp(-y * 7.) * .7);
    col = mix(col, cc, dens * uOpacity * smoothstep(0., .09, d.y));
  }
  if (d.y < 0.) col = mix(col, uGround, smoothstep(0., -.22, d.y));
  gl_FragColor = vec4(max(col, vec3(0.)), 1.);
}`;

let skyQuad = null;
let pmrem = null;
let starPts = null;
let moonMesh = null;
let cur = null;
let postState = null;
let rectInit = false;
let rainWeather = false;

const skyCache = new Map();
const fallbackEnv = new Map();
const fills = new Set();
const lamps = new Set();
const _c = new THREE.Color();

const getPmrem = () => (pmrem ||= new THREE.PMREMGenerator(renderer));
const sunVec = (az, el) =>
  new THREE.Vector3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG));

function makeSky(sk, dir, clouds, seed) {
  const key = JSON.stringify([sk, dir.toArray().map((v) => +v.toFixed(4)), clouds, seed]);
  if (skyCache.has(key)) return skyCache.get(key);
  if (!skyQuad) {
    skyQuad = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: Object.fromEntries(
          ['uSun', 'uZenith', 'uHorizon', 'uAway', 'uGround', 'uSunCol', 'uLit', 'uDark']
            .map((k) => [k, { value: new THREE.Vector3() }])
            .concat(['uGlow', 'uDisc', 'uClouds', 'uOpacity', 'uGrad', 'uSeed', 'uSunDip', 'uBand'].map((k) => [k, { value: 0 }])),
        ),
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: SKY_FS,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
  }
  const u = skyQuad.material.uniforms;
  u.uSun.value.copy(dir);
  u.uZenith.value.fromArray(sk.zenith);
  u.uHorizon.value.fromArray(sk.horizon);
  u.uAway.value.fromArray(sk.away);
  u.uGround.value.fromArray(sk.ground);
  u.uSunCol.value.fromArray(sk.sunCol);
  u.uLit.value.fromArray(sk.lit);
  u.uDark.value.fromArray(sk.dark);
  u.uGlow.value = sk.glow;
  u.uDisc.value = sk.disc;
  u.uClouds.value = clouds;
  u.uOpacity.value = sk.opacity;
  u.uGrad.value = sk.grad;
  u.uSeed.value = seed;
  u.uSunDip.value = sk.sunDip || 0;
  u.uBand.value = sk.band || 0;
  const rt = new THREE.WebGLRenderTarget(1024, 512, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearFilter,
    generateMipmaps: false,
  });
  const prev = renderer.getRenderTarget(),
    ac = renderer.autoClear;
  renderer.autoClear = true;
  renderer.setRenderTarget(rt);
  skyQuad.render(renderer);
  renderer.setRenderTarget(prev);
  renderer.autoClear = ac;
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  rt.texture.userData.key = key;
  skyCache.set(key, rt);
  return rt;
}

function getStars() {
  if (starPts) return starPts;
  const n = 1400,
    pos = new Float32Array(n * 3),
    col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = rnd() * 0.98 + 0.015,
      a = rnd() * Math.PI * 2,
      r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    const b = Math.pow(rnd(), 3.2) * 1.5 + 0.22,
      t = rnd(),
      fade = Math.min(1, y * 5 + 0.15);
    col.set([b * (0.82 + 0.3 * t) * fade, b * 0.92 * fade, b * (1.12 - 0.3 * t) * fade], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  starPts = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      size: 2.1,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  starPts.frustumCulled = false;
  starPts.renderOrder = -10;
  return starPts;
}

function getMoon() {
  if (moonMesh) return moonMesh;
  const t = canvasTex(256, 256, (g, w) => {
    const c = w / 2,
      R = w * 0.47;
    g.clearRect(0, 0, w, w);
    const gr = g.createRadialGradient(c - R * 0.2, c - R * 0.25, R * 0.1, c, c, R);
    gr.addColorStop(0, '#fffdf2');
    gr.addColorStop(0.8, '#eef0ea');
    gr.addColorStop(1, '#cfd6dc');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(c, c, R, 0, 7);
    g.fill();
  });
  moonMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1, 36),
    new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      color: new THREE.Color(1.6, 1.6, 1.6),
    }),
  );
  moonMesh.castShadow = moonMesh.receiveShadow = false;
  moonMesh.frustumCulled = false;
  moonMesh.renderOrder = -9;
  return moonMesh;
}

function clearAtmosphere() {
  if (!cur) return;
  for (const o of [cur.sun, cur.sun?.target, cur.ambient, cur.stars, cur.moon]) {
    if (o && o.parent) o.parent.remove(o);
  }
  if (cur.sun) cur.sun.shadow.dispose();
  cur = null;
}

function fitShadow(st) {
  const L = st.sun;
  if (!L) return;
  const r = st.radius,
    c = L.shadow.camera;
  const dist = r * 2.2 + 30;
  L.target.position.copy(st.focus);
  L.position.copy(st.focus).addScaledVector(st.dir, dist);
  L.target.updateMatrixWorld();
  L.updateMatrixWorld();
  c.left = -r;
  c.right = r;
  c.top = r;
  c.bottom = -r;
  c.near = 1;
  c.far = dist * 2;
  c.updateProjectionMatrix();
  const texel = (2 * r) / L.shadow.mapSize.x;
  L.shadow.bias = -0.02 / (c.far - c.near);
  L.shadow.normalBias = Math.min(0.06, Math.max(0.014, texel * 2.0));
  L.shadow.radius = 1.6;
  L.shadow.needsUpdate = true;
}

export function followSkyCamera(cam = camera) {
  if (!cur || !cam) return;
  const R = cam.far * 0.88;
  if (cur.stars) {
    cur.stars.position.copy(cam.position);
    cur.stars.scale.setScalar(R);
    cur.stars.updateMatrixWorld(true);
  }
  if (cur.moon) {
    cur.moon.position.copy(cam.position).addScaledVector(cur.dir, R * 0.96);
    cur.moon.scale.setScalar(R * Math.tan(1.5 * DEG));
    cur.moon.lookAt(cam.position);
    cur.moon.updateMatrixWorld(true);
  }
}

function tuneFill(g) {
  const u = g.userData,
    f = u.follow && cur && cur.fill ? cur.fill : [1, '#ffffff'];
  u.down.intensity = u.intensity * f[0];
  u.down.color.set(u.color).multiply(_c.set(f[1]));
  if (u.up) {
    u.up.intensity = u.intensity * u.bounce * f[0];
    u.up.color.set(u.bounceColor).multiply(_c.set(f[1]));
  }
}

function tuneLamps() {
  const boost = (cur?.p?.lampBoost ?? 1) * (rainWeather && !cur?.p?.night ? 1.18 : 1);
  for (const L of lamps) {
    L.intensity = (L.userData.baseIntensity ?? 8) * boost;
  }
}

function applySkyAndWeather(st) {
  const p = st.p;
  const opts = st.o || {};
  const overcastDay = rainWeather && !p.night;
  const skySpec = overcastDay ? RAIN_SKY_DAY : p.sky;
  const clouds = rainWeather ? Math.max(p.clouds, 0.88) : p.clouds;

  st.skyRT = makeSky(skySpec, st.skyDir, clouds, 3.7);
  st.horizon = skySpec.horizon.map((v, i) => (v + skySpec.away[i]) / 2);
  scene.background = st.skyRT.texture;
  scene.backgroundIntensity = rainWeather && p.night ? 0.82 : 1;

  const envKey = st.skyRT.texture.userData.key;
  if (!fallbackEnv.has(envKey)) {
    const rt = getPmrem().fromEquirectangular(st.skyRT.texture);
    fallbackEnv.set(envKey, rt);
  }
  scene.environment = fallbackEnv.get(envKey).texture;
  scene.environmentIntensity = (opts.envIntensity ?? p.env) * (overcastDay ? 0.78 : 1);

  if (st.sun) {
    const baseSun = opts.sunIntensity ?? p.sun;
    st.sun.intensity = overcastDay ? baseSun * 0.34 : rainWeather ? baseSun * 0.6 : baseSun;
    st.sun.color.set(overcastDay ? '#d8e3f2' : opts.sunColor || p.sunColor);
  }
  if (st.ambient) {
    const hm = p.hemi;
    st.ambient.color.set(overcastDay ? '#a8b7cc' : hm[0]);
    st.ambient.groundColor.set(overcastDay ? '#6d7278' : hm[1]);
    st.ambient.intensity = (opts.ambient ?? hm[2]) * (overcastDay ? 1.45 : 1);
  }
  if (st.stars) st.stars.visible = !rainWeather;
  if (st.moon) st.moon.visible = !rainWeather;

  const fogDensity = rainWeather ? Math.max(p.fog, 0.0052) : p.fog;
  scene.fog = fogDensity > 0 ? new THREE.FogExp2(new THREE.Color().setRGB(...st.horizon.map((v) => Math.min(v, 1.2))), fogDensity) : null;
  renderer.toneMappingExposure = (opts.exposure ?? p.exposure) * (overcastDay ? 1.06 : 1);
  tuneLamps();
}

export function setRainSky(raining) {
  const next = !!raining;
  if (rainWeather === next) return;
  rainWeather = next;
  if (cur && scene && renderer) {
    applySkyAndWeather(cur);
  }
}

export function atmosphere(preset = 'morning', opts = {}) {
  const p = P[preset] || P.morning;
  clearAtmosphere();
  const st = (cur = { preset: P[preset] ? preset : 'morning', p, o: opts });
  const az = opts.sunAzimuth ?? p.az,
    el = opts.sunElevation ?? p.el;
  st.dir = sunVec(az, el);
  st.focus = new THREE.Vector3(...(opts.focus || [0, 0, -6]));
  st.radius = opts.radius ?? 24;
  st.skyDir = p.glowAz != null ? sunVec(p.glowAz, p.glowEl) : st.dir;
  st.bloom = p.bloom;
  st.fill = p.fill;

  const I = opts.sunIntensity ?? p.sun;
  const sun = (st.sun = new THREE.DirectionalLight(opts.sunColor || p.sunColor, I));
  sun.name = 'fx-sun';
  sun.castShadow = I > 0 && opts.shadows !== false;
  const ms = opts.shadowMapSize ?? p.mapSize;
  sun.shadow.mapSize.set(ms, ms);
  scene.add(sun);
  scene.add(sun.target);
  fitShadow(st);

  const hm = p.hemi;
  const amb = (st.ambient = new THREE.HemisphereLight(hm[0], hm[1], opts.ambient ?? hm[2]));
  scene.add(amb);

  if (p.stars) {
    st.stars = getStars();
    scene.add(st.stars);
  }
  if (p.moon) {
    st.moon = getMoon();
    scene.add(st.moon);
  }

  applySkyAndWeather(st);
  followSkyCamera(camera);
  for (const g of fills) tuneFill(g);
  return st;
}

export function lamp(o = {}) {
  const baseIntensity = o.intensity ?? 6;
  const L = new THREE.PointLight(o.color || '#ffd9a8', baseIntensity, o.distance ?? 10, o.decay ?? 2);
  L.position.set(o.x || 0, o.y || 0, o.z || 0);
  L.castShadow = false;
  L.userData.baseIntensity = baseIntensity;
  (o.parent || scene).add(L);
  lamps.add(L);
  tuneLamps();
  return L;
}

export function indoors(objs, k = 0.45) {
  const seen = new Set();
  for (const ob of Array.isArray(objs) ? objs : [objs]) {
    if (ob && ob.traverse) {
      ob.traverse((m) => {
        for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
          if (x && 'envMapIntensity' in x && !seen.has(x)) {
            seen.add(x);
            x.envMapIntensity = k;
          }
        }
      });
    }
  }
  return seen.size;
}

export function interiorFill(o = {}) {
  if (!rectInit) {
    try {
      RectAreaLightUniformsLib.init();
    } catch {}
    rectInit = true;
  }
  const { w = 6, d = 8, h = 3.2, intensity = 0.45, color = '#fff6ec', bounce = 1.5, bounceColor = '#ffffff', inset = 0.3, follow = true } = o;
  const g = new THREE.Group();
  g.position.set(o.x || 0, o.y || 0, o.z || 0);
  g.rotation.y = o.ry || 0;
  (o.parent || scene).add(g);
  const lw = Math.max(0.5, w - 2 * inset),
    ld = Math.max(0.5, d - 2 * inset);
  const down = new THREE.RectAreaLight(color, intensity, lw, ld);
  down.position.set(0, h - 0.06, 0);
  down.rotation.x = -Math.PI / 2;
  g.add(down);
  Object.assign(g.userData, { down, up: null, intensity, color, bounce, bounceColor, follow });
  if (bounce > 0) {
    const up = new THREE.RectAreaLight(bounceColor, intensity * bounce, lw, ld);
    up.position.set(0, 0.04, 0);
    up.rotation.x = Math.PI / 2;
    g.add(up);
    g.userData.up = up;
  }
  fills.add(g);
  tuneFill(g);
  return g;
}

const GRADE = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.07 }, uContrast: { value: 1.03 }, uVig: { value: 0.12 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uContrast, uVig; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(.2126, .7152, .0722));
      c.rgb = mix(vec3(l), c.rgb, uSat); c.rgb = (c.rgb - .5) * uContrast + .5;
      vec2 q = (vUv - .5) * vec2(1., .82); c.rgb *= 1. - uVig * smoothstep(.36, .82, length(q)); gl_FragColor = vec4(clamp(c.rgb, 0., 1.), 1.); }`,
};

const isSeeThrough = (m) =>
  Array.isArray(m)
    ? m.some((x) => x && x.visible !== false && isSeeThrough(x))
    : !!m && ((m.transparent && (m.opacity < 0.95 || !m.alphaTest)) || m.transmission > 0 || m.visible === false);

export function post(quality = 'high') {
  disposePostOnly();
  const st = (postState = { quality, enabled: quality !== 'eco', composer: null, gtao: null, bloom: null, grade: null, interacting: false });
  const plain = () => {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  };

  if (quality !== 'eco') {
    try {
      const msaa = Math.min(4, renderer.capabilities.maxSamples || 4);
      const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa });
      const composer = (st.composer = new EffectComposer(renderer, rt));
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      composer.setSize(W, H);
      composer.addPass(new RenderPass(scene, camera));

      if (quality === 'ultra') {
        try {
          const gtao = new GTAOPass(scene, camera, Math.round(W * 0.75), Math.round(H * 0.75));
          gtao.updateGtaoMaterial({ radius: 0.65, distanceExponent: 1.2, thickness: 0.45, scale: 1.9, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
          gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1.3, rings: 2, samples: 12 });
          gtao.blendIntensity = 0.85;
          const ov = gtao.overrideVisibility.bind(gtao);
          gtao.overrideVisibility = function () {
            ov();
            scene.traverse((ob) => {
              if (ob.visible && (ob.isSprite || (ob.isMesh && (isSeeThrough(ob.material) || ob.userData.noAO)))) ob.visible = false;
            });
          };
          composer.addPass(gtao);
          st.gtao = gtao;
        } catch (e) {
          console.warn('fx.post GTAO disabled:', e);
        }
      }

      const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.12, 0.5, 1.22);
      composer.addPass(bloom);
      st.bloom = bloom;

      composer.addPass(new OutputPass());

      const gp = new ShaderPass(GRADE);
      composer.addPass(gp);
      st.grade = gp;
    } catch (e) {
      console.warn('fx.post falling back to direct render:', e);
      st.composer = null;
    }
  }

  let failed = false;
  setRenderFrame(() => {
    if (!st.composer || !st.enabled || failed) {
      plain();
      renderOverlay();
      return;
    }
    const sm = renderer.shadowMap,
      au = sm.autoUpdate;
    try {
      if (st.gtao) {
        st.gtao.enabled = true;
        st.gtao.blendIntensity = st.interacting ? 0.65 : 0.85;
      }
      if (st.bloom && cur?.bloom) {
        st.bloom.strength = cur.bloom[0];
        st.bloom.radius = cur.bloom[1];
        st.bloom.threshold = cur.bloom[2];
        st.bloom.enabled = cur.bloom[0] > 0;
      }
      sm.autoUpdate = false;
      sm.needsUpdate = true;
      st.composer.render();
    } catch {
      failed = true;
      sm.autoUpdate = au;
      plain();
    }
    sm.autoUpdate = au;
    renderOverlay();
  });
  return st;
}

export function setPostInteracting(interacting) {
  if (postState) postState.interacting = interacting;
}

export function resizePost(w, h) {
  if (!postState?.composer) return;
  postState.composer.setSize(w, h);
  if (postState.bloom) {
    if (typeof postState.bloom.setSize === 'function') postState.bloom.setSize(w, h);
    else postState.bloom.resolution.set(w, h);
  }
  if (postState.gtao) postState.gtao.setSize(Math.round(w * 0.75), Math.round(h * 0.75));
}

function disposePostOnly() {
  if (!postState) return;
  try {
    postState.gtao?.dispose?.();
    postState.bloom?.dispose?.();
    postState.composer?.dispose?.();
  } catch {}
  postState = null;
}

export function finalize(o = {}) {
  const top = o.root || scene;
  const aniso = Math.min(o.anisotropy ?? 8, renderer.capabilities.getMaxAnisotropy());
  const tiny = o.tinyShadow ?? 0.014;
  const mats = new Map(),
    texs = new Set(),
    v = new THREE.Vector3();
  const COLOR = ['map', 'emissiveMap', 'sheenColorMap', 'specularColorMap'];
  const DATA = ['normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'alphaMap', 'displacementMap', 'clearcoatNormalMap'];

  top.traverse((ob) => {
    if (ob.isLight) return;
    if (ob.isSprite || ob.isPoints || ob.isLine) {
      ob.castShadow = false;
      return;
    }
    if (!ob.isMesh) return;
    const list = Array.isArray(ob.material) ? ob.material : [ob.material];
    const flat = ob.geometry && /^(Plane|Circle|Shape|Ring)Geometry$/.test(ob.geometry.type);
    for (const m of list) {
      if (!m) continue;
      let r = mats.get(m);
      if (!r) mats.set(m, (r = { flat: true, casts: false }));
      if (!flat) r.flat = false;
      if (ob.castShadow) r.casts = true;
    }
    if (ob.castShadow) {
      if (list.every((m) => !m || isSeeThrough(m))) ob.castShadow = false;
      else if (tiny > 0 && !ob.isInstancedMesh && !ob.isSkinnedMesh && ob.geometry) {
        if (!ob.geometry.boundingSphere) ob.geometry.computeBoundingSphere();
        const bs = ob.geometry.boundingSphere;
        if (bs && Number.isFinite(bs.radius)) {
          ob.updateWorldMatrix(true, false);
          ob.getWorldScale(v);
          if (bs.radius * Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < tiny) ob.castShadow = false;
        }
      }
    }
  });
  for (const [m, r] of mats) {
    for (const k of COLOR) {
      const t = m[k];
      if (t && t.isTexture) {
        texs.add(t);
        if (t.colorSpace === THREE.NoColorSpace && (t.isCanvasTexture || t.image) && !t.isRenderTargetTexture) {
          t.colorSpace = THREE.SRGBColorSpace;
          t.needsUpdate = true;
          m.needsUpdate = true;
        }
      }
    }
    for (const k of DATA) {
      const t = m[k];
      if (t && t.isTexture) {
        texs.add(t);
        if (t.colorSpace === THREE.SRGBColorSpace && !COLOR.some((c) => m[c] === t)) {
          t.colorSpace = THREE.NoColorSpace;
          t.needsUpdate = true;
          m.needsUpdate = true;
        }
      }
    }
    if (m.transparent && !m.alphaTest && m.opacity < 0.95 && m.depthWrite && !m.isShaderMaterial) m.depthWrite = false;
    if (r.flat && r.casts && m.side === THREE.FrontSide && m.shadowSide == null) {
      m.shadowSide = THREE.DoubleSide;
      m.needsUpdate = true;
    }
  }
  for (const t of texs) {
    if (t.isRenderTargetTexture || t.isDataTexture || t.isCompressedTexture) continue;
    if ((t.anisotropy || 1) < aniso && t.minFilter !== THREE.NearestFilter) {
      t.anisotropy = aniso;
      t.needsUpdate = true;
    }
  }
}

export function disposeFx() {
  rainWeather = false;
  disposePostOnly();
  clearAtmosphere();
  for (const rt of skyCache.values()) rt?.dispose?.();
  skyCache.clear();
  for (const rt of fallbackEnv.values()) rt?.dispose?.();
  fallbackEnv.clear();
  fills.clear();
  lamps.clear();
  if (skyQuad) {
    skyQuad.material?.dispose?.();
    skyQuad.dispose?.();
    skyQuad = null;
  }
  if (pmrem) {
    pmrem.dispose();
    pmrem = null;
  }
  if (starPts) {
    starPts.geometry?.dispose?.();
    starPts.material?.dispose?.();
    starPts = null;
  }
  if (moonMesh) {
    moonMesh.geometry?.dispose?.();
    moonMesh.material?.map?.dispose?.();
    moonMesh.material?.dispose?.();
    moonMesh = null;
  }
}
