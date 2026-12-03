// lib/town.js — ready-made surrounding buildings: shoplot rows, houses, mall interior shell, skyline, small local structures.
// Imports ONLY from ./core.js (never from other lib files). Conventions: lib/API-core.md · reference: lib/API-town.md
// Every building is built into a Batch (geometry merged per material), so a detailed neighbour costs about 10–25 draw calls.
import { THREE, scene, FONT_SANS, FONT_SERIF, mat, box, cyl, sph, root, canvasTex, textTex, panel, rnd, shade, grassTex } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ------------------------------------------------------------------ batching
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function worldUV(g, s) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / s, p.getZ(i) / s); else if (ax > az) uv.setXY(i, p.getZ(i) / s, p.getY(i) / s); else uv.setXY(i, p.getX(i) / s, p.getY(i) / s);
  }
}
class Batch {
  constructor() { this.map = new Map(); this.xf = null; }
  /** add geometry with material m at x,y,z. o: { rx, ry, rz, sc:[x,y,z], uv:[su,sv] (multiply the geometry's own uv), seg } */
  add(m, geo, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (o.uv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * o.uv[0], uv.getY(i) * o.uv[1]); }
    if (o.uvAt) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, o.uvAt[0], o.uvAt[1]); }
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); if (o.sc) _s.set(...o.sc); else _s.set(1, 1, 1);
    g.applyMatrix4(_m.compose(_p, _q, _s)); if (this.xf) g.applyMatrix4(this.xf);
    if (m.userData.wuv && !o.uv) worldUV(g, m.userData.wuv);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    let a = this.map.get(m); if (!a) this.map.set(m, a = []); a.push(g); return this;
  }
  box(m, w, h, d, x, y, z, o) { return this.add(m, new THREE.BoxGeometry(w, h, d), x, y, z, o); }
  cyl(m, rt, rb, h, x, y, z, o = {}) { return this.add(m, new THREE.CylinderGeometry(rt, rb, h, o.seg || 12), x, y, z, o); }
  sph(m, r, x, y, z, o = {}) { return this.add(m, new THREE.SphereGeometry(r, o.seg || 12, 8), x, y, z, o); }
  /** run fn with every added piece additionally transformed by (x,y,z,ry) */
  at(x, y, z, ry, fn) { const old = this.xf; const t = new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z); this.xf = old ? old.clone().multiply(t) : t; fn(); this.xf = old; return this; }
  build(parent) {
    for (const [m, arr] of this.map) { const me = new THREE.Mesh(mergeGeometries(arr, false), m); me.castShadow = !m.userData.noShadow; me.receiveShadow = true; parent.add(me); }
    this.map.clear(); return parent;
  }
}

// ------------------------------------------------------------------ textures + materials (lazy, cached)
const _lazies = [];
const lazy = (f) => { let v; _lazies.push(() => { v = undefined; }); return () => v ?? (v = f()); };
const _nightMats = [];
const trackNight = (matRef, dayVal, nightVal, onToggle = null) => { _nightMats.push({ mat: matRef, dayVal, nightVal, onToggle }); return matRef; };
let _townNight = false;
const wrap = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
const T = {
  plaster: lazy(() => wrap(canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f2f1ee'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '40,34,28'},${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 6); }
    for (let i = 0; i < 22; i++) { const x = rnd() * w, y = rnd() * h, l = 50 + rnd() * 200, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(70,60,48,.10)'); gr.addColorStop(1, 'rgba(70,60,48,0)'); g.fillStyle = gr; g.fillRect(x, y, 3 + rnd() * 9, l); }
  }))),
  roofTile: lazy(() => wrap(canvasTex(512, 512, (g, w, h) => {
    for (let r = 0; r < 8; r++) for (let c = -1; c < 9; c++) { const x = c * 64 + (r % 2) * 32, y = r * 64, v = 208 + rnd() * 26;
      const gr = g.createLinearGradient(0, y, 0, y + 64); gr.addColorStop(0, grey(v * .72)); gr.addColorStop(.18, grey(v)); gr.addColorStop(.8, grey(v * .93)); gr.addColorStop(1, grey(v * .7)); g.fillStyle = gr; g.fillRect(x, y, 64, 64);
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, 3, 64); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 26, y, 12, 64); }
  }))),
  zinc: lazy(() => wrap(canvasTex(256, 256, (g, w, h) => {
    for (let x = 0; x < w; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, grey(150)); gr.addColorStop(.5, grey(238)); gr.addColorStop(1, grey(150)); g.fillStyle = gr; g.fillRect(x, 0, 32, h); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,70,40,${rnd() * .10})`; g.fillRect(rnd() * w, rnd() * h, 10 + rnd() * 50, 20 + rnd() * 90); }
  }))),
  slats: lazy(() => wrap(canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, grey(245)); gr.addColorStop(.75, grey(190)); gr.addColorStop(1, grey(110)); g.fillStyle = gr; g.fillRect(0, y, w, 32); }
  }))),
  boards: lazy(() => wrap(canvasTex(512, 512, (g, w, h) => {
    for (let x = 0; x < w; x += 64) { const v = 200 + rnd() * 50; g.fillStyle = grey(v); g.fillRect(x, 0, 64, h); g.strokeStyle = 'rgba(0,0,0,.07)';
      for (let i = 0; i < 7; i++) { const xx = x + 6 + rnd() * 52; g.beginPath(); g.moveTo(xx, 0); g.bezierCurveTo(xx + 5, h * .3, xx - 5, h * .6, xx + 2, h); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 3, 0, 2, h); }
  }))),
  pave: lazy(() => wrap(canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = grey(205 + rnd() * 36); g.fillRect(i * 64, j * 64, 64, 64); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(i * 64, j * 64, 64, 2); g.fillRect(i * 64, j * 64, 2, 64); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
  }))),
  mallTile: lazy(() => wrap(canvasTex(512, 512, (g, w, h) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = grey(232 + rnd() * 18); g.fillRect(i * 128, j * 128, 128, 128); }
    g.strokeStyle = 'rgba(120,100,80,.10)'; for (let i = 0; i < 60; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60, y + 20, x + 90, y - 30, x + 160, y + 10); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.20)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 128, 0, 2, h); g.fillRect(0, i * 128, w, 2); }
  }))),
  grass: lazy(() => { const t = grassTex([1, 1]); return wrap(t); }),
  hedge: lazy(() => wrap(canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#35602f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) { const v = rnd(); g.fillStyle = v < .4 ? 'rgba(24,52,24,.55)' : v < .85 ? 'rgba(66,112,54,.6)' : 'rgba(98,142,72,.55)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.5 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() * 3.14, 0, 7); g.fill(); } }))),
};
const _mc = new Map();
const M = (key, make) => { let m = _mc.get(key); if (!m) { m = make(); _mc.set(key, m); } return m; };
const tiled = (key, tex, s, color, o = {}) => M(`${key}|${color}|${s}`, () => { const m = new THREE.MeshStandardMaterial({ map: tex(), color, roughness: .85, ...o }); m.userData.wuv = s; return m; });
const plaster = (c) => tiled('pl', T.plaster, 5, c, { roughness: .92 });
const roofTile = (c) => tiled('rt', T.roofTile, 2.4, c, { roughness: .8 });
const zinc = (c) => tiled('zn', T.zinc, 1.2, c, { roughness: .45, metalness: .55 });
const slats = (c) => tiled('sl', T.slats, .8, c, { roughness: .5, metalness: .45 });
const boards = (c) => tiled('bd', T.boards, 1.2, c, { roughness: .85 });
const pave = (c) => tiled('pv', T.pave, 1.6, c, { roughness: .9 });
const flat = (c, r = .7, me = 0) => M(`f|${c}|${r}|${me}`, () => mat(c, { roughness: r, metalness: me }));
const glassM = () => M('glass', () => mat('#22313b', { roughness: .08, metalness: .75, envMapIntensity: 1.3 }));
const glassLit = (c = '#ffd9a0', i = 1.5) => M(`glit|${c}|${i}`, () => new THREE.MeshStandardMaterial({ color: '#40362a', emissive: c, emissiveIntensity: i, roughness: .4 }));
const glassClear = () => M('gclear', () => { const m = new THREE.MeshStandardMaterial({ color: '#b5cbd0', roughness: .05, metalness: .3, transparent: true, opacity: .25, depthWrite: false }); m.userData.noShadow = true; return m; });
const emis = (c = '#fff4dc', i = 2) => M(`em|${c}|${i}`, () => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: c, emissiveIntensity: i }); m.userData.noShadow = true; return m; });
const plainWin = (lit, p = .45) => (lit && rnd() < p ? glassLit(rnd() < .7 ? '#ffd9a0' : '#e6efff', 1.3 + rnd() * .6) : glassM());
// window glass with a painted sky reflection and curtains / blinds behind it (kind 0 plain, 1 curtains, 2 blinds, 3 one drawn curtain)
function winTex(kind, lit) {
  return M(`wt|${kind}|${lit}`, () => canvasTex(128, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w * .5, h);
    if (lit) { gr.addColorStop(0, '#ffe7b4'); gr.addColorStop(1, '#f1c27a'); } else { gr.addColorStop(0, '#7e9db3'); gr.addColorStop(.4, '#3d5364'); gr.addColorStop(1, '#1d2a34'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (lit) { g.fillStyle = 'rgba(255,255,240,.55)'; g.fillRect(w * .2, 0, w * .6, h * .07); g.fillStyle = 'rgba(120,80,40,.35)'; g.fillRect(w * .12, h * .78, w * .5, h * .22); }
    const cloth = lit ? 'rgba(214,160,96,.75)' : 'rgba(226,218,204,.62)', fold = lit ? 'rgba(120,80,40,.22)' : 'rgba(60,60,60,.18)';
    const curtain = (x0, x1, xb0, xb1) => { g.fillStyle = cloth; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 0); g.lineTo(xb1, h); g.lineTo(xb0, h); g.fill(); g.strokeStyle = fold; g.lineWidth = 2; for (let i = 1; i < 5; i++) { const t = i / 5; g.beginPath(); g.moveTo(x0 + (x1 - x0) * t, 0); g.lineTo(xb0 + (xb1 - xb0) * t, h); g.stroke(); } };
    if (kind === 1) { curtain(0, w * .3, 0, w * .16); curtain(w * .7, w, w * .84, w); }
    else if (kind === 2) { const hb = h * (lit ? .5 : .62); g.fillStyle = lit ? 'rgba(236,206,150,.8)' : 'rgba(214,214,208,.6)'; g.fillRect(0, 0, w, hb); g.fillStyle = lit ? 'rgba(120,80,40,.3)' : 'rgba(40,50,60,.3)'; for (let y = 5; y < hb; y += 7) g.fillRect(0, y, w, 2); }
    else if (kind === 3) curtain(0, w * .62, 0, w * .56);
    if (!lit) { const r = g.createLinearGradient(0, 0, w, h * .7); r.addColorStop(0, 'rgba(255,255,255,.22)'); r.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }
  }));
}
const winMat = (lit, p = .45) => {
  const kind = (rnd() * 4) | 0;
  const canGlow = rnd() < p;
  if (lit && canGlow) {
    return M(`wm|${kind}|true`, () => { const t = winTex(kind, true); return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.05, roughness: .5 }); });
  }
  if (canGlow) {
    return M(`wm|${kind}|dyn`, () => {
      const td = winTex(kind, false), tn = winTex(kind, true);
      const m = new THREE.MeshStandardMaterial({ map: td, emissive: '#ffffff', emissiveMap: tn, emissiveIntensity: _townNight ? 0.92 : 0, roughness: .14, metalness: .15, envMapIntensity: 1.2 });
      return trackNight(m, 0, 0.92, (isN) => { m.map = isN ? tn : td; m.needsUpdate = true; });
    });
  }
  return M(`wm|${kind}|false`, () => { const t = winTex(kind, false); return new THREE.MeshStandardMaterial({ map: t, roughness: .1, metalness: .15, envMapIntensity: 1.2 }); });
};

// dim / lit shop interiors painted on a card that stands behind the shopfront glass
function interiorTex(kind = 'goods') {
  return M('int|' + kind, () => canvasTex(512, 320, (g, w, h) => {
    const P = { goods: ['#d8c8a6', '#6b5b45'], machines: ['#dbe5ea', '#77838d'], cafe: ['#c8a678', '#5a3d28'], fashion: ['#efe6dc', '#8d7f72'], books: ['#e6d9bc', '#6a5038'], optik: ['#eaf0f3', '#7c8b96'], gifts: ['#f0e2ce', '#7a5d4a'], clinic: ['#eaf1ea', '#8a968c'], tailor: ['#e9dfe6', '#7b6a78'], barber: ['#e9e4dc', '#6b5b4b'] }[kind] || ['#ddd2bf', '#6b5b45'];
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shade(P[0], .04)); gr.addColorStop(1, shade(P[0], -.14)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = P[1]; g.fillRect(0, h * .84, w, h * .16);
    g.fillStyle = '#fffbe8'; for (let i = 0; i < 4; i++) g.fillRect(w * (.08 + i * .24), h * .035, w * .13, h * .022);
    const cols = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad', '#ecf0f1', '#d35400', '#16a085', '#7f8c8d', '#f8d7da', '#34495e'];
    const shelves = (x0, x1, y0, y1, rows, pal = cols, fill = .9) => { const rh = (y1 - y0) / rows; for (let r = 0; r < rows; r++) { let x = x0 + 4; const yb = y0 + (r + 1) * rh;
      while (x < x1 - 8) { const iw = 8 + rnd() * 16, ih = rh * (.45 + rnd() * .4); if (rnd() < fill) { g.fillStyle = pal[(rnd() * pal.length) | 0]; g.fillRect(x, yb - ih - 4, iw, ih); } x += iw + 2; }
      g.fillStyle = shade(P[1], -.1); g.fillRect(x0, yb - 4, x1 - x0, 5); } g.fillRect(x0, y0, 4, y1 - y0); g.fillRect(x1 - 4, y0, 4, y1 - y0); };
    const counter = (x0, x1, c = '#f4f1ea') => { g.fillStyle = c; g.fillRect(x0, h * .62, x1 - x0, h * .26); g.fillStyle = shade(P[1], -.15); g.fillRect(x0 - 4, h * .60, x1 - x0 + 8, h * .03); };
    if (kind === 'machines') { for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) { const x = w * .05 + i * w * .13, y = h * (.2 + r * .32); g.fillStyle = '#f7f9fa'; g.beginPath(); g.roundRect(x, y, w * .115, h * .29, 6); g.fill();
      g.fillStyle = '#26323a'; g.beginPath(); g.arc(x + w * .0575, y + h * .17, h * .085, 0, 7); g.fill(); g.fillStyle = '#8fd0e8'; g.fillRect(x + 8, y + 6, w * .05, 6); } }
    else if (kind === 'cafe') { for (let i = 0; i < 3; i++) { g.fillStyle = '#2b2622'; g.fillRect(w * (.12 + i * .27), h * .13, w * .22, h * .2); g.fillStyle = '#e9dcc0'; for (let l = 0; l < 4; l++) g.fillRect(w * (.14 + i * .27), h * (.16 + l * .04), w * (.08 + rnd() * .1), 3); }
      counter(w * .1, w * .9, '#7a5234'); for (let i = 0; i < 5; i++) { const x = w * (.14 + i * .18); g.strokeStyle = '#222'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * .42); g.stroke(); g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(x, h * .44, 9, 0, 7); g.fill(); }
      shelves(w * .3, w * .7, h * .36, h * .58, 2, ['#f5f0e6', '#c9a77a', '#7a5234', '#e6c48c'], .7); }
    else if (kind === 'fashion' || kind === 'tailor') { g.fillStyle = shade(P[1], -.1); g.fillRect(w * .06, h * .2, w * .88, 4); for (let x = w * .08; x < w * .92; x += 14 + rnd() * 8) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(x, h * .21, 11, h * (.2 + rnd() * .14)); }
      for (let i = 0; i < 4; i++) { const x = w * (.16 + i * .23), c = ['#b03a5b', '#e8d3a2', '#2f5d8a', '#3b3b3b'][i]; g.fillStyle = '#d8c7b8'; g.beginPath(); g.arc(x, h * .37, 9, 0, 7); g.fill(); g.fillRect(x - 3, h * .39, 6, 8);
        g.fillStyle = c; g.beginPath(); g.moveTo(x - 15, h * .42); g.lineTo(x + 15, h * .42); g.lineTo(x + 24, h * .82); g.lineTo(x - 24, h * .82); g.fill(); g.fillStyle = '#444'; g.fillRect(x - 12, h * .82, 24, h * .05); } }
    else if (kind === 'barber') { for (let i = 0; i < 3; i++) { const x = w * (.1 + i * .3); g.fillStyle = '#5a4a3a'; g.fillRect(x - 4, h * .16, w * .2 + 8, h * .42 + 8); const mg = g.createLinearGradient(x, 0, x + w * .2, h); mg.addColorStop(0, '#cfe0e6'); mg.addColorStop(1, '#8fa6b0'); g.fillStyle = mg; g.fillRect(x, h * .16 + 4, w * .2, h * .42); }
      g.fillStyle = '#f4f1ea'; g.fillRect(w * .05, h * .62, w * .9, h * .05); for (let x = w * .08; x < w * .9; x += 22 + rnd() * 30) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(x, h * .55, 8, h * .07); } }
    else { shelves(w * .04, w * .96, h * .13, h * .8, 4, kind === 'clinic' || kind === 'optik' ? ['#ffffff', '#dfe9ee', '#9fc5d8', '#c8e0c8', '#f2d5d5', '#e8e8e8'] : kind === 'books' ? ['#8b2e2e', '#2e4d8b', '#2e7d4f', '#c9a23f', '#5b3a7a', '#e8e0d0', '#333'] : cols, kind === 'optik' ? .6 : .92);
      if (kind === 'clinic' || kind === 'optik' || kind === 'gifts') counter(w * .25, w * .75); }
    const vg = g.createLinearGradient(0, 0, w, 0); vg.addColorStop(0, 'rgba(0,0,0,.28)'); vg.addColorStop(.15, 'rgba(0,0,0,0)'); vg.addColorStop(.85, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  }));
}
const interiorMat = (kind, lit) => M(`intm|${kind}|${lit}`, () => {
  const t = interiorTex(kind);
  const m = new THREE.MeshStandardMaterial({ map: t, color: lit || _townNight ? '#ffffff' : '#9c9690', emissive: '#fff5e4', emissiveMap: t, emissiveIntensity: lit || _townNight ? .92 : .22, roughness: 1 });
  m.userData.noShadow = true;
  if (!lit) trackNight(m, .22, .92, (isN) => { m.color.set(isN ? '#ffffff' : '#9c9690'); });
  return m;
});

// 16-colour palette material: any number of differently coloured small items (stock, clothes) in ONE draw call via { uvAt }
const PAL = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad', '#ecf0f1', '#d35400', '#16a085', '#7f8c8d', '#f8d7da', '#34495e', '#e8d3a2', '#b03a5b', '#3b3b3b', '#d8c7b8'];
const palTex = lazy(() => { const t = canvasTex(16, 1, (g) => PAL.forEach((c, i) => { g.fillStyle = c; g.fillRect(i, 0, 1, 1); })); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; });
const palM = (lit) => M('pal|' + !!lit, () => {
  const m = new THREE.MeshStandardMaterial({ map: palTex(), roughness: .6, emissive: '#ffffff', emissiveMap: palTex(), emissiveIntensity: lit || _townNight ? .4 : .06 });
  if (!lit) trackNight(m, .06, .4);
  return m;
});
const rpc = () => ({ uvAt: [(((rnd() * 13) | 0) + .5) / 16, .5] });
const roomM = (c, lit) => M(`room|${c}|${!!lit}`, () => {
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: .6, emissive: c, emissiveIntensity: lit || _townNight ? .55 : .1 });
  if (!lit) trackNight(m, .1, .55);
  return m;
});
/** row of small stock items along x on a shelf (top surface y) */
function stock(b, pm, x0, x1, y, z, dz = .2, hMax = .3) { for (let x = x0; x < x1 - .12;) { const iw = .1 + rnd() * .16, ih = hMax * (.5 + rnd() * .5); if (rnd() < .9) b.box(pm, iw, ih, dz, x + iw / 2, y + ih / 2, z, rpc()); x += iw + .03; } }
/** double-sided shop gondola shelf, length along x, centred on the origin */
function gondola(b, pm, len, hgt = 1.4) { const fr = flat('#e4e1d9', .6), rh = (hgt - .15) / 3; b.box(fr, len, hgt, .06, 0, hgt / 2, 0); b.box(fr, len, .12, .62, 0, .06, 0);
  for (let r = 0; r < 3; r++) { const y = .12 + r * rh; if (r) b.box(fr, len, .03, .58, 0, y - .015, 0); for (const sz of [-1, 1]) stock(b, pm, -len / 2 + .04, len / 2, y, sz * .17, .2, rh - .1); } }
function mannequin(b, pm, x, y, z) { const skin = flat('#e3d6c8', .5), c = rpc();
  b.cyl(skin, .09, .07, .5, x, y + .25, z, { seg: 8, sc: [1.5, 1, 1] }); b.cyl(pm, .15, .25, .55, x, y + .72, z, { ...c, seg: 10, sc: [1.1, 1, .8] }); b.cyl(pm, .19, .15, .5, x, y + 1.22, z, { ...c, seg: 10, sc: [1.15, 1, .7] });
  b.cyl(skin, .04, .05, .1, x, y + 1.5, z, { seg: 6 }); b.sph(skin, .1, x, y + 1.63, z); b.cyl(flat('#c9ccce', .3, .8), .2, .2, .02, x, y + .01, z, { seg: 12 }); }
/** real furniture inside a shop room: zs = shopfront line, the room extends rd behind it, y0 = floor top, w = room width */
function shopContents(b, kind, lit, w, rd, zs, y0 = 0) {
  if (rd < 2.2) return;
  const pm = palM(lit), wood = flat('#7a5234', .7), white = flat('#efede8', .5), dark = flat('#2a2c30', .5), zm = zs - rd * .58;
  if (kind === 'cafe') { const zc = zs - rd + 1.3; b.box(wood, w * .55, 1.0, .6, w * .1, y0 + .5, zc); b.box(flat('#2b2622', .4), w * .55 + .1, .04, .7, w * .1, y0 + 1.02, zc); stock(b, pm, -w * .12, w * .34, y0 + 1.04, zc, .2, .3);
    for (const [x, z] of [[-w * .27, zs - 1.2], [w * .05, zs - 1.7], [w * .3, zs - 1.2], [-w * .25, zs - 2.9]]) { if (z < zc + 1.1) continue; b.cyl(white, .38, .38, .03, x, y0 + .745, z, { seg: 16 }); b.cyl(dark, .03, .03, .72, x, y0 + .37, z, { seg: 6 }); b.cyl(dark, .22, .22, .02, x, y0 + .01, z, { seg: 12 });
      for (const a of [0, 2.1, 4.2]) { const sx = x + Math.cos(a + x) * .6, sz = z + Math.sin(a + x) * .6; b.cyl(wood, .16, .16, .04, sx, y0 + .46, sz, { seg: 10 }); b.cyl(dark, .02, .1, .44, sx, y0 + .22, sz, { seg: 6 }); } } }
  else if (kind === 'machines') { for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const z = zs - 1.1 - i * .74, x = sx * (w / 2 - .62); if (z < zs - rd + .5) break; b.box(white, .68, 1.75, .66, x, y0 + .875, z); for (const yy of [.5, 1.3]) b.cyl(dark, .2, .2, .03, x - sx * .345, y0 + yy, z, { rz: Math.PI / 2, seg: 14 }); }
    b.box(wood, .45, .06, 1.8, 0, y0 + .45, zm); for (const dz of [-.7, .7]) b.box(dark, .4, .44, .05, 0, y0 + .22, zm + dz); }
  else if (kind === 'barber') { const lea = flat('#7a1f24', .45), ch = flat('#c9ccce', .25, .85), sl = Math.min(rd - 1.4, 4);
    for (let i = 0; i < 3; i++) { const z = zs - 1.4 - i * 1.25, x = -w / 2 + 1.25; if (z < zs - rd + .8) break;
      b.cyl(ch, .28, .3, .04, x, y0 + .02, z, { seg: 14 }); b.cyl(ch, .05, .05, .42, x, y0 + .25, z, { seg: 8 }); b.box(lea, .56, .12, .52, x, y0 + .52, z); b.box(lea, .1, .62, .5, x + .3, y0 + .86, z); b.box(lea, .1, .2, .3, x + .32, y0 + 1.25, z);
      for (const dz of [-.29, .29]) b.box(ch, .5, .05, .06, x, y0 + .72, z + dz); b.box(ch, .22, .04, .3, x - .36, y0 + .3, z); }
    b.box(white, .4, .05, sl, -w / 2 + .25, y0 + .85, zs - 1.2 - sl / 2); b.box(wood, .45, .45, 1.8, w / 2 - .4, y0 + .225, zm); b.box(wood, .08, .5, 1.8, w / 2 - .2, y0 + .7, zm); }
  else if (kind === 'fashion' || kind === 'tailor') { const L = Math.min(2.6, rd - 2);
    for (const sx of [-1, 1]) { const x = sx * w * .2; b.cyl(dark, .015, .015, L, x, y0 + 1.5, zm, { rx: Math.PI / 2, seg: 6 }); for (const dz of [-L / 2, L / 2]) b.cyl(dark, .015, .015, 1.5, x, y0 + .75, zm + dz, { seg: 6 });
      for (let z = zm - L / 2 + .1; z < zm + L / 2 - .05; z += .09) { const gh = .7 + rnd() * .4; b.box(pm, .46, gh, .05, x, y0 + 1.46 - gh / 2, z, rpc()); } }
    mannequin(b, pm, -w / 2 + 1.15, y0, zs - 1.1); mannequin(b, pm, w / 2 - 1.15, y0, zs - 1.1); b.box(white, 1.2, .95, .5, 0, y0 + .475, zs - rd + 1.0); }
  else { const n = w > 5 ? 2 : 1, L = Math.min(3.2, rd - 2.2); if (L > .8) for (let i = 0; i < n; i++) b.at((i - (n - 1) / 2) * 1.9 + (n > 1 ? .45 : .7), y0, zm - .2, Math.PI / 2, () => gondola(b, pm, L));
    b.box(white, 1.3, 1.0, .55, -w / 2 + 1.3, y0 + .5, zs - 1.15); b.box(dark, .32, .26, .3, -w / 2 + 1.05, y0 + 1.13, zs - 1.15); }
}
/** upright blade-leaf plant (sansevieria / dracaena like): n tapered blades fanning out from (x, y, z) */
function bladePlant(b, x, y, z, n, hh, spread = .6) { const lf = [flat('#3f7a3a', .7), flat('#2f6431', .7), flat('#5a9448', .7)];
  for (let k = 0; k < n; k++) { const a = k * 2.399 + rnd(), t = spread * (.12 + .88 * rnd()), L = hh * (.6 + rnd() * .4), st = Math.sin(t), ct = Math.cos(t);
    b.add(lf[k % 3], new THREE.ConeGeometry(.03 + L * .035, L, 4), x + st * Math.sin(a) * L / 2, y + ct * L / 2, z + st * Math.cos(a) * L / 2, { rx: t, ry: a, sc: [1, 1, .3] }); } }

/** Generic Malaysian shop signs (invented, neutral names). Use as `sign: town.SHOP_SIGNS[i]` or pass your own { text, sub, bg, fg, interior }. */
export const SHOP_SIGNS = [
  { text: 'MAJU JAYA MINI MART', sub: 'Groceries  ·  Sundry Goods', bg: '#c22a2a', fg: '#fff8e8', interior: 'goods' },
  { text: '24-HOUR LAUNDRY', sub: 'Self-Service  ·  Wash & Dry', bg: '#1769aa', fg: '#ffffff', interior: 'machines' },
  { text: 'SEJAHTERA CLINIC', sub: 'General Practice', bg: '#f6f6f2', fg: '#0b7a4b', interior: 'clinic' },
  { text: 'KOPITIAM PAK LONG', sub: 'Coffee  ·  Toast  ·  Nasi Lemak', bg: '#3b2a1d', fg: '#f3deb0', interior: 'cafe' },
  { text: 'SIHAT PHARMACY', sub: 'Medicine & Wellness', bg: '#0c8f6a', fg: '#ffffff', interior: 'clinic' },
  { text: 'MAWAR TAILOR', sub: 'Tailoring  ·  Alterations', bg: '#6d2a7d', fg: '#fbeaff', interior: 'tailor' },
  { text: 'STATIONERY & COPY', sub: 'Stationery  ·  Photocopy  ·  Print', bg: '#f0c02a', fg: '#1d1d1d', interior: 'books' },
  { text: 'SERI ANGGUN BOUTIQUE', sub: 'Scarves  ·  Kurung  ·  Fashion', bg: '#17171a', fg: '#e6c88c', interior: 'fashion' },
  { text: 'THE BARBER SHOP', sub: 'Haircut  ·  Shave', bg: '#1d3557', fg: '#ffffff', interior: 'barber' },
  { text: 'AYAM GEPUK SHAH', sub: 'Sambal Pedas  ·  Ayam Rangup', bg: '#d2591a', fg: '#fff6e0', interior: 'cafe' },
];
const signTexOf = (s, h = 420) => M(`sign|${s.text}|${s.sub}|${s.bg}|${s.fg}|${h}`, () => textTex(s.sub ? [s.text, { t: s.sub, size: .36, weight: 500 }] : [s.text], { w: 2048, h, bg: s.bg || '#1d3557', color: s.fg || '#fff', weight: 700, pad: .17, border: s.fg || '#fff', borderW: 5, spacing: 2 }));

// ------------------------------------------------------------------ shared building parts
/** window on a wall that faces +z; (x, y) = centre, z = wall plane */
function win(b, x, y, z, ww, wh, { frame, glass, sill = null, panes = 2, transom = true } = {}) {
  const f = .06;
  b.box(frame, ww + 2 * f, f, .08, x, y + wh / 2 + f / 2, z + .03); b.box(frame, ww + 2 * f, f, .08, x, y - wh / 2 - f / 2, z + .03);
  b.box(frame, f, wh, .08, x - ww / 2 - f / 2, y, z + .03); b.box(frame, f, wh, .08, x + ww / 2 + f / 2, y, z + .03);
  b.box(glass, ww, wh, .03, x, y, z + .012);
  for (let i = 1; i < panes; i++) b.box(frame, .04, wh, .05, x - ww / 2 + i * ww / panes, y, z + .03);
  if (transom) b.box(frame, ww, .04, .05, x, y + wh * .22, z + .03);
  if (sill) b.box(sill, ww + .3, .07, .16, x, y - wh / 2 - f - .035, z + .07);
}
function gableGeo(depth, rise, thick) { // triangular wall, cross-section in the z-y plane, centred on x
  const sh = new THREE.Shape(); sh.moveTo(-depth / 2, 0); sh.lineTo(depth / 2, 0); sh.lineTo(0, rise); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-thick / 2, 0, 0); return g;
}
/** gable roof with the ridge along x over a w × d rectangle whose wall top is at height y. Returns ridge height. */
function gableRoof(b, { w, d, y, pitch = .42, overX = .5, overZ = .6, m, s = 2.4, gable = null, barge = null, ridge = null, t = .07 }) {
  const half = d / 2 + overZ, tp = Math.tan(pitch), L = half / Math.cos(pitch), rise = half * tp, W = w + 2 * overX, ye = y - overZ * tp;
  for (const sz of [1, -1]) b.box(m, W, t, L, 0, ye + rise / 2 + t / 2, sz * half / 2, { rx: sz * pitch, uv: [W / s, L / s] });
  if (ridge) b.cyl(ridge, .09, .09, W, 0, ye + rise + .05, 0, { rz: Math.PI / 2, seg: 8 });
  if (gable) for (const sx of [-1, 1]) b.add(gable, gableGeo(d, d / 2 * tp, .14), sx * (w / 2 - .07), y, 0);
  if (barge) for (const sx of [-1, 1]) for (const sz of [1, -1]) b.box(barge, .05, .22, L, sx * W / 2, ye + rise / 2 - .06, sz * half / 2, { rx: sz * pitch });
  return y + d / 2 * tp + t;
}
function aircon(b, x, y, z) { // outdoor compressor, back against the wall plane z, bottom at y
  const body = flat('#e9e7e1', .6), dark = flat('#3a3d40', .6);
  b.box(body, .8, .55, .3, x, y + .275, z + .2); b.cyl(dark, .2, .2, .012, x - .12, y + .275, z + .352, { rx: Math.PI / 2, seg: 16 });
  b.box(dark, .8, .02, .02, x, y + .5, z + .352); b.box(dark, .05, .03, .34, x - .3, y - .015, z + .17); b.box(dark, .05, .03, .34, x + .3, y - .015, z + .17);
  b.cyl(flat('#d8d6cf'), .02, .02, .5, x + .46, y + .3, z + .06, { seg: 6 });
}
function bars(b, m, x0, x1, y0, y1, z, step = .12, t = .018) { // vertical bar grille / fence in the plane z
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let i = 0; i <= n; i++) b.box(m, t, y1 - y0, t, x0 + (x1 - x0) * i / n, (y0 + y1) / 2, z);
  b.box(m, x1 - x0 + t, t * 1.8, t * 1.8, (x0 + x1) / 2, y1, z); b.box(m, x1 - x0 + t, t * 1.8, t * 1.8, (x0 + x1) / 2, y0 + .02, z);
}
const litPanel = (tex, w, h, o) => panel(tex, w, h, { edge: '#3a3a3c', ...o });

// ================================================================== 1. SHOPLOTS
/** One Malaysian shop-office unit. Street facade (+z) is at z = +d/2 (front of the kaki-lima columns). */
export function shoplot(o = {}) {
  const { w = 6.1, d = 18, storeys = 2, color = '#e8dcc0', trim = '#f6f2e8', shutter = 'open', glass = true, aircon: ac = true, kakiLima = true, lit = false,
    roof = 'flat', roofColor = '#a5492f', groundH = 3.8, upperH = 3.3, shutterColor = '#9aa4ab' } = o;
  const sign = o.sign === false ? null : o.sign ? { text: 'SHOP', bg: '#1d3557', fg: '#ffffff', interior: 'goods', ...o.sign } : SHOP_SIGNS[0];
  const g = root(o), b = new Batch();
  const wall = plaster(color), tr = plaster(trim), dark = flat('#26282b', .6), alu = flat('#b9bec2', .35, .7), white = flat('#f1f1ee', .6);
  const kd = kakiLima ? 2.2 : 0, zf = d / 2, zs = zf - kd, H = groundH + (storeys - 1) * upperH, rec = 1.3, oh = 3.0, ow = w - .8;
  // volumes
  const rd = shutter === 'closed' ? rec : Math.max(rec, Math.min(o.roomDepth ?? 5.5, d - kd - 2));   // depth of the visible shop room
  b.box(wall, w, groundH, d - kd - rd, 0, groundH / 2, -(kd + rd) / 2);
  b.box(wall, w, H - groundH, d, 0, (H + groundH) / 2, 0);
  b.box(wall, .15, groundH, rd, -w / 2 + .075, groundH / 2, zs - rd / 2); b.box(wall, .15, groundH, rd, w / 2 - .075, groundH / 2, zs - rd / 2);
  b.box(pave('#b8ab99'), w, .06, kd + rec, 0, .03, zf - (kd + rec) / 2);
  // shopfront: piers, lintel, roller shutter, glazing, interior card
  for (const sx of [-1, 1]) b.box(tr, .4, oh, .22, sx * (w / 2 - .2), oh / 2, zs - .11);
  b.box(tr, w, groundH - oh, .22, 0, (groundH + oh) / 2, zs - .11);
  const sm = slats(shutterColor), sh = shutter === 'closed' ? oh : shutter === 'half' ? oh * .45 : .28;
  b.box(sm, ow, sh, .04, 0, oh - sh / 2, zs - .08); b.box(alu, ow, .07, .07, 0, oh - sh + .035, zs - .08);
  for (const sx of [-1, 1]) b.box(alu, .06, oh, .08, sx * (ow / 2 - .03), oh / 2, zs - .08);
  if (shutter !== 'closed') {
    const kind = o.interior || sign?.interior || 'goods', im = interiorMat(kind, lit), rw = w - .3;
    b.add(im, new THREE.PlaneGeometry(rw, groundH), 0, groundH / 2, zs - rd + .02);
    for (const sx of [-1, 1]) b.add(im, new THREE.PlaneGeometry(rd - .25, groundH), sx * (rw / 2 - .005), groundH / 2, zs - .25 - (rd - .25) / 2, { ry: -sx * Math.PI / 2, uv: [Math.max(.5, (rd - .25) / rw), 1] });
    b.box(roomM('#cfc7b8', lit), rw, .07, rd - .2, 0, .035, zs - .2 - (rd - .2) / 2); b.box(roomM('#f1eee6', lit), rw, .04, rd - .25, 0, groundH - .02, zs - .25 - (rd - .25) / 2);
    for (let z = zs - 1.2; z > zs - rd + .6; z -= 1.8) b.box(emis('#fff6e2', lit ? 2.2 : .9), rw * .55, .03, .12, 0, groundH - .05, z);
    shopContents(b, kind, lit, rw, rd, zs - .3, .07);
    if (glass) { const zg = zs - .3; b.box(glassClear(), ow, oh, .012, 0, oh / 2, zg);
      b.box(dark, ow, .1, .06, 0, .11, zg); b.box(dark, ow, .05, .06, 0, 2.4, zg); b.box(dark, ow, .06, .06, 0, oh - .03, zg);
      for (const x of [-ow / 2 + .03, -.9, 0, .9, ow / 2 - .03]) b.box(dark, .05, x === 0 ? 2.4 : oh, .06, x, x === 0 ? 1.2 : oh / 2, zg);
      for (const sx of [-1, 1]) b.box(alu, .03, .45, .05, sx * .09, 1.15, zg + .05);
      if (sign) litPanel(M('buka', () => textTex(['OPEN', { t: 'WELCOME', size: .4 }], { w: 256, h: 256, bg: '#1c7a3f', color: '#fff', pad: .2 })), .32, .32, { parent: g, x: .45, y: 1.6, z: zg + .02, depth: .01, glow: lit ? .8 : .15 });
    } else { // open-front shop: a few stacked cartons and a low display table at the opening
      const card = flat('#b08a5a', .9), tb = flat('#7d6a55', .8);
      b.box(tb, 1.6, .7, .7, -ow / 2 + 1.0, .41, zs - .5); b.box(card, .5, .35, .4, -ow / 2 + .7, .93, zs - .5); b.box(card, .45, .3, .4, -ow / 2 + 1.3, .91, zs - .5);
      b.box(card, .55, .4, .45, ow / 2 - .5, .26, zs - .45); b.box(card, .5, .35, .4, ow / 2 - .5, .63, zs - .45); b.box(flat('#3d6fa8', .6), .4, .5, .35, ow / 2 - 1.1, .31, zs - .45);
    }
  }
  // kaki lima: columns with dado, front beam, ceiling tube light
  if (kakiLima) {
    for (const sx of [-1, 1]) { b.box(tr, .32, groundH, .45, sx * (w / 2 - .16), groundH / 2, zf - .225); b.box(plaster(shade(color, -.22)), .34, 1.0, .49, sx * (w / 2 - .16), .5, zf - .225); }
    b.box(tr, w, .5, .3, 0, groundH - .25, zf - .15);
    const tubeMat = M('kakiTube|' + !!lit, () => {
      const m = new THREE.MeshStandardMaterial({ color: '#f1f1ee', emissive: '#fff4dc', emissiveIntensity: lit || _townNight ? 2.1 : 0, roughness: .6 });
      m.userData.noShadow = true;
      if (!lit) trackNight(m, 0, 2.1);
      return m;
    });
    b.box(tubeMat, 1.2, .04, .07, 0, groundH - .04, zf - kd / 2);
  }
  // signboard band
  if (sign) {
    const sp2 = litPanel(signTexOf(sign, Math.round(2048 * 1.15 / (w - .5))), w - .5, 1.15, { parent: g, x: 0, y: groundH + .2, z: zf + .07, depth: .1, glow: lit || _townNight ? .82 : 0.001 });
    if (!lit && sp2?.userData?.faceMat) {
      sp2.userData.faceMat.emissiveIntensity = _townNight ? .82 : 0;
      trackNight(sp2.userData.faceMat, 0, .82);
    }
  } else b.box(tr, w - .5, 1.15, .06, 0, groundH + .2, zf + .03);
  // upper floors
  const nW = Math.max(2, Math.round((w - 1) / 1.7)), sp = (w - .8) / nW, ww = Math.min(1.3, sp - .45), wh = 1.45, frame = flat('#ecebe6', .5);
  for (let s = 1; s < storeys; s++) { const y0 = groundH + (s - 1) * upperH, sill = y0 + 1.0;
    for (let i = 0; i < nW; i++) win(b, -(w - .8) / 2 + sp * (i + .5), sill + wh / 2, zf, ww, wh, { frame, glass: winMat(lit), sill: tr });
    b.box(tr, w - .3, .1, .55, 0, sill + wh + .3, zf + .275);
    if (s > 1) b.box(tr, w, .12, .08, 0, y0, zf + .04);
    if (ac) aircon(b, -(w - .8) / 2 + sp * (((rnd() * nW) | 0) + .5), sill + wh + .38, zf + .05);
    b.at(0, 0, -zf, Math.PI, () => { for (let i = 0; i < 2; i++) win(b, (i - .5) * w * .45, sill + wh / 2, 0, 1.1, 1.3, { frame, glass: glassM() }); }); // rear windows
  }
  for (const sx of [-1, 1]) b.box(tr, .3, H - groundH + .9, .14, sx * (w / 2 - .15), (H + groundH + .9) / 2, zf + .07);
  b.cyl(flat('#cfcdc6', .6), .05, .05, H - groundH - .4, w / 2 - .42, (H + groundH) / 2 + .2, zf + .11, { seg: 8 });
  // roof
  let top = H + .9;
  if (roof === 'flat' || !roof) {
    b.box(wall, w, .9, .2, 0, H + .45, zf - .1); b.box(wall, w, .6, .15, 0, H + .3, -zf + .075);
    for (const sx of [-1, 1]) b.box(wall, .15, .6, d - .3, sx * (w / 2 - .075), H + .3, 0);
    b.box(tr, w + .04, .09, .32, 0, H + .945, zf - .1); b.box(flat('#8d8a84', .95), w - .3, .04, d - .4, 0, H + .02, 0);
    b.cyl(flat('#1d2d44', .5), .6, .6, 1.25, w / 2 - 1.3, H + .9, -zf + 2.2, { seg: 14 }); b.box(flat('#77736c', .9), 1.5, .28, 1.5, w / 2 - 1.3, H + .14, -zf + 2.2);
  } else {
    b.box(wall, w, .35, .2, 0, H + .175, zf - .1);
    top = gableRoof(b, { w, d, y: H + .1, pitch: .26, overX: 0, overZ: .5, m: roofTile(roofColor), gable: wall, ridge: flat(shade(roofColor, -.06), .8) });
  }
  b.build(g);
  g.userData.size = { w, h: top, d }; g.userData.anchors = { front: [0, 0, zf], shopfront: [0, 0, zs], sign: [0, groundH + .2, zf + .13], walkway: [0, 0, zf - kd / 2] };
  return g;
}

const ROW_COLORS = [['#e8dcc0', '#f6f2e8'], ['#d7e2d0', '#f4f4ee'], ['#efd9b8', '#fff8ea'], ['#dcdcd6', '#f7f7f4'], ['#e9cfc0', '#f8f1ea'], ['#cfdde6', '#f5f7f8'], ['#efe6a8', '#fffbe6']];
const ROW_SHUT = ['open', 'open', 'closed', 'open', 'half', 'open'], ROW_GLASS = [true, false, true, true, true, false];
function rowLayout(list, unitW, gapFor) { // → [{ x (centre), w }], total; the gap (if any) is centred on x = 0, otherwise the row is
  const ws = list.map(u => u.w || unitW), total = ws.reduce((a, c) => a + c, 0) + (gapFor ? gapFor.w : 0);
  const at = gapFor ? Math.min(list.length, Math.max(0, gapFor.at ?? Math.floor(list.length / 2))) : -1;
  let x = gapFor ? -gapFor.w / 2 - ws.slice(0, at).reduce((a, c) => a + c, 0) : -total / 2; const out = [], x0 = x;
  ws.forEach((uw, i) => { if (i === at) x += gapFor.w; out.push({ x: x + uw / 2, w: uw }); x += uw; });
  return { out, total, x0, x1: x0 + total };
}
/** Terrace row of shoplots with an optional gap for the world's own shop (gap centred on local x = 0). */
export function shoplotRow(o = {}) {
  const { units = 5, unitW = 6.1, d = 18, storeys = 2, gapFor = null, lit = false, roof = 'flat', kakiLima = true, signOffset = 0 } = o;
  const list = typeof units === 'number' ? Array.from({ length: units }, () => ({})) : units, g = root(o), lay = rowLayout(list, unitW, gapFor);
  g.userData.units = list.map((u, i) => { const c = ROW_COLORS[(i + signOffset) % ROW_COLORS.length];
    return shoplot({ d, storeys, lit, roof, kakiLima, color: c[0], trim: c[1], sign: SHOP_SIGNS[(i * 3 + signOffset) % SHOP_SIGNS.length], shutter: ROW_SHUT[(i + signOffset) % 6], glass: ROW_GLASS[(i + signOffset) % 6], ...u, parent: g, x: lay.out[i].x, y: 0, z: 0, ry: 0, s: 1, w: lay.out[i].w }); });
  const hs = g.userData.units.map(u => u.userData.size.h);
  g.userData.size = { w: lay.total, h: Math.max(0, ...hs), d }; g.userData.anchors = { front: [0, 0, d / 2], left: [lay.x0, 0, 0], right: [lay.x1, 0, 0], ...(gapFor ? { gap: { x: 0, z: 0, w: gapFor.w, d } } : {}) };
  return g;
}

// ================================================================== 2. HOUSES
/** Malaysian link (terrace) house with front yard, car porch and gate. Gate line at z = +size.d/2, house body at the back. */
export function terraceHouse(o = {}) {
  const { w = 6.7, d = 12, storeys = 2, color = '#efe5d2', trim = '#fbf8f1', roof = '#a5492f', porch = true, gate = true, car = false, lit = false, yard = 5.5, aircon: ac = true, mirror = false, carColor = '#8c2f39' } = o;
  const G = root(o), g = new THREE.Group(); G.add(g); if (mirror) g.scale.x = -1;
  const b = new Batch(), wall = plaster(color), tr = plaster(trim), frame = flat('#f2f1ec', .5), metal = flat('#3b3531', .5, .5), fh = 3.1, H = storeys * fh;
  const yd = (porch || gate) ? yard : 0, D = d + yd, zb = -D / 2, zh = zb + d, zf = D / 2, px = -1.25, pw = 3.9;
  b.box(wall, w, H, d, 0, H / 2, zb + d / 2);
  let top = 0; b.at(0, 0, zb + d / 2, 0, () => { top = gableRoof(b, { w, d, y: H, pitch: .42, overX: 0, overZ: .7, m: roofTile(roof), gable: wall, ridge: flat(shade(roof, -.06), .8) }); });
  b.box(flat('#e8e6e0', .5), w, .12, .12, 0, H - .42, zh + .68);   // gutter
  for (const sx of [-1, 1]) b.box(tr, .23, H + .25, .7, sx * (w / 2 - .115), (H + .25) / 2, zh + .35);   // party fin walls
  b.cyl(flat('#d6d4cd', .6), .045, .045, H - .5, w / 2 - .32, H / 2 - .2, zh + .1, { seg: 8 });
  // ground floor: sliding glass door with grille + window
  const gl = () => winMat(lit, .7);
  win(b, px, 1.12, zh, 2.4, 2.2, { frame, glass: gl(), panes: 3, transom: false }); bars(b, metal, px - 1.2, px + 1.2, .04, 2.2, zh + .1, .15, .014);
  win(b, 2.05, 1.6, zh, 1.3, 1.3, { frame, glass: gl(), sill: tr }); bars(b, metal, 1.4, 2.7, .95, 2.25, zh + .1, .16, .014);
  b.box(tr, 1.9, .08, .4, 2.05, 2.45, zh + .2);
  if (storeys > 1) {
    win(b, px, fh + 1.07, zh, 1.7, 2.1, { frame, glass: gl(), panes: 2, transom: false });
    win(b, 2.05, fh + 1.65, zh, 1.6, 1.3, { frame, glass: gl(), sill: tr, panes: 3 }); b.box(tr, 2.2, .08, .45, 2.05, fh + 2.5, zh + .225);
    b.box(tr, pw, .16, 1.2, px, fh - .06, zh + .6);                                   // balcony slab
    b.box(wall, pw, .45, .1, px, fh + .245, zh + 1.15); for (const sx of [-1, 1]) b.box(wall, .1, .45, 1.1, px + sx * (pw / 2 - .05), fh + .245, zh + .6);
    bars(b, metal, px - pw / 2 + .05, px + pw / 2 - .05, fh + .47, fh + 1.0, zh + 1.15, .13, .016);
    if (ac) aircon(b, .45, fh + .7, zh);
  } else if (ac) aircon(b, .45, .25, zh);
  // car porch canopy
  if (porch) { const py = Math.min(fh - .22, 2.9), pl = 4.3, pm = roofTile(roof), pitch = .11;
    b.box(pm, pw + .3, .07, pl / Math.cos(pitch), px, py - Math.tan(pitch) * pl / 2, zh + pl / 2, { rx: pitch, uv: [(pw + .3) / 2.4, pl / 2.4] });
    b.box(tr, pw + .34, .22, .08, px, py - Math.tan(pitch) * pl - .08, zh + pl); for (const sx of [-1, 1]) b.box(tr, .08, .22, pl, px + sx * (pw / 2 + .15), py - Math.tan(pitch) * pl / 2 - .1, zh + pl / 2, { rx: pitch });
    for (const sx of [-1, 1]) { b.box(tr, .28, py - .5, .28, px + sx * (pw / 2 - .1), (py - .5) / 2, zh + pl - .35); b.box(plaster(shade(color, -.2)), .32, .9, .32, px + sx * (pw / 2 - .1), .45, zh + pl - .35); } }
  // yard, boundary walls, gate
  if (yd) {
    b.box(pave('#bdb6aa'), pw + .5, .05, yd, px, .025, zh + yd / 2);
    { const gx = px + pw / 2 + .25; b.box(tiled('gr', T.grass, 3, '#ffffff', { roughness: 1 }), w / 2 - gx, .04, yd, (gx + w / 2) / 2, .02, zh + yd / 2); }
    for (const sx of [-1, 1]) b.box(wall, .12, 1.5, yd, sx * (w / 2 - .06), .75, zh + yd / 2);
    if (gate) { const gx0 = -w / 2 + .35, gx1 = px + pw / 2 + .1, zg = zf - .18;
      for (const x of [-w / 2 + .175, gx1 + .175, w / 2 - .175]) { b.box(tr, .35, 1.8, .35, x, .9, zg); b.box(wall, .42, .08, .42, x, 1.84, zg); }
      b.sph(lit ? emis('#ffe2ad', 2.5) : flat('#f3efe4', .3), .11, gx1 + .175, 1.99, zg, { seg: 10 });
      b.box(wall, w / 2 - .35 - gx1 - .35, .75, .14, (gx1 + .35 + w / 2 - .35) / 2, .375, zg); bars(b, metal, gx1 + .38, w / 2 - .38, .78, 1.5, zg, .12);
      bars(b, metal, gx0, gx1, .12, 1.55, zg - .12, .11, .02); b.box(metal, gx1 - gx0, .5, .012, (gx0 + gx1) / 2, .4, zg - .12); b.box(metal, gx1 - gx0 + .6, .03, .05, (gx0 + gx1) / 2, .02, zg - .12);
      b.box(flat('#b8322c', .5), .22, .16, .3, gx1 + .175, 1.25, zg + .2);  // letter box
    }
  }
  b.build(g);
  if (car) simpleCar(g, px, zh + 2.3, carColor);
  G.userData.size = { w, h: top, d: D }; G.userData.anchors = { front: [0, 0, zf], door: [mirror ? -px : px, 0, zh], porch: [mirror ? -px : px, 0, zh + 2.3], houseFront: [0, 0, zh] };
  return G;
}
function simpleCar(parent, x, z, color) { // plain parked compact car (prefer vehicles.* for hero shots)
  const c = new THREE.Group(); c.position.set(x, 0, z); parent.add(c); const body = mat(color, { roughness: .35, metalness: .4 }), gls = glassM(), ty = flat('#1b1b1d', .9);
  box(1.7, .62, 4.0, body, 0, .62, 0, c, .16); box(1.52, .5, 2.1, gls, 0, 1.15, -.2, c, .2); box(1.56, .08, 1.7, body, 0, 1.4, -.2, c, .03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = cyl(.31, .31, .22, ty, sx * .78, .31, sz * 1.25, c, 18); wh.rotation.z = Math.PI / 2; }
  const dk = flat('#232527', .7), lamp = flat('#f3f1e6', .2, .3), red = flat('#a01c1c', .35);
  for (const sz of [-1, 1]) box(1.72, .2, .14, dk, 0, .4, sz * 1.96, c, .05);
  for (const sx of [-1, 1]) { box(.36, .14, .06, lamp, sx * .58, .72, 1.99, c, .02); box(.3, .16, .06, red, sx * .62, .74, -1.99, c, .02); box(.06, .1, .18, body, sx * .88, .98, .62, c, .02); }
  box(.74, .13, .05, dk, 0, .71, 2.0, c); box(.46, .12, .03, flat('#f2f2ee', .4), 0, .5, 2.035, c); box(.46, .12, .03, flat('#f2f2ee', .4), 0, .62, -2.01, c);
}
/** Row of n terrace houses (alternately mirrored) with an optional gap centred on x = 0. */
export function terraceRow(o = {}) {
  const { n = 4, unitW = 6.7, d = 12, storeys = 2, gapFor = null, lit = false, colors = ['#efe5d2', '#e6ead8', '#f1dcc6', '#e2e6ea'], roof = '#a5492f', units = null } = o;
  const list = units || Array.from({ length: n }, () => ({})), g = root(o), lay = rowLayout(list, unitW, gapFor);
  g.userData.units = list.map((u, i) => terraceHouse({ d, storeys, lit, roof, color: colors[i % colors.length], mirror: i % 2 === 1, car: false, ...u, parent: g, x: lay.out[i].x, y: 0, z: 0, ry: 0, s: 1, w: lay.out[i].w }));
  const u0 = g.userData.units[0]?.userData.size || { h: 0, d };
  g.userData.size = { w: lay.total, h: u0.h, d: u0.d }; g.userData.anchors = { front: [0, 0, u0.d / 2], left: [lay.x0, 0, 0], right: [lay.x1, 0, 0], ...(gapFor ? { gap: { x: 0, z: 0, w: gapFor.w, d: u0.d } } : {}) };
  return g;
}

/** Traditional timber kampung house on stilts with a front verandah (anjung) and stairs. */
export function kampungHouse(o = {}) {
  const { w = 8, d = 7, color = '#9c6b45', trim = '#efe3c2', roof = 'zinc', roofColor = null, stilt = 1.5, wallH = 2.8, lit = false } = o;
  const g = root(o), b = new Batch(), wood = boards(color), dk = flat(shade(color, -.14), .85), tm = flat(trim, .8), conc = flat('#b9b4aa', .95);
  const rm = roof === 'tile' ? roofTile(roofColor || '#8f4a34') : zinc(roofColor || '#aab2b6'), rs = roof === 'tile' ? 2.4 : 1.2, y1 = stilt + wallH, vw = 3.4, vd = 2.4, zF = d / 2;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = (i / 3 - .5) * (w - .5), z = (j / 2 - .5) * (d - .5); b.box(conc, .34, .3, .34, x, .15, z); b.box(dk, .17, stilt - .3, .17, x, (stilt + .3) / 2, z); }
  b.box(dk, w + .12, .22, d + .12, 0, stilt - .11, 0);
  b.box(wood, w, wallH, d, 0, stilt + wallH / 2, 0);
  b.box(dk, w + .08, .14, d + .08, 0, stilt + .07, 0); b.box(dk, w + .08, .14, d + .08, 0, y1 - .07, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(dk, .16, wallH, .16, sx * w / 2, stilt + wallH / 2, sz * d / 2);
  const shutterM = slats(trim), dkIn = lit ? glassLit('#ffcf8a', 1.2) : flat('#1c1512', .9);
  const kwin = (x, zc, ry) => b.at(x, 0, zc, ry, () => { const y = stilt + .8 + .7;
    b.box(dkIn, .9, 1.4, .04, 0, y, .01); b.box(tm, 1.06, .08, .07, 0, y + .74, .03); b.box(tm, 1.06, .08, .1, 0, y - .74, .04); for (const sx of [-1, 1]) b.box(tm, .08, 1.4, .07, sx * .49, y, .03);
    for (const sx of [-1, 1]) b.box(shutterM, .44, 1.38, .03, sx * .76, y, .05); b.box(tm, .9, .28, .03, 0, y + .95, .02); bars(b, tm, -.45, .45, y - .7, y - .2, .04, .09, .022); });
  kwin(-w / 2 + 1.25, zF, 0); kwin(w / 2 - 1.25, zF, 0);
  for (const sx of [-1, 1]) for (const z of [-d / 4, d / 4]) kwin(sx * w / 2, z, sx * Math.PI / 2);
  kwin(-w / 4, -zF, Math.PI); kwin(w / 4, -zF, Math.PI);
  // door behind the verandah
  b.box(dkIn, 1.1, 2.05, .04, 0, stilt + 1.03, zF + .01); for (const sx of [-1, 1]) { b.box(tm, .08, 2.1, .07, sx * .59, stilt + 1.05, zF + .03); b.box(shutterM, .5, 2.0, .03, sx * .9, stilt + 1.02, zF + .05); } b.box(tm, 1.26, .08, .07, 0, stilt + 2.12, zF + .03);
  // verandah (anjung): floor, posts, railing, small gable roof with ridge along z
  const vy = stilt - .15, zc = zF + vd / 2, ve = vy + 2.15;
  b.box(dk, vw, .16, vd, 0, vy - .08, zc);
  for (const sx of [-1, 1]) { b.box(conc, .3, .3, .3, sx * (vw / 2 - .1), .15, zF + vd - .1); b.box(dk, .14, ve - .3, .14, sx * (vw / 2 - .1), (ve + .3) / 2, zF + vd - .1); b.box(dk, .14, ve - vy, .14, sx * (vw / 2 - .1), (ve + vy) / 2, zF + .07); }
  for (const sx of [-1, 1]) b.at(sx * (vw / 2 - .1), 0, zc, Math.PI / 2, () => bars(b, tm, -vd / 2 + .1, vd / 2 - .1, vy + .1, vy + .9, 0, .13, .03));
  for (const sx of [-1, 1]) bars(b, tm, sx * .65, sx * (vw / 2 - .15), vy + .1, vy + .9, zF + vd - .1, .13, .03);
  b.at(0, 0, zc + .2, Math.PI / 2, () => gableRoof(b, { w: vd + .4, d: vw, y: ve, pitch: .5, overX: .3, overZ: .45, m: rm, s: rs, gable: boards(shade(color, .08)), barge: tm }));
  // stairs
  const n = Math.ceil(vy / .19), rise = vy / n, sw = 1.25;
  for (let i = 0; i < n; i++) b.box(i === 0 ? conc : dk, sw, i === 0 ? rise : .05, .28, 0, i === 0 ? rise / 2 : rise * (i + 1) - .025, zF + vd + (n - 1 - i) * .27 + .14);
  const sl = Math.hypot(vy, n * .27), sa = Math.atan2(vy, n * .27);
  for (const sx of [-1, 1]) { b.box(dk, .06, .24, sl, sx * (sw / 2 + .03), vy / 2 - .06, zF + vd + n * .135, { rx: sa }); b.box(tm, .06, .06, sl, sx * (sw / 2 + .03), vy / 2 + .85, zF + vd + n * .135, { rx: sa }); b.box(tm, .07, .95, .07, sx * (sw / 2 + .03), .47, zF + vd + n * .27 - .05); }
  const top = gableRoof(b, { w, d, y: y1, pitch: .66, overX: .7, overZ: .85, m: rm, s: rs, gable: boards(shade(color, .08)), barge: tm, ridge: roof === 'tile' ? flat('#7c3f2c', .8) : flat('#9aa2a6', .4, .5) });
  b.build(g);
  g.userData.size = { w: w + 1.4, h: top, d: d + vd + n * .27 }; g.userData.anchors = { front: [0, 0, zF + vd + n * .27], verandah: [0, vy, zc], door: [0, stilt, zF], floor: stilt };
  return g;
}

// ================================================================== 3. MALL
const MALL_SHOPS = [['KEDAI BUKU', 'books'], ['OPTIK', 'optik'], ['JAM & HADIAH', 'gifts'], ['KAFE', 'cafe'], ['FESYEN', 'fashion'], ['ALAT TULIS', 'books'], ['KASUT & BEG', 'gifts'], ['TELEFON & GAJET', 'optik'], ['BUTIK', 'fashion'], ['PASARAYA', 'goods'], ['MEDAN SELERA', 'cafe']];
/** One neighbouring mall shop front. Origin = centre of the front line on the floor, faces +z, body extends `depth` behind. */
export function mallShopfront(o = {}) {
  const { w = 8, h = 6.5, shopH = 3.6, fasciaH = 1.0, depth = 3, name = 'KEDAI BUKU', kind = 'books', lit = true, fascia = '#2b2b30', fg = '#ffffff', stone = '#e9e4da', entrance = 2.4 } = o;
  const g = root(o), b = new Batch(), st = plaster(stone), fm = flat(fascia, .5), dark = flat('#1d1d20', .4, .5), gw = w - .5, rd = Math.max(1.2, Math.min(depth - .2, o.roomDepth ?? 4.8)), im = interiorMat(kind, lit), pm = palM(lit);
  for (const sx of [-1, 1]) b.box(st, .25, h, .5, sx * (w / 2 - .125), h / 2, -.25);
  b.box(fm, gw, fasciaH, .3, 0, shopH + fasciaH / 2, -.17); b.box(st, w, h - shopH - fasciaH, .4, 0, (h + shopH + fasciaH) / 2, -.2);
  b.box(flat('#6c6a66', .9), w, .1, depth, 0, h - .05, -depth / 2); b.box(flat('#55534f', .9), w, h, .1, 0, h / 2, -depth + .05);
  for (const sx of [-1, 1]) b.box(flat('#55534f', .9), .1, h, depth - .5, sx * (w / 2 - .05), h / 2, -depth / 2 - .25);
  const pw = (gw - entrance) / 2;
  for (const sx of [-1, 1]) { const x = sx * (entrance / 2 + pw / 2); b.box(glassClear(), pw, shopH, .015, x, shopH / 2, -.1); b.box(dark, pw, .14, .06, x, .07, -.1); b.box(dark, .05, shopH, .06, sx * (entrance / 2), shopH / 2, -.1);
    for (let k = 1; k * 1.6 < pw; k++) b.box(dark, .03, shopH, .04, sx * (entrance / 2 + k * 1.6), shopH / 2, -.1);
    b.box(flat('#f3efe8', .6), pw - .5, .5, .7, x, .25, -.75);   // window display plinth
    if (pw > 1.2) { if (kind === 'fashion' || kind === 'tailor') for (let k = 0, n = Math.max(1, Math.floor((pw - .5) / 1.2)); k < n; k++) mannequin(b, pm, x + (k - (n - 1) / 2) * 1.1, .5, -.75);
      else { stock(b, pm, x - pw / 2 + .4, x + pw / 2 - .3, .5, -.62, .22, .5); stock(b, pm, x - pw / 2 + .5, x + pw / 2 - .4, .5, -.9, .22, .28); } } }
  b.box(dark, gw, .06, .08, 0, shopH - .03, -.1);
  b.add(im, new THREE.PlaneGeometry(gw, shopH), 0, shopH / 2, -rd);
  for (const sx of [-1, 1]) b.add(im, new THREE.PlaneGeometry(rd - .45, shopH), sx * (gw / 2 - .005), shopH / 2, -.45 - (rd - .45) / 2, { ry: -sx * Math.PI / 2, uv: [Math.min(1, Math.max(.45, (rd - .45) / gw)), 1] });
  b.box(roomM('#d6cfc2', lit), gw, .02, rd - .1, 0, .01, -.1 - (rd - .1) / 2); b.box(roomM('#f3f0e9', lit), gw, .04, rd - .35, 0, shopH + .02, -.35 - (rd - .35) / 2);
  for (let z = -1.1; z > -rd + .5; z -= 1.7) b.box(emis('#fff3da', lit ? 2 : .7), gw * .6, .03, .12, 0, shopH - .03, z);
  b.box(emis('#fff3da', lit ? 2 : .6), gw - .4, .03, .12, 0, shopH - .08, -.4);
  shopContents(b, kind, lit, gw, rd - 1.2, -1.2, .02);
  b.build(g);
  const sw = Math.min(gw * .6, name.length * .42 + .8), shh = fasciaH * .62;
  litPanel(textTex(name, { w: Math.round(200 * sw / shh), h: 200, bg: null, color: fg, weight: 600, spacing: 8, pad: .2 }), sw, shh, { parent: g, x: 0, y: shopH + fasciaH / 2, z: -.005, depth: .02, transparent: true, glow: lit ? 1.1 : .25 });   // floating letters
  g.userData.size = { w, h, d: depth }; g.userData.anchors = { entrance: [0, 0, 0] };
  return g;
}
/** Stretch of mall concourse around a gap (−z side, facing +z) where the world's own shop stands. */
export function mallShell(o = {}) {
  const { w = 46, h = 6.5, lit = true, light = false, shopH = 4.6, floorColor = '#efe9df', accent = '#5b5148', oppDepth = 3, island = 'planter' } = o;
  const gw = o.shopGap?.w ?? 16, gd = o.shopGap?.d ?? 12, d = o.d ?? gd + 11 + oppDepth, g = root(o), zS = -d / 2 + gd, zO = d / 2 - oppDepth, cz = zO - zS, zc = (zS + zO) / 2 + .4;
  const mk = () => { const p = new THREE.Group(); g.add(p); return p; };
  const parts = { floor: mk(), ceiling: mk(), opposite: mk(), sides: mk(), voidRail: mk(), columns: mk(), neighbours: mk(), bulkhead: mk(), signs: mk() };
  const vw = Math.min(12, gw - 3), vd = Math.min(3.4, cz - 7), tile = tiled('mall', T.mallTile, 3.2, floorColor, { roughness: .18, metalness: .05 }), band = flat(accent, .2), white = flat('#f4f2ee', .85), steel = flat('#c9ccce', .25, .9);
  // floor with void opening + border bands
  { const b = new Batch(), x0 = -w / 2, x1 = w / 2, zv0 = zc - vd / 2, zv1 = zc + vd / 2;
    if (island === 'void') { b.box(tile, w, .1, zv0 - zS, 0, -.05, (zS + zv0) / 2); b.box(tile, w, .1, zO - zv1, 0, -.05, (zO + zv1) / 2);
      b.box(tile, (w - vw) / 2, .1, vd, (x0 - vw / 2) / 2, -.05, zc); b.box(tile, (w - vw) / 2, .1, vd, (x1 + vw / 2) / 2, -.05, zc); }
    else b.box(tile, w, .1, cz, 0, -.05, (zS + zO) / 2);
    for (const z of [zS + .45, zO - .45]) b.box(band, w, .006, .3, 0, .003, z);
    for (const z of [zv0 - .7, zv1 + .7]) b.box(band, vw + 1.7, .006, .2, 0, .003, z); for (const sx of [-1, 1]) b.box(band, .2, .006, vd + 1.4, sx * (vw / 2 + .75), .003, zc);
    for (let x = x0 + 5.75; x < x1 - 1; x += 11.5) if (Math.abs(x) > vw / 2 + 1) b.box(band, .2, .006, cz - .9, x, .003, (zS + zO) / 2);
    if (island === 'void') { b.box(white, vw + .3, 1.2, .15, 0, -.6, zv0 - .075); b.box(white, vw + .3, 1.2, .15, 0, -.6, zv1 + .075); for (const sx of [-1, 1]) b.box(white, .15, 1.2, vd, sx * (vw / 2 + .075), -.6, zc);
    const low = new THREE.MeshStandardMaterial({ map: T.mallTile(), color: '#cfc6b8', emissive: '#ffe9c8', emissiveIntensity: lit ? .35 : .1, roughness: .4 }); low.userData.wuv = 3.2; low.userData.noShadow = true;
    b.box(low, vw + 6, .1, vd + 6, 0, -5.2, zc); b.box(flat('#3a3632', .9), vw + 6, 4, .1, 0, -3.2, zc - vd / 2 - 3); b.box(flat('#3a3632', .9), vw + 6, 4, .1, 0, -3.2, zc + vd / 2 + 3); }
    b.build(parts.floor); }
  // glass balustrade + benches + planters
  { const b = new Batch(), gc = glassClear(), tim = boards('#a9794f'), stone = plaster('#d8d2c6');
    const side = (len) => { b.box(gc, len, 1.0, .02, 0, .6, 0); b.box(steel, len, .1, .08, 0, .05, 0); b.box(steel, len + .06, .04, .07, 0, 1.12, 0); for (let i = 0, n = Math.round(len / 1.5); i <= n; i++) b.box(steel, .04, 1.1, .05, -len / 2 + len * i / n, .55, 0); };
    const lf = [flat('#3f7a3a', .8), flat('#2f6431', .8), flat('#5a9448', .8)];
    if (island === 'void') { b.at(0, 0, zc - vd / 2 - .1, 0, () => side(vw + .2)); b.at(0, 0, zc + vd / 2 + .1, 0, () => side(vw + .2));
      for (const sx of [-1, 1]) b.at(sx * (vw / 2 + .1), 0, zc, Math.PI / 2, () => side(vd + .2)); }
    else if (island === 'planter') { const len = Math.max(2.4, Math.min(4.2, vw / 2 - 2.2)), pd = Math.min(1.5, vd - 1.2), hedge = tiled('hedge', T.hedge, .8, '#ffffff', { roughness: 1 }), bl = Math.min(2.4, len - .6);
      for (const sx of [-1, 1]) { const px = sx * (vw / 2 - len / 2 + .5);   // two low planter islands with benches; the centre axis in front of the shop stays clear
        b.box(stone, len, .5, pd, px, .25, zc); b.box(flat('#3b2d22', 1), len - .2, .04, pd - .2, px, .5, zc); b.box(hedge, len - .5, .4, pd - .6, px, .72, zc);
        for (let k = 0; k < 3; k++) bladePlant(b, px + (k - 1) * (len - 1.3) / 2, .9, zc, 10, .7, .75);
        for (const sz of [-1, 1]) { b.box(stone, bl, .4, .1, px, .2, zc + sz * (pd / 2 + .08)); b.box(tim, bl, .05, .5, px, .425, zc + sz * (pd / 2 + .3), { uv: [2, .5] }); for (const ex of [-1, 1]) b.box(steel, .05, .4, .44, px + ex * (bl / 2 - .1), .2, zc + sz * (pd / 2 + .3)); } } }
    if (island !== 'none') for (const sx of [-1, 1]) { const x = sx * (vw / 2 + 1.7); if (island === 'void') { b.box(stone, .5, .4, 2.2, x, .2, zc); b.box(tim, .56, .05, 2.26, x, .425, zc, { uv: [.5, 2] }); }
      const px = sx * (vw / 2 + 3.1); b.box(stone, 1.3, .6, 1.3, px, .3, zc); b.box(flat('#3b2d22', 1), 1.1, .04, 1.1, px, .6, zc);
      bladePlant(b, px, .6, zc, 18, 1.6, .75); bladePlant(b, px, .6, zc, 12, .6, 1.2); }
    b.build(parts.voidRail); }
  // columns
  { const b = new Batch(), cl = plaster('#ece6da');
    for (const x of [-(w / 2 - 3.5), -(gw / 2 + 1.6), gw / 2 + 1.6, w / 2 - 3.5]) for (const z of [zS + 1.0, zO - 1.0]) { b.cyl(cl, .42, .42, h, x, h / 2, z, { seg: 24 }); b.cyl(steel, .45, .45, .18, x, .09, z, { seg: 24 }); b.cyl(steel, .45, .45, .06, x, 2.4, z, { seg: 24 }); }
    b.build(parts.columns); }
  // neighbours either side of the gap, the opposite side, and the two ends
  let k = 0; const shop = (parent, x, z, ry, ww, dep, i) => mallShopfront({ parent, x, z, ry, w: ww, h, depth: dep, name: MALL_SHOPS[i][0], kind: MALL_SHOPS[i][1], lit, fascia: ['#2b2b30', '#f5f2ea', '#3a2a22', '#123a4a', '#5a1f38'][i % 5], fg: i % 5 === 1 ? '#2a2a2a' : '#ffffff' });
  const sideLen = (w - gw) / 2, nS = Math.max(1, Math.round(sideLen / 8));
  for (const sx of [-1, 1]) for (let i = 0; i < nS; i++) shop(parts.neighbours, sx * (gw / 2 + sideLen * (i + .5) / nS), zS, 0, sideLen / nS, gd, k++ % 4);
  const nO = Math.max(1, Math.round(w / 9.2)); for (let i = 0; i < nO; i++) shop(parts.opposite, -w / 2 + w * (i + .5) / nO, zO, Math.PI, w / nO, oppDepth, 4 + (i % 5));
  shop(parts.sides, -w / 2, (zS + zO) / 2, Math.PI / 2, cz, 2, 9); shop(parts.sides, w / 2, (zS + zO) / 2, -Math.PI / 2, cz, 2, 10);
  // bulkhead above the gap (the world shop's own fascia sits below it)
  { const b = new Batch(); b.box(plaster('#e9e4da'), gw, h - shopH, .4, 0, (h + shopH) / 2, zS - .2); b.build(parts.bulkhead); }
  // ceiling: slab, lowered bulkhead strips with cove light and downlights, light panels, atrium coffer over the void
  { const b = new Batch(), cw = flat('#f6f4f0', .9), dl = emis('#fff1d6', lit ? 3 : 1.2), bz = 2.6;
    b.box(cw, w, .2, cz, 0, h + .1, (zS + zO) / 2);
    for (const sz of [-1, 1]) { const z = sz < 0 ? zS + bz / 2 : zO - bz / 2; b.box(cw, w, .5, bz, 0, h - .25, z); b.box(emis('#ffe9c4', lit ? 2.2 : .8), w, .05, .1, 0, h - .44, z - sz * (bz / 2 + .06));
      for (let x = -w / 2 + 1.2; x < w / 2; x += 1.8) for (const dz of [-.6, .6]) b.add(dl, new THREE.CircleGeometry(.09, 12), x, h - .502, z + dz, { rx: Math.PI / 2 }); }
    for (let x = -w / 2 + 3; x < w / 2 - 1; x += 4.6) if (Math.abs(x) > vw / 2 + 1) b.box(emis('#ffffff', lit ? 2.4 : 1), 1.2, .03, 1.2, x, h - .015, zc);
    b.box(emis('#f4f8ff', lit ? 2.2 : 1), vw, .03, vd, 0, h - .015, zc); b.box(cw, vw + .5, .12, .25, 0, h - .06, zc - vd / 2 - .12); b.box(cw, vw + .5, .12, .25, 0, h - .06, zc + vd / 2 + .12);
    b.build(parts.ceiling);
    if (light) for (const x of [-w / 3, 0, w / 3]) { const pl = new THREE.PointLight('#fff2dc', 140, 0, 2); pl.position.set(x, h - 1.2, zc); parts.ceiling.add(pl); } }
  // wayfinding: hanging signs + directory totem
  { const b = new Batch(), sg = '#16323a';
    for (const sx of [-1, 1]) { const x = sx * (vw / 2 + 5), t = textTex(sx < 0 ? '←  TANDAS · SURAU        LIF  →' : '←  PARKIR P2        MEDAN SELERA  →', { w: 1024, h: 200, bg: sg, color: '#ffffff', weight: 500, pad: .28 });
      litPanel(t, 2.8, .55, { parent: parts.signs, x, y: 3.7, z: zc + .035, depth: .06, edge: sg, glow: lit ? .9 : .3 }); litPanel(t, 2.8, .55, { parent: parts.signs, x, y: 3.7, z: zc - .035, ry: Math.PI, depth: .06, edge: sg, glow: lit ? .9 : .3 });
      for (const dx of [-1.1, 1.1]) b.cyl(steel, .012, .012, h - 3.975, x + dx, (h + 3.975) / 2, zc, { seg: 6 }); }
    const tx = -(gw / 2 + 3.4), tz = zS + 3.0; b.box(flat('#24262a', .4, .3), .95, 2.1, .2, tx, 1.05, tz); b.box(steel, 1.05, .06, .3, tx, .03, tz);
    b.build(parts.signs);
    const dt = canvasTex(360, 720, (c, cw, ch) => { c.fillStyle = '#f7f5f0'; c.fillRect(0, 0, cw, ch); c.fillStyle = sg; c.fillRect(0, 0, cw, 120); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `600 44px ${FONT_SANS}`; c.fillText('DIREKTORI', cw / 2, 62); c.font = `500 24px ${FONT_SANS}`; c.fillText('DIRECTORY', cw / 2, 98);
      c.textAlign = 'left'; MALL_SHOPS.forEach((s, i) => { c.fillStyle = ['#b03a5b', '#2f7d6a', '#c9892b', '#2f5d8a'][i % 4]; c.fillRect(30, 150 + i * 50, 34, 34); c.fillStyle = '#2a2a2a'; c.font = `500 24px ${FONT_SANS}`; c.fillText(s[0], 80, 176 + i * 50); }); });
    litPanel(dt, .8, 1.6, { parent: parts.signs, x: tx, y: 1.2, z: tz + .105, depth: .01, glow: lit ? .9 : .4 }); }
  g.userData.parts = parts; g.userData.size = { w, h, d };
  g.userData.anchors = { shop: { x: 0, z: zS - gd / 2, w: gw, d: gd, frontZ: zS, clearH: shopH }, concourse: { z0: zS, z1: zO, zc }, view: [0, 1.6, zO - 1.2] };
  return g;
}

// ================================================================== 4. SKYLINE + BACKDROPS
function facadeTex(style, haze, hazeColor, emissive) {   // 8 bays × 8 floors, 128 px per 3.2 m
  return M(`fac|${style}|${haze}|${hazeColor}|${emissive}`, () => wrap(canvasTex(1024, 1024, (g, w, h) => {
    const c = 128, R = (a, b2) => a + rnd() * (b2 - a), pick = (a) => a[(rnd() * a.length) | 0];
    const GL = ['#3b4a55', '#46565f', '#33414b', '#52626c', '#4a5a66'], CU = ['#d9d2c2', '#c9b79a', '#b8c4c9', '#e6dfd0', '#a9b7a0', '#c7a9a0', '#8fa3b5'], WARM = ['#ffd28a', '#ffc978', '#ffe2b0', '#ffd9a0', '#dfeaff'];
    g.fillStyle = emissive ? '#000' : style === 'office' ? '#5f7f95' : '#ecebe6'; g.fillRect(0, 0, w, h);
    if (emissive && haze > 0) { g.globalAlpha = Math.min(1, haze * 1.5); g.fillStyle = hazeColor; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    const pane = (x, y, pw, ph, p) => {
      if (emissive) { if (rnd() < p) { g.globalAlpha = R(.45, 1); g.fillStyle = pick(WARM); g.fillRect(x + 1, y + 1, pw - 2, ph - 2); g.globalAlpha = 1; } return; }
      const base = pick(GL), gr = g.createLinearGradient(0, y, 0, y + ph); gr.addColorStop(0, shade(base, .12)); gr.addColorStop(1, shade(base, -.04)); g.fillStyle = gr; g.fillRect(x, y, pw, ph);
      const r = rnd(); if (r < .28) { g.globalAlpha = .78; g.fillStyle = pick(CU); g.fillRect(x, y, pw, ph * R(.3, 1)); g.globalAlpha = 1; } else if (r < .42) { g.globalAlpha = .78; g.fillStyle = pick(CU); g.fillRect(x, y, pw * R(.25, .5), ph); g.globalAlpha = 1; }
      g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(x, y, pw, 3); g.fillRect(x, y, 2, ph); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x - 2, y + ph, pw + 4, 3);
    };
    for (let j = 0; j < 8; j++) { const rowLit = rnd() < .22 ? .7 : .12;
      for (let i = 0; i < 8; i++) { const x = i * c, y = j * c;
        if (style === 'office') {
          for (let k = 0; k < 2; k++) { const px = x + k * 64;
            if (emissive) { if (rnd() < rowLit) { g.globalAlpha = R(.4, .95); g.fillStyle = pick(WARM); g.fillRect(px + 4, y + 6, 56, 76); g.globalAlpha = 1; } continue; }
            const base = pick(['#4f7088', '#5a7f98', '#466377', '#6a8fa6', '#557a92']), gr = g.createLinearGradient(0, y, 0, y + 86); gr.addColorStop(0, shade(base, .13)); gr.addColorStop(1, shade(base, -.06)); g.fillStyle = gr; g.fillRect(px + 2, y + 2, 60, 84);
            if (rnd() < .22) { g.globalAlpha = .3; g.fillStyle = '#e3eaee'; g.fillRect(px + 2, y + 2, 60, 84 * R(.2, .75)); g.globalAlpha = 1; }
            g.fillStyle = '#3b5566'; g.fillRect(px + 2, y + 88, 60, 38); g.fillStyle = '#c3d0d8'; g.fillRect(px, y, 2, c); }
          if (!emissive) { g.fillStyle = '#c3d0d8'; g.fillRect(x, y, c, 2); g.fillRect(x, y + 86, c, 2); }
        } else if (style === 'strip') {
          if (!emissive) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(x, y + 88, c, 40); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + 124, c, 4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + 20, c, 5); }
          for (let k = 0; k < 4; k++) pane(x + k * 32 + 1, y + 25, 30, 58, rowLit);
        } else if (style === 'punch') {
          for (const px of [14, 72]) { pane(x + px, y + 30, 42, 60, .2); if (!emissive) { g.fillStyle = '#d9d9d4'; g.fillRect(x + px + 20, y + 30, 2, 60); } }
          if (!emissive) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(x, y, c, 2); g.fillRect(x, y, 2, c); }
        } else {   // apartment: recessed balcony with parapet, sliding door, laundry, air-con + one bedroom window
          if (!emissive) { const gr = g.createLinearGradient(0, y + 12, 0, y + 124); gr.addColorStop(0, '#4b4f54'); gr.addColorStop(1, '#8a8c8c'); g.fillStyle = gr; g.fillRect(x + 8, y + 12, 66, 112); }
          pane(x + 14, y + 22, 42, 78, .3);
          if (!emissive) {
            if (rnd() < .5) { g.fillStyle = '#e4e2dc'; g.fillRect(x + 57, y + 60, 15, 20); g.fillStyle = '#555'; g.beginPath(); g.arc(x + 64.5, y + 70, 5, 0, 7); g.fill(); }
            if (rnd() < .3) for (let k = 0; k < 4; k++) { g.fillStyle = pick(PAL); g.fillRect(x + 12 + k * 13, y + 64, 10, 14 + rnd() * 10); }
            g.fillStyle = '#f4f3ee'; g.fillRect(x + 4, y + 86, 74, 38); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 4, y + 86, 74, 3); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 4, y + 122, 74, 4);
            g.fillStyle = 'rgba(0,0,0,.06)'; for (let k = 0; k < 3; k++) g.fillRect(x + 22 + k * 19, y + 92, 2, 28); }
          pane(x + 88, y + 36, 30, 46, .25);
          if (!emissive) { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y, c, 3); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(x + 80, y, 2, c); }
        } } }
    if (!emissive) { for (let i = 0; i < 46; i++) { const x = rnd() * w, y = rnd() * h, l = 40 + rnd() * 180, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, 'rgba(70,62,50,.13)'); gr.addColorStop(1, 'rgba(70,62,50,0)'); g.fillStyle = gr; g.fillRect(x, y, 3 + rnd() * 10, l); }
      if (haze > 0) { g.globalAlpha = haze; g.fillStyle = hazeColor; g.fillRect(0, 0, w, h); g.globalAlpha = 1; } }
  })));
}
const facadeMat = (style, tint, haze, hazeColor, lit) => M(`facm|${style}|${tint}|${haze}|${hazeColor}|${lit}`, () => {
  const m = new THREE.MeshStandardMaterial({ map: facadeTex(style, haze, hazeColor, false), color: tint, roughness: style === 'office' ? .35 : .88, metalness: style === 'office' ? .3 : 0 });
  const nightIntensity = 0.85 * (1 - haze * .45);
  m.emissiveMap = facadeTex(style, 0, '#000000', true);
  m.emissive = new THREE.Color('#ffeed0');
  m.emissiveIntensity = lit || _townNight ? nightIntensity : 0;
  if (!lit) trackNight(m, 0, nightIntensity);
  return m;
});
/** adds one tower to a batch (origin = centre of footprint). bay ≈ 3.2 m, floor ≈ 3.2 m */
function tower(b, { w, d, h, style, tint, haze, hazeColor, lit, cap = true }) {
  const m = facadeMat(style, tint, haze, hazeColor, lit), fl = Math.max(1, Math.round(h / 3.2)), plain = flat(new THREE.Color(tint).lerp(new THREE.Color(hazeColor), haze).multiplyScalar(.93).getStyle(), .9);
  const side = (len, x, z, ry) => b.add(m, new THREE.PlaneGeometry(len, h), x, h / 2, z, { ry, uv: [Math.max(1, Math.round(len / 3.2)) / 8, fl / 8] });
  side(w, 0, d / 2, 0); side(w, 0, -d / 2, Math.PI); side(d, w / 2, 0, Math.PI / 2); side(d, -w / 2, 0, -Math.PI / 2);
  b.box(plain, w + .3, .9, d + .3, 0, h + .45, 0);
  if (style !== 'office') { const nb = Math.max(1, Math.round(w / 3.2)), bw = w / nb;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(plain, .9, h, .9, sx * (w / 2 - .1), h / 2, sz * (d / 2 - .1));
    for (let k = (nb % 2 ? 3 : 2); k < nb - 1; k += (style === 'strip' ? 4 : 2)) for (const sz of [-1, 1]) b.box(plain, .32, h, .45, -w / 2 + k * bw, h / 2, sz * (d / 2 + .2)); }
  else { b.box(plain, w + .5, 1.6, d + .5, 0, h - .8, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(plain, .5, h, .5, sx * w / 2, h / 2, sz * d / 2); }
  if (cap) { b.box(plain, w * .35, 2.6, d * .45, (rnd() - .5) * w * .3, h + 1.8, 0); if (style === 'office' && rnd() < .6) b.cyl(plain, .12, .2, 9, 0, h + 7, 0, { seg: 6 }); }
}
const TINTS = ['#ffffff', '#f3e9d8', '#e3ecf2', '#f0ddd0', '#e6eedc'];
/** Distant blocks on an arc behind the scene (beyond −z). arc in degrees measured from the −z direction. ~8–16 draw calls in total. */
export function skyline(o = {}) {
  const { radius = 120, arc = [-70, 70], count = 18, style = 'city', lit = false, haze = .2, hazeColor = lit ? '#1b2540' : '#b7c7d8' } = o;
  const g = root(o), b = new Batch(), styles = style === 'suburb' ? ['apt', 'apt', 'punch', 'strip'] : ['apt', 'office', 'strip', 'punch', 'office'];
  for (let i = 0; i < count; i++) { const a = (arc[0] + (arc[1] - arc[0]) * (i + .2 + rnd() * .6) / count) * Math.PI / 180, R = radius * (.85 + rnd() * .45), st = styles[(rnd() * styles.length) | 0];
    const h = style === 'suburb' ? 14 + rnd() * 30 : st === 'office' ? 40 + rnd() * 50 : 22 + rnd() * 50, w = st === 'office' ? 18 + rnd() * 10 : 20 + rnd() * 22, d = 13 + rnd() * 8;
    b.at(R * Math.sin(a), 0, -R * Math.cos(a), -a + (rnd() - .5) * .5, () => tower(b, { w, d, h, style: st, tint: TINTS[(rnd() * TINTS.length) | 0], haze: Math.min(.8, haze * (R > radius * 1.08 ? 1.3 : 1)), hazeColor, lit })); }
  b.build(g); g.traverse(m => { if (m.isMesh) m.castShadow = false; });
  g.userData.size = { w: radius * 2, h: 90, d: radius }; g.userData.anchors = {};
  return g;
}
/** Apartment block for the nearer background. */
export function apartmentBlock(o = {}) {
  const { floors = 12, w = 32, d = 14, color = '#f1e7d6', lit = false, haze = 0, hazeColor = lit ? '#1b2540' : '#c6d6e6', style = 'apt' } = o;
  const g = root(o), b = new Batch(), h = floors * 3.2, plain = plaster(shade(color, -.05));
  tower(b, { w, d, h, style, tint: color, haze, hazeColor, lit, cap: false });
  b.box(plain, 4.2, h + 3.2, d + 1.2, 0, (h + 3.2) / 2, 0); b.box(plain, w + .6, .9, d + .6, 0, h + .45, 0);     // lift / stair core + parapet
  for (const sx of [-1, 1]) b.box(plain, .5, h, d + .5, sx * (w / 2), h / 2, 0);
  for (let i = 0; i < 3; i++) b.cyl(flat('#27384f', .5), .7, .7, 1.4, -w / 4 + i * 1.8, h + 1.6, -d / 4, { seg: 12 });
  b.box(flat(shade(color, -.3), .8), w + .3, 3.4, d + .4, 0, 1.7, 0); b.box(M('lobby', () => new THREE.MeshStandardMaterial({ map: winTex(0, false), roughness: .1, metalness: .15 })), 4.4, 2.6, .1, 0, 1.3, d / 2 + .65, { uv: [1, 1] }); for (const x of [-2.2, -.75, .75, 2.2]) b.box(flat('#d9d7d0', .5), .08, 2.7, .14, x, 1.35, d / 2 + .67);
  b.box(plain, 6, .3, 3, 0, 3.05, d / 2 + 2.1); for (const sx of [-1, 1]) b.box(plain, .35, 2.9, .35, sx * 2.6, 1.45, d / 2 + 3.3);
  b.build(g); g.userData.size = { w: w + .6, h: h + 3.2, d: d + 1.2 }; g.userData.anchors = { entrance: [0, 0, d / 2 + .7] };
  return g;
}
/** Glass office tower on a podium. */
export function officeTower(o = {}) {
  const { floors = 20, w = 24, d = 24, color = '#e6f0f5', lit = false, haze = 0, hazeColor = lit ? '#1b2540' : '#c6d6e6' } = o;
  const g = root(o), b = new Batch(), h = floors * 3.2, ph = 9.6, st = plaster('#d9d6cf');
  b.at(0, ph, 0, 0, () => tower(b, { w, d, h: h - ph, style: 'office', tint: color, haze, hazeColor, lit, cap: false }));
  b.at(0, 0, 0, 0, () => tower(b, { w: w + 8, d: d + 8, h: ph, style: 'strip', tint: '#f1ede4', haze, hazeColor, lit, cap: false }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(st, 1.2, h + 1.5, 1.2, sx * (w / 2), (h + 1.5) / 2, sz * (d / 2));
  b.box(st, w * .6, 4, d * .6, 0, h + 2.4, 0); b.cyl(flat('#b9bec2', .4, .7), .1, .25, 14, 0, h + 11, 0, { seg: 6 });
  b.build(g); g.userData.size = { w: w + 8, h: h + 18, d: d + 8 }; g.userData.anchors = {};
  return g;
}
function domeGeo(r, h, onion = true) {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(.001, r * Math.pow(Math.cos(a), .85) * (onion ? 1 + .16 * Math.sin(Math.PI * Math.min(1, t / .55)) : 1)), h * (.7 * Math.sin(a) + .3 * t))); }
  return new THREE.LatheGeometry(pts, 28);
}
/** Small-town mosque: prayer hall, onion dome, corner domes, entrance portico, one or two minarets. */
export function mosque(o = {}) {
  const { color = '#f4f0e6', dome = '#c9a03a', trim = '#2f7d6a', minarets = 1, lit = false, w = 16, d = 16 } = o;
  const g = root(o), b = new Batch(), wall = plaster(color), tr = flat(trim, .7), dm = flat(dome, .35, .55), h = 7, gold = flat('#d9b24a', .3, .8);
  b.box(wall, w, h, d, 0, h / 2, 0); b.box(wall, w + .3, .7, d + .3, 0, h + .35, 0); b.box(tr, w + .34, .18, d + .34, 0, h - .2, 0); b.box(tr, w + .1, .5, d + .1, 0, .25, 0);
  const arch = (x, z, ry, ww = 1.0, wh = 2.6, y = 1.6) => b.at(x, 0, z, ry, () => { const gm = plainWin(lit, .9); b.box(gm, ww, wh, .06, 0, y + wh / 2, .02); b.cyl(gm, ww / 2, ww / 2, .06, 0, y + wh, .02, { rx: Math.PI / 2, seg: 20 });
    b.box(tr, ww + .24, .1, .14, 0, y - .05, .05); for (const sx of [-1, 1]) b.box(tr, .1, wh, .1, sx * (ww / 2 + .05), y + wh / 2, .04); });
  for (let i = 0; i < 5; i++) { const t = (i - 2) * (d - 3) / 4; arch(-w / 2, t, -Math.PI / 2); arch(w / 2, t, Math.PI / 2); arch(t, -d / 2, Math.PI); if (Math.abs(i - 2) === 2) arch(t, d / 2, 0); }
  // portico with three arches and the main door
  const pw = 9, pd = 3.2, ph = 4.6, zp = d / 2 + pd / 2;
  b.box(wall, pw, .6, pd, 0, ph + .3, zp); b.box(tr, pw + .1, .14, pd + .1, 0, ph + .05, zp);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (pw - .6) / 3; b.cyl(wall, .22, .26, ph, x, ph / 2, d / 2 + pd - .3, { seg: 14 }); b.box(tr, .6, .2, .6, x, .1, d / 2 + pd - .3); b.box(wall, .62, .22, .62, x, ph - .11, d / 2 + pd - .3); }
  b.box(flat('#5a3b24', .7), 2.2, 3.2, .1, 0, 1.6, d / 2 + .03); b.cyl(flat('#5a3b24', .7), 1.1, 1.1, .1, 0, 3.2, d / 2 + .03, { rx: Math.PI / 2, seg: 20 }); b.box(pave('#cfc8ba'), pw + 1, .3, pd + 1.2, 0, .15, zp + .3);
  // domes
  b.cyl(wall, 4.3, 4.3, 1.8, 0, h + .7 + .9, 0, { seg: 28 }); b.cyl(tr, 4.4, 4.4, .2, 0, h + 2.5, 0, { seg: 28 }); b.add(dm, domeGeo(4.3, 5.2), 0, h + 2.6, 0);
  const finial = (x, y, z, s = 1) => { b.cyl(gold, .05 * s, .07 * s, 1.6 * s, x, y + .8 * s, z, { seg: 6 }); b.sph(gold, .2 * s, x, y + .5 * s, z); b.add(gold, new THREE.TorusGeometry(.32 * s, .05 * s, 6, 16, Math.PI * 1.5), x, y + 1.75 * s, z, { rz: Math.PI * .75 }); };
  finial(0, h + 7.8, 0, 1.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (w / 2 - 1.5), z = sz * (d / 2 - 1.5); b.cyl(wall, 1.1, 1.1, .8, x, h + 1.1, z, { seg: 16 }); b.add(dm, domeGeo(1.1, 1.5), x, h + 1.5, z); finial(x, h + 3.0, z, .45); }
  // minarets
  const mins = minarets >= 2 ? [-1, 1] : [1];
  for (const sx of mins) { const x = sx * (w / 2 + 2.2), z = d / 2 - 1; b.box(wall, 2.4, 5, 2.4, x, 2.5, z); b.box(tr, 2.5, .2, 2.5, x, 5, z); b.cyl(wall, .95, 1.1, 11, x, 10.5, z, { seg: 16 });
    b.cyl(wall, 1.6, 1.0, .5, x, 16.1, z, { seg: 16 }); b.cyl(tr, 1.62, 1.62, .12, x, 16.4, z, { seg: 16 }); for (let k = 0; k < 12; k++) b.cyl(wall, .04, .04, .9, x + Math.cos(k * Math.PI / 6) * 1.5, 16.9, z + Math.sin(k * Math.PI / 6) * 1.5, { seg: 5 });
    b.add(wall, new THREE.TorusGeometry(1.5, .05, 5, 20), x, 17.35, z, { rx: Math.PI / 2 }); b.cyl(lit ? glassLit('#ffe2ad', 1.4) : wall, .7, .7, 3.2, x, 17.9, z, { seg: 12 }); b.cyl(tr, .95, .75, .3, x, 19.6, z, { seg: 12 });
    b.add(dm, domeGeo(.85, 1.5), x, 19.75, z); finial(x, 21.2, z, .5); }
  b.build(g); g.userData.size = { w: w + (minarets >= 2 ? 9.2 : 4.6), h: 23, d: d + pd + 1 }; g.userData.anchors = { entrance: [0, 0, d / 2 + pd + 1], door: [0, 0, d / 2] };
  return g;
}
/** Elevated concrete water tank (mushroom type) seen above housing estates. */
export function waterTank(o = {}) {
  const { h = 22, color = '#dcd9d0', r = 5 } = o, g = root(o), b = new Batch(), c = plaster(color), st = flat('#8d9399', .5, .6);
  const P = [[1.9, 0], [1.6, 1.2], [1.35, h * .58], [1.7, h * .7], [r * .92, h * .84], [r, h * .87], [r, h * .98], [r * .9, h], [.4, h + .7], [.001, h + .75]].map(p => new THREE.Vector2(p[0], p[1]));
  b.add(c, new THREE.LatheGeometry(P, 28), 0, 0, 0); b.cyl(flat(shade(color, -.2), .9), r + .02, r + .02, .25, 0, h * .925, 0, { seg: 28 });
  for (let y = 1; y < h * .82; y += .35) b.box(st, .4, .03, .03, 0, y, 1.45 + Math.max(0, (y - h * .7)) * 0); b.box(st, .03, h * .82, .03, -.2, h * .41, 1.47); b.box(st, .03, h * .82, .03, .2, h * .41, 1.47);
  b.cyl(st, .03, .03, 2.2, 0, h + 1.6, 0, { seg: 5 }); b.box(flat('#6f7377', .9), 3.2, .25, 3.2, 0, .125, 0);
  b.build(g); g.userData.size = { w: r * 2, h: h + 2.7, d: r * 2 }; g.userData.anchors = {};
  return g;
}
/** Unipole roadside billboard. `text: null` = blank white face. */
export function billboard(o = {}) {
  const { text = ['RUANG IKLAN', 'UNTUK DISEWA'], sub = 'Advertising space available', w = 9, h = 4.5, poleH = 8, bg = '#f4f1e8', fg = '#1d3557', lit = false } = o;
  const g = root(o), b = new Batch(), st = flat('#7b8187', .45, .7), dk = flat('#3a3d41', .6, .4), yc = poleH + h / 2;
  b.cyl(st, .38, .42, poleH + h * .6, 0, (poleH + h * .6) / 2, -.35, { seg: 16 }); b.cyl(dk, .7, .7, .12, 0, .06, -.35, { seg: 16 });
  b.box(dk, w + .2, h + .2, .45, 0, yc, 0); b.box(flat('#c9c9c4', .8), w, h, .03, 0, yc, -.24);
  b.box(st, w + .2, .05, .7, 0, poleH - .2, .45); bars(b, st, -w / 2, w / 2, poleH - .18, poleH + .7, .78, 1.2, .03);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * w / 4; b.box(st, .04, .04, .9, x, poleH - .1, .7); b.box(lit ? emis('#fff3d6', 3) : flat('#e9e9e4', .4), .5, .08, .16, x, poleH - .02, 1.12); }
  b.build(g);
  const t = text ? textTex([...(Array.isArray(text) ? text : [text]), ...(sub ? [{ t: sub, size: .36, weight: 500 }] : [])], { w: 2048, h: Math.round(2048 * h / w), bg, color: fg, weight: 700, pad: .16, border: fg, borderW: 12 }) : canvasTex(8, 8, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 8, 8); });
  litPanel(t, w, h, { parent: g, x: 0, y: yc, z: .235, depth: .03, glow: lit ? .8 : 0 });
  g.userData.size = { w: w + .2, h: poleH + h + .1, d: 1.6 }; g.userData.anchors = { face: [0, yc, .25] };
  return g;
}
/** Roadside bus shelter with bench, poster panel and stop sign. Open side faces +z (the road). */
export function busStop(o = {}) {
  const { w = 4.2, d = 1.7, color = '#2f6f8f', lit = false, sign = true } = o, g = root(o), b = new Batch(), st = flat(color, .5, .4), al = flat('#c3c7ca', .35, .7), h = 2.45;
  b.box(pave('#c3bcae'), w + .5, .04, d + .5, 0, .02, 0);
  for (const x of [-w / 2 + .06, 0, w / 2 - .06]) { b.box(st, .09, h, .09, x, h / 2, -d / 2 + .06); b.box(st, .07, .07, d + .25, x, h + .0, .1, { rx: -.09 }); }
  b.box(zinc('#d9dde0'), w + .5, .04, d + .6, 0, h + .07, .1, { rx: -.09, uv: [(w + .5) / 1.2, (d + .6) / 1.2] }); b.box(st, w + .54, .14, .05, 0, h + .12, d / 2 + .42);
  for (const sx of [-1, 1]) { b.box(glassClear(), w / 2 - .2, 1.6, .012, sx * w / 4, 1.2, -d / 2 + .06); b.box(al, w / 2 - .14, .04, .04, sx * w / 4, .4, -d / 2 + .06); b.box(al, w / 2 - .14, .04, .04, sx * w / 4, 2.0, -d / 2 + .06); }
  const tim = boards('#a57a50'); for (let i = 0; i < 3; i++) b.box(tim, w * .62, .04, .11, -w * .12, .46, -d / 2 + .34 + i * .13, { uv: [2, .1] });
  for (const x of [-w * .38, w * .14]) { b.box(al, .05, .44, .05, x, .22, -d / 2 + .3); b.box(al, .05, .44, .05, x, .22, -d / 2 + .62); b.box(al, .05, .04, .38, x, .43, -d / 2 + .46); }
  b.box(flat('#2c2f33', .5, .4), .1, 1.9, 1.25, w / 2 - .06, 1.15, .05);
  if (sign) { b.cyl(al, .035, .035, 2.7, w / 2 + .55, 1.35, d / 2 - .1, { seg: 8 }); }
  b.build(g);
  const poster = canvasTex(400, 600, (c, cw, ch) => { c.fillStyle = '#eaf4ee'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#2f7d6a'; c.fillRect(0, 0, cw, 150); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 52px ${FONT_SANS}`; c.fillText('JAGA', cw / 2, 70); c.fillText('KEBERSIHAN', cw / 2, 128);
    c.fillStyle = '#2f7d6a'; c.beginPath(); c.arc(cw / 2, 330, 110, 0, 7); c.fill(); c.fillStyle = '#eaf4ee'; c.beginPath(); c.arc(cw / 2 + 30, 300, 90, 0, 7); c.fill(); c.fillStyle = '#35424a'; c.font = `500 30px ${FONT_SANS}`; c.fillText('Bandar bersih, hidup ceria', cw / 2, 510); c.fillText('Keep our town clean', cw / 2, 552); });
  litPanel(poster, 1.1, 1.65, { parent: g, x: w / 2 - .115, y: 1.15, z: .05, ry: -Math.PI / 2, depth: .012, glow: lit ? .9 : 0 });
  if (sign) { const t = canvasTex(256, 320, (c, cw, ch) => { c.fillStyle = '#1763a6'; c.beginPath(); c.roundRect(0, 0, cw, ch, 24); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(48, 40, 160, 130, 20); c.fill(); c.fillStyle = '#1763a6'; c.fillRect(64, 60, 128, 50); c.fillStyle = '#1763a6'; c.beginPath(); c.arc(86, 150, 12, 0, 7); c.arc(170, 150, 12, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 40px ${FONT_SANS}`; c.fillText('HENTIAN', cw / 2, 232); c.fillText('BAS', cw / 2, 280); });
    for (const r of [0, Math.PI]) litPanel(t, .46, .58, { parent: g, x: w / 2 + .55, y: 2.45, z: d / 2 - .1 + (r ? -.012 : .012), ry: r, depth: .02, edge: '#c3c7ca' }); }
  g.userData.size = { w: w + .5, h: h + .3, d: d + .6 }; g.userData.anchors = { seat: [-w * .12, .48, -d / 2 + .47], seats: [[-w * .12 - .7, .48, -d / 2 + .47], [-w * .12, .48, -d / 2 + .47], [-w * .12 + .7, .48, -d / 2 + .47]], wait: [w / 4, 0, .3] };
  return g;
}

// ================================================================== 5. SMALL LOCAL STRUCTURES
/** Roadside food stall (gerai) with zinc roof, counter, banner. Customers stand at +z. */
export function gerai(o = {}) {
  const { w = 3, d = 2.2, color = '#2f7d6a', text = 'GERAI MAK TEH', sub = 'Nasi Lemak  ·  Kuih  ·  Air Balang', lit = false, stools = true } = o;
  const g = root(o), b = new Batch(), wd = flat('#7a5a3c', .85), ply = plaster(color), top = flat('#d9d4c8', .5);
  for (const sx of [-1, 1]) { b.box(wd, .08, 2.45, .08, sx * (w / 2 - .04), 1.225, d / 2 - .04); b.box(wd, .08, 2.1, .08, sx * (w / 2 - .04), 1.05, -d / 2 + .04); b.box(wd, .06, .1, d + .5, sx * (w / 2 - .04), 2.3, 0, { rx: -.16 }); }
  b.box(wd, w, .08, .06, 0, 2.42, d / 2 - .04); b.box(wd, w, .08, .06, 0, 2.08, -d / 2 + .04);
  b.box(zinc('#c2c8cb'), w + .7, .03, d + 1.0, 0, 2.38, .1, { rx: -.16, uv: [(w + .7) / 1.2, (d + 1) / 1.2] });
  const cz = d / 2 - .4; b.box(ply, w - .16, .86, .05, 0, .43, cz + .28); for (const sx of [-1, 1]) b.box(ply, .05, .86, .6, sx * (w / 2 - .1), .43, cz); b.box(top, w - .06, .04, .7, 0, .88, cz);
  b.box(wd, w - .3, .04, .5, 0, .8, -d / 2 + .35); for (const sx of [-1, 1]) b.box(wd, .05, .8, .05, sx * (w / 2 - .25), .4, -d / 2 + .35);
  // goods: glass case, drink dispensers, trays, gas cylinder
  b.box(glassClear(), .9, .4, .45, -w / 2 + .75, 1.1, cz); b.box(flat('#c9ccce', .3, .8), .94, .03, .49, -w / 2 + .75, 1.31, cz); b.box(flat('#e7c98a', .8), .8, .08, .36, -w / 2 + .75, .95, cz);
  ['#e9a23b', '#c94f6d', '#7fb069'].forEach((c, i) => { const x = w / 2 - .45 - i * .34; b.cyl(M('drink' + c, () => { const m = mat(c, { roughness: .15, transparent: true, opacity: .8 }); m.userData.noShadow = true; return m; }), .13, .13, .34, x, 1.1, cz, { seg: 14 }); b.cyl(flat('#f2f2f0', .4), .14, .14, .05, x, 1.295, cz, { seg: 14 }); b.cyl(flat('#f2f2f0', .4), .15, .15, .03, x, .915, cz, { seg: 14 }); });
  b.box(flat('#b9bcbe', .3, .8), .5, .05, .34, .1, .925, cz); b.cyl(flat('#c8442f', .5, .3), .16, .16, .55, -w / 2 + .4, .28, -d / 2 + .9, { seg: 14 }); b.cyl(flat('#c8442f', .5, .3), .09, .12, .1, -w / 2 + .4, .6, -d / 2 + .9, { seg: 14 });
  if (stools) for (const [x, c] of [[-.6, '#c0392b'], [.5, '#2d6da3']]) { b.cyl(flat(c, .5), .14, .17, .44, x, .22, d / 2 + .75, { seg: 12 }); b.cyl(flat(c, .5), .16, .16, .03, x, .45, d / 2 + .75, { seg: 12 }); }
  b.box(lit ? emis('#ffe6b0', 3) : flat('#f5f2e8', .3), .08, .12, .08, 0, 2.2, cz - .3);
  b.build(g);
  litPanel(textTex(sub ? [text, { t: sub, size: .4, weight: 500 }] : [text], { w: 1536, h: Math.round(1536 * .55 / w), bg: shade(color, -.05), color: '#fff8e6', weight: 700, pad: .16, border: '#fff8e6', borderW: 4 }), w, .55, { parent: g, x: 0, y: 2.05, z: d / 2 + .02, depth: .02, glow: lit ? .7 : 0 });
  g.userData.size = { w: w + .7, h: 2.6, d: d + 1 }; g.userData.anchors = { worker: { x: 0, z: 0, ry: 0 }, customer: { x: 0, z: d / 2 + .7, ry: Math.PI }, top: .9 };
  return g;
}
/** Wakaf: open timber pavilion with a raised floor and two-tier pyramid roof. */
export function wakaf(o = {}) {
  const { w = 3, color = '#8a5d3b', roof = '#7a4a34' } = o, g = root(o), b = new Batch(), wd = boards(color), dk = flat(shade(color, -.14), .85), rm = roofTile(roof), fy = .55, ph = 2.5, R = (w / 2 + .65) * Math.SQRT2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(flat('#b9b4aa', .95), .3, .2, .3, sx * (w / 2 - .1), .1, sz * (w / 2 - .1)); b.box(dk, .14, ph - .2, .14, sx * (w / 2 - .1), (ph + .2) / 2, sz * (w / 2 - .1)); }
  b.box(wd, w, .06, w, 0, fy - .03, 0, { uv: [w / 1.2, 1] }); b.box(dk, w + .04, .16, w + .04, 0, fy - .14, 0);
  bars(b, dk, -w / 2 + .15, w / 2 - .15, fy + .08, fy + .75, -w / 2 + .1, .14, .03);
  for (const sx of [-1, 1]) b.at(sx * (w / 2 - .1), 0, 0, Math.PI / 2, () => bars(b, dk, -w / 2 + .15, w / 2 - .15, fy + .08, fy + .75, 0, .14, .03));
  b.box(dk, w + .1, .14, .1, 0, ph - .07, w / 2 - .1); b.box(dk, w + .1, .14, .1, 0, ph - .07, -w / 2 + .1); for (const sx of [-1, 1]) b.box(dk, .1, .14, w, sx * (w / 2 - .1), ph - .07, 0);
  b.add(rm, new THREE.CylinderGeometry(R * .5, R, .8, 4, 1, true), 0, ph + .4, 0, { ry: Math.PI / 4 }); b.box(dk, R * .72, .25, R * .72, 0, ph + .9, 0);
  b.add(rm, new THREE.ConeGeometry(R * .58, 1.1, 4), 0, ph + 1.55, 0, { ry: Math.PI / 4 }); b.cyl(dk, .03, .06, .5, 0, ph + 2.3, 0, { seg: 6 });
  b.box(dk, R * 1.42, .05, R * 1.42, 0, ph + .0, 0);
  for (let i = 0; i < 2; i++) b.box(i ? dk : flat('#b9b4aa', .95), 1.1, .04 + (i ? 0 : .14), .3, 0, i ? .36 : .09, w / 2 + .45 - i * .28);
  b.build(g); g.userData.size = { w: w + 1.3, h: ph + 2.55, d: w + 1.3 }; g.userData.anchors = { floor: [0, fy, 0], seat: [0, fy, -w / 4], front: [0, 0, w / 2 + .7] };
  return g;
}
/** Modern park shelter: steel posts, mono-pitch roof, picnic table with two benches. */
export function parkPavilion(o = {}) {
  const { w = 6, d = 4, color = '#3d4a52', roof = '#b9c0c4' } = o, g = root(o), b = new Batch(), st = flat(color, .5, .5), tim = boards('#a9794f'), conc = flat('#bcb7ad', .95);
  b.box(pave('#c9c2b4'), w + 1, .08, d + 1, 0, .04, 0);
  for (const x of [-w / 2 + .2, 0, w / 2 - .2]) for (const sz of [-1, 1]) { const hh = sz > 0 ? 3.0 : 2.6; b.box(st, .14, hh, .14, x, hh / 2, sz * (d / 2 - .2)); b.box(conc, .3, .25, .3, x, .2, sz * (d / 2 - .2)); }
  const p = Math.atan2(.4, d - .4);
  for (const x of [-w / 2 + .2, 0, w / 2 - .2]) b.box(st, .1, .18, d + 1.2, x, 2.86, 0, { rx: -p });
  b.box(zinc(roof), w + 1.2, .05, d + 1.4, 0, 2.99, 0, { rx: -p, uv: [(w + 1.2) / 1.2, (d + 1.4) / 1.2] }); b.box(st, w + 1.24, .16, .05, 0, 3.02 + Math.tan(p) * (d / 2 + .7), d / 2 + .7); b.box(st, w + 1.24, .16, .05, 0, 3.02 - Math.tan(p) * (d / 2 + .7), -d / 2 - .7);
  b.box(tim, 1.8, .05, .8, 0, .75, 0, { uv: [1.5, .7] }); for (const sx of [-1, 1]) b.box(conc, .12, .68, .6, sx * .7, .38, 0);
  for (const sz of [-1, 1]) { b.box(tim, 1.8, .05, .36, 0, .45, sz * .78, { uv: [1.5, .3] }); for (const sx of [-1, 1]) b.box(conc, .1, .4, .3, sx * .7, .24, sz * .78); }
  b.build(g); g.userData.size = { w: w + 1.2, h: 3.4, d: d + 1.4 }; g.userData.anchors = { seats: [[-.4, .47, .78], [.4, .47, .78], [-.4, .47, -.78], [.4, .47, -.78]], top: .78, seat: [0, .47, .78] };
  return g;
}
/** Security guard house, optional boom gate (arm extends toward +x from the right-hand side). */
export function guardHouse(o = {}) {
  const { w = 2.6, d = 2.6, color = '#e9e3d6', trim = '#33414a', lit = false, boom = true, boomLen = 4.5 } = o, g = root(o), b = new Batch(), wall = plaster(color), tr = flat(trim, .6), frame = flat('#2c2f33', .5, .3), h = 2.7;
  b.box(wall, w, h, d, 0, h / 2, 0); b.box(tr, w + .04, .3, d + .04, 0, .15, 0); b.box(tr, w + 1.1, .2, d + 1.1, 0, h + .1, 0); b.box(flat('#f1efe9', .8), w + .9, .02, d + .9, 0, h - .005, 0);
  const gm = () => winMat(lit, 1);
  win(b, -.45, 1.6, d / 2, 1.3, 1.1, { frame, glass: gm(), sill: tr }); b.box(flat('#5d6a72', .5, .3), .8, 2.05, .05, .78, 1.03, d / 2 + .02); b.box(gm(), .5, .6, .02, .78, 1.6, d / 2 + .05); b.cyl(flat('#c9ccce', .3, .8), .02, .02, .14, 1.08, 1.05, d / 2 + .07, { rx: Math.PI / 2, seg: 6 });
  for (const sx of [-1, 1]) b.at(sx * w / 2, 0, 0, sx * Math.PI / 2, () => win(b, 0, 1.6, 0, 1.5, 1.1, { frame, glass: gm(), sill: tr }));
  b.at(0, 0, -d / 2, Math.PI, () => aircon(b, .4, 1.9, 0));
  b.box(lit ? emis('#f4f8ff', 2.5) : flat('#f1f1ee', .4), 1.0, .04, .08, 0, h - .03, d / 2 + .3);
  if (boom) { const bx = w / 2 + .75, bz = d / 2 - .3; b.box(flat('#e0a526', .5, .2), .36, 1.05, .36, bx, .525, bz); b.box(frame, .4, .06, .4, bx, 1.08, bz); b.box(flat('#8d9399', .9), .6, .06, .6, bx, .03, bz);
    b.box(flat('#6f7377', .5, .5), .05, .9, .05, bx + boomLen, .45, bz + .2); b.box(flat('#6f7377', .5, .5), .14, .05, .1, bx + boomLen, .9, bz + .2); }
  b.build(g);
  if (boom) { const t = wrap(canvasTex(512, 32, (c, cw, ch) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f5f5f2' : '#c8281f'; c.fillRect(i * 64, 0, 64, ch); } })); const arm = box(boomLen, .09, .05, new THREE.MeshStandardMaterial({ map: t, roughness: .5 }), w / 2 + .75 + boomLen / 2 + .1, .98, d / 2 - .1, g, .015); arm.castShadow = true; }
  litPanel(textTex(['PONDOK PENGAWAL', { t: 'SECURITY', size: .55, weight: 500 }], { w: 1024, h: 160, bg: trim, color: '#ffffff', pad: .12 }), 1.9, .3, { parent: g, x: 0, y: h + .1, z: d / 2 + .56, depth: .02, edge: trim, glow: lit ? .7 : 0 });
  g.userData.size = { w: w + 1.1, h: h + .2, d: d + 1.1 }; g.userData.anchors = { guard: { x: -.45, z: d / 2 - .8, ry: 0 }, door: [.78, 0, d / 2], boomEnd: [w / 2 + .75 + boomLen, 0, d / 2 - .1] };
  return g;
}
export function setTownNight(isNight) {
  _townNight = Boolean(isNight);
  for (const entry of _nightMats) {
    entry.mat.emissiveIntensity = _townNight ? entry.nightVal : entry.dayVal;
    entry.onToggle?.(_townNight);
  }
}
export function resetCaches() {
  _mc.clear();
  _nightMats.length = 0;
  _townNight = false;
  for (const reset of _lazies) reset();
}
