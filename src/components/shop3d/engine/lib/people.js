// lib/people.js — characters: realistic scale figures (joint hierarchy + IK poses), Malaysian outfits, head wear, accessories,
// cast presets (Shah, Aisyah, customers, riders) and constant-pixel-size floating name tags.
// Imports ONLY from ./core.js. Conventions: lib/API-core.md · reference: lib/API-people.md
import * as RH from './realhead.js';
import { THREE, RoundedBoxGeometry, camera, W, H as FRAME_H, PLUM, PLUM_DARK, BLUSH, GOLD, CREAM, INK, FONT_SANS, ASSETS, mat, mesh, root, canvasTex, imgTex, shade, toOverlay, onBeforeShot } from './core.js';

// ------------------------------------------------------------------ small helpers + caches
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const _m = new Map(), _g = new Map(), _t = new Map();
const cached = (map, key, make) => { let v = map.get(key); if (!v) { v = make(); map.set(key, v); } return v; };
const M = (color, rough = .8, extra) => cached(_m, `${color}|${rough}|${extra ? JSON.stringify(extra) : ''}`, () => mat(color, { roughness: rough, ...(extra || {}) }));
const lcg = (seed) => { let s = seed % 2147483647 || 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const hash = (str) => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 2147483647; return h; };
const noShadow = (m) => { m.castShadow = false; return m; };

let _realCloth = false;
/** Fabric material: plain colour or a small repeating pattern ('floral' | 'batik' | 'stripes' | 'checks' | 'songket'). */
function fabric(color, pattern, color2, rep = [6, 5], o = {}) {
  const side = o.double ? THREE.DoubleSide : THREE.FrontSide, rough = o.rough ?? .86;
  if ((!pattern || pattern === 'plain') && _realCloth) return RH.clothMaterial(color, { rough });
  if (!pattern || pattern === 'plain') return cached(_m, `fab|${color}|${rough}|${side}`, () => mat(color, { roughness: rough, side }));
  const c2 = color2 || shade(color, color > '#888888' ? -.22 : .25);
  return cached(_m, `fab|${color}|${pattern}|${c2}|${rep}|${rough}|${side}`, () => {
    const r = lcg(hash(color + pattern + c2));
    const tex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      const wrap = (fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
      if (pattern === 'floral' || pattern === 'batik') {
        const n = pattern === 'batik' ? 9 : 16, R = pattern === 'batik' ? 15 : 8;
        if (pattern === 'batik') { g.strokeStyle = shade(color, -.1); g.lineWidth = 3; for (let i = -256; i < 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.moveTo(i + 256, 0); g.lineTo(i, 256); g.stroke(); } }
        for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a0 = r() * 6, rr = R * (.8 + r() * .5);
          wrap(() => { g.fillStyle = shade(color, -.13); g.beginPath(); g.ellipse(x + rr * 1.5, y + rr * .9, rr * .8, rr * .35, .6, 0, 7); g.fill();
            g.fillStyle = c2; for (let p = 0; p < 5; p++) { const a = a0 + p * TAU / 5; g.beginPath(); g.arc(x + Math.cos(a) * rr * .62, y + Math.sin(a) * rr * .62, rr * .46, 0, 7); g.fill(); }
            g.fillStyle = shade(c2, .28); g.beginPath(); g.arc(x, y, rr * .3, 0, 7); g.fill(); }); }
      } else if (pattern === 'stripes') { g.fillStyle = c2; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 11, h);
      } else if (pattern === 'checks') {
        g.globalAlpha = .42; g.fillStyle = c2; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 8, 0, 26, h); g.fillRect(0, i * 64 + 8, w, 26); }
        g.globalAlpha = .8; g.fillStyle = shade(color, .3); for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 46, 0, 3, h); g.fillRect(0, i * 64 + 46, w, 3); } g.globalAlpha = 1;
      } else if (pattern === 'songket') {
        const dia = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); };
        g.fillStyle = c2; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) dia(i * 32 + (j % 2) * 16 + 8, j * 30 + 14, 5);
        g.fillRect(0, 158, w, 5); g.fillRect(0, 244, w, 5);
        for (let i = 0; i < 8; i++) { dia(i * 32 + 16, 204, 15); g.fillStyle = color; dia(i * 32 + 16, 204, 7); g.fillStyle = c2; dia(i * 32, 178, 5); dia(i * 32, 230, 5); }
      }
    }, rep);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: rough, side });
  });
}

/** Tapered capsule hanging from the origin along −y: radius r1 at y = 0, r2 at y = −L, rounded caps (flat = closed flat lower end). */
function limbGeo(r1, r2, L, flat = false) {
  const key = `limb|${r1.toFixed(4)}|${r2.toFixed(4)}|${L.toFixed(4)}|${flat}`;
  return cached(_g, key, () => { const p = [], n = 5;
    if (flat) p.push(new THREE.Vector2(1e-4, -L)); else for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(1e-4, r2 * Math.sin(a)), -L - r2 * Math.cos(a))); }
    if (flat) p.push(new THREE.Vector2(r2, -L));
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(a)), r1 * Math.sin(a))); }
    return new THREE.LatheGeometry(p, 14); });
}
/** Lathe with an oval cross-section. rings = [[radius, y, zScale]] from BOTTOM to TOP. Seam at the back. fn(v, j, phi) may move vertices (phi: 0 = front). */
function ovalLathe(rings, { seg = 30, phiStart = Math.PI, phiLen = TAU, fn } = {}) {
  const pts = rings.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1]));
  const geo = new THREE.LatheGeometry(pts, seg, phiStart, phiLen), pos = geo.attributes.position, n = pts.length, v = V();
  for (let i = 0; i <= seg; i++) for (let j = 0; j < n; j++) { const k = i * n + j; v.fromBufferAttribute(pos, k); v.z *= rings[j][2] ?? 1; if (fn) fn(v, j, phiStart + (i / seg) * phiLen); pos.setXYZ(k, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  if (Math.abs(phiLen - TAU) < 1e-3) { const nor = geo.attributes.normal, a = V(), b = V(); for (let j = 0; j < n; j++) { a.fromBufferAttribute(nor, j); b.fromBufferAttribute(nor, seg * n + j); a.add(b).normalize(); nor.setXYZ(j, a.x, a.y, a.z); nor.setXYZ(seg * n + j, a.x, a.y, a.z); } }
  return geo;
}
const ringR = (rings, y) => { if (y <= rings[0][1]) return rings[0][0]; for (let i = 1; i < rings.length; i++) if (y <= rings[i][1]) { const a = rings[i - 1], b = rings[i], t = (y - a[1]) / Math.max(1e-6, b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; } return rings[rings.length - 1][0]; };
const ringZv = (rings, y) => { if (y <= rings[0][1]) return rings[0][2]; for (let i = 1; i < rings.length; i++) if (y <= rings[i][1]) { const a = rings[i - 1], b = rings[i], t = (y - a[1]) / Math.max(1e-6, b[1] - a[1]); return a[2] + (b[2] - a[2]) * t; } return rings[rings.length - 1][2]; };
/** Head-shaped ellipsoid (narrower jaw), full or partial; analytic normals so that a patch laid over the head shades identically. */
function headGeo(sx, sy, sz, phiS = 0, phiL = TAU, thS = 0, thL = Math.PI, tilt = 0) {
  const geo = new THREE.SphereGeometry(1, phiL > 6 ? 32 : 22, Math.max(8, Math.round(22 * thL / Math.PI)), phiS, phiL, thS, thL); if (tilt) geo.rotateX(-tilt);
  const pos = geo.attributes.position, nor = geo.attributes.normal, v = V(), n = V();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const t = Math.max(0, -v.y), fx = 1 - .25 * Math.pow(t, 1.7), fz = 1 - .1 * t * t;
    n.set(v.x / (fx * sx), v.y / sy, v.z / (fz * sz)).normalize(); nor.setXYZ(i, n.x, n.y, n.z); pos.setXYZ(i, v.x * fx * sx, v.y * sy, v.z * fz * sz); }
  return geo;
}
function strut(a, b, w, t, m, parent) { const d = b.clone().sub(a), L = d.length(), me = mesh(new THREE.BoxGeometry(w, L, t), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, parent); me.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return me; }
const rbox = (w, h, d, r, m, x, y, z, parent) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, parent);

// ------------------------------------------------------------------ face texture (patch over the front of the head)
const PW = 640, PH = 512, PHI_HALF = 1.22, TH0 = .70, THL = 2.0;
function faceTex(c) {
  return cached(_t, 'face' + JSON.stringify(c), () => canvasTex(PW, PH, (g) => {
    g.fillStyle = c.skin; g.fillRect(0, 0, PW, PH);
    const cx = PW / 2, ey = 221, ex = 119; g.lineCap = 'round'; g.lineJoin = 'round';
    // Subtle forehead warmth & cheek blush
    const fh = g.createRadialGradient(cx, 130, 12, cx, 130, 155);
    fh.addColorStop(0, 'rgba(255,244,230,.12)'); fh.addColorStop(1, 'rgba(255,244,230,0)');
    g.fillStyle = fh; g.fillRect(cx - 170, 0, 340, 260);
    for (const s of [-1, 1]) { const x = cx + s * 156, gr = g.createRadialGradient(x, 318, 6, x, 318, 84); gr.addColorStop(0, `rgba(226,104,104,${c.f ? .24 : .11})`); gr.addColorStop(1, 'rgba(226,104,104,0)'); g.fillStyle = gr; g.fillRect(x - 95, 226, 190, 190); }
    if (c.beard) { const full = c.beard === 'full', a = full ? .8 : .34; g.save(); g.filter = 'blur(9px)'; g.fillStyle = c.hair; g.strokeStyle = c.hair; g.globalAlpha = a;
      if (c.beard !== 'moustache') { g.beginPath(); g.moveTo(-20, 250); g.quadraticCurveTo(80, 345, cx - 120, 428); g.quadraticCurveTo(cx, 452, cx + 120, 428); g.quadraticCurveTo(PW - 80, 345, PW + 20, 250); g.lineTo(PW + 20, PH + 20); g.lineTo(-20, PH + 20); g.closePath(); g.fill();
        g.lineWidth = 12; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * 100, 380); g.lineTo(cx + s * 112, 432); g.stroke(); } }
      g.globalAlpha = c.beard === 'moustache' ? .8 : a * 1.25; g.lineWidth = c.beard === 'moustache' ? 15 : 13; g.beginPath(); g.moveTo(cx - 98, 381); g.quadraticCurveTo(cx, 340, cx + 98, 381); g.stroke(); g.restore();
      if (!full && c.beard !== 'moustache') { const r = lcg(41); g.fillStyle = c.hair; g.globalAlpha = .22; for (let i = 0; i < 1500; i++) { const x = r() * PW, y = 300 + r() * 212, lim = 428 + 24 * Math.cos((x - cx) / 120) - Math.pow(Math.abs(x - cx) / 300, 2) * 190; if (y > lim || (Math.abs(x - cx) < 105 && y > 352 && y < 376)) g.fillRect(x, y, 2.2, 3.2); } g.globalAlpha = 1; } }
    for (const s of [-1, 1]) { const x = cx + s * ex;
      const so = g.createRadialGradient(x, ey - 6, 10, x, ey - 6, 68); so.addColorStop(0, 'rgba(90,50,35,.15)'); so.addColorStop(1, 'rgba(90,50,35,0)'); g.fillStyle = so; g.fillRect(x - 72, ey - 76, 144, 144);
      g.save(); g.beginPath(); g.ellipse(x, ey, 50, 21, 0, 0, 7); g.fillStyle = '#faf5ef'; g.fill(); g.clip();
      const ig = g.createRadialGradient(x, ey, 4, x, ey, 21);
      ig.addColorStop(0, shade(c.eye, .12)); ig.addColorStop(.7, c.eye); ig.addColorStop(1, '#1c100a');
      g.fillStyle = ig; g.beginPath(); g.arc(x, ey - 1, 20.5, 0, 7); g.fill();
      g.fillStyle = '#120a07'; g.beginPath(); g.arc(x, ey - 1, 9.5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x - 7, ey - 8, 5.2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(x + 7, ey + 5, 2.4, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,20,10,.18)'; g.fillRect(x - 56, ey - 24, 112, 9); g.restore();
      g.strokeStyle = '#2a1812'; g.lineWidth = c.f ? 7.5 : 5.2; g.beginPath(); g.ellipse(x, ey, 50, 21, 0, Math.PI, TAU); g.stroke();
      if (c.f) { g.beginPath(); g.moveTo(x + s * 49, ey - 1); g.lineTo(x + s * 61, ey - 10); g.stroke(); }
      g.strokeStyle = 'rgba(90,50,35,.28)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, ey, 50, 21, 0, .2, Math.PI - .2); g.stroke();
      g.strokeStyle = 'rgba(90,50,35,.22)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, ey - 8, 53, 25, 0, Math.PI + .3, TAU - .3); g.stroke();
      g.strokeStyle = c.brow; g.lineWidth = c.f ? 7.5 : 11; g.beginPath(); g.moveTo(x - s * 54, ey - 46); g.quadraticCurveTo(x + s * 6, ey - 61, x + s * 60, ey - 42); g.stroke();
      if (c.older) { g.strokeStyle = 'rgba(90,50,35,.25)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 40, ey + 30); g.quadraticCurveTo(x, ey + 40, x + 40, ey + 30); g.stroke();
        g.beginPath(); g.moveTo(cx + s * 52, 322); g.quadraticCurveTo(cx + s * 92, 350, cx + s * 100, 402); g.stroke(); } }
    if (c.older) { g.strokeStyle = 'rgba(90,50,35,.16)'; g.lineWidth = 3; for (const y of [112, 136]) { g.beginPath(); g.moveTo(cx - 120, y); g.quadraticCurveTo(cx, y - 8, cx + 120, y); g.stroke(); } }
    // Subtle nose bridge highlight & soft nostrils
    const nb = g.createLinearGradient(cx, 224, cx, 324);
    nb.addColorStop(0, 'rgba(255,248,238,0)'); nb.addColorStop(.55, 'rgba(255,248,238,.16)'); nb.addColorStop(1, 'rgba(255,248,238,0)');
    g.fillStyle = nb; g.beginPath(); g.ellipse(cx, 276, 13, 46, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(80,40,25,.28)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 23, 336, 8, 4.5, s * .25, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(80,40,25,.10)'; g.beginPath(); g.ellipse(cx, 345, 42, 9, 0, 0, 7); g.fill();
    const my = 386, mw = 74; g.fillStyle = c.lip;
    g.beginPath(); g.moveTo(cx - mw, my); g.quadraticCurveTo(cx - mw * .4, my - 13, cx, my - 6); g.quadraticCurveTo(cx + mw * .4, my - 13, cx + mw, my); g.quadraticCurveTo(cx, my + 34, cx - mw, my); g.fill();
    g.strokeStyle = 'rgba(96,38,42,.72)'; g.lineWidth = 3.8; g.beginPath(); g.moveTo(cx - mw - 4, my - 4); g.quadraticCurveTo(cx, my + 16, cx + mw + 4, my - 4); g.stroke();
  }));
}

// ------------------------------------------------------------------ name tags
const _tags = []; let _tagHook = false; let _showInteriorTags = true;
const _tagProj = V();
function fitTags(cam) {
  if (!cam) return;
  const k = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / Math.max(400, FRAME_H), ws = V();
  const scaleFactor = Math.min(1.08, Math.max(0.74, W / 1550));
  const projected = [];
  for (const sp of _tags) {
    const t = sp.userData.tag;
    if (!t) continue;
    sp.visible = !t.interior || _showInteriorTags;
    if (!sp.visible) continue;
    // Restore base Y before calculating screen-space de-overlap
    if (t.baseY != null) sp.position.y = t.baseY;
    let ps = 1;
    if (sp.parent) { sp.parent.updateWorldMatrix(true, false); sp.parent.getWorldScale(ws); ps = ws.y || 1; }
    const hpx = t.h * t.px * t.scale * scaleFactor;
    sp.scale.set((hpx * k * t.w) / t.h / ps, (hpx * k) / ps, 1);
    sp.getWorldPosition(_tagProj).project(cam);
    if (_tagProj.z < 1) {
      projected.push({ sp, t, x: _tagProj.x, y: _tagProj.y, z: _tagProj.z });
    }
  }
  // Gently lift overlapping tags so Shah & Aisyah labels never collide
  for (let i = 0; i < projected.length; i++) {
    for (let j = i + 1; j < projected.length; j++) {
      const a = projected[i], b = projected[j];
      if (Math.abs(a.x - b.x) < 0.14 && Math.abs(a.y - b.y) < 0.11) {
        const liftTarget = a.z > b.z ? a : b;
        liftTarget.sp.position.y = (liftTarget.t.baseY ?? liftTarget.sp.position.y) + 0.32;
      }
    }
  }
}
export function fitTagsNow(cam = camera) { fitTags(cam); }
export function updateTagVisibility(cam = camera, showInterior = true) {
  _showInteriorTags = showInterior;
  fitTags(cam);
}
function drawTagCanvas(text, subText, color) {
  const fs = 64, subFs = 38, padX = 34, dotR = 13, gap = 18, pillH = subText ? 136 : 108, ptr = 22, mg = 8;
  const font = `600 ${fs}px ${FONT_SANS}`, subFont = `500 ${subFs}px ${FONT_SANS}`;
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font; const tw = probe.measureText(text).width;
  let sw = 0; if (subText) { probe.font = subFont; sw = probe.measureText(subText).width; }
  const contentW = Math.max(dotR * 2 + gap + tw, sw);
  const cw = Math.ceil(mg * 2 + padX * 2 + contentW), ch = pillH + ptr + mg * 2;
  const tex = canvasTex(cw, ch, (g) => {
    g.clearRect(0, 0, cw, ch);
    const x0 = mg, y0 = mg, w = cw - 2 * mg, r = Math.min(pillH / 2, 48), px = cw / 2;
    const shape = () => { g.beginPath(); g.roundRect(x0, y0, w, pillH, r); g.moveTo(px - 18, y0 + pillH - 3); g.lineTo(px, y0 + pillH + ptr); g.lineTo(px + 18, y0 + pillH - 3); g.closePath(); };
    g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = 8; shape(); g.stroke(); g.fillStyle = '#fffdfb'; shape(); g.fill();
    const topY = subText ? y0 + 44 : y0 + pillH / 2;
    g.fillStyle = color; g.beginPath(); g.arc(x0 + padX + dotR, topY, dotR, 0, 7); g.fill();
    g.font = font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = INK;
    g.fillText(text, x0 + padX + dotR * 2 + gap, topY + fs * .04);
    if (subText) {
      g.font = subFont; g.fillStyle = color; g.textAlign = 'center';
      g.fillText(subText, cw / 2, y0 + 98);
    }
  });
  return { tex, cw, ch };
}
/** Floating name tag (Sprite on the overlay layer, constant size on screen). nameTag('Aisyah', { color, scale, parent, x, y, z }) */
export function nameTag(text = 'Nama', o = {}) {
  const color = o.color || PLUM;
  const { tex, cw, ch } = drawTagCanvas(text, o.sub || null, color);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, depthWrite: false, toneMapped: false, transparent: true }));
  sp.center.set(.5, 0); sp.renderOrder = 999; sp.frustumCulled = false;
  sp.userData.tag = { w: cw, h: ch, px: 120 / 338, scale: o.scale ?? 1, text, color, sub: o.sub || null, baseY: o.y || 0, interior: o.interior ?? true };
  if (o.parent) o.parent.add(sp); sp.position.set(o.x || 0, o.y || 0, o.z || 0);
  toOverlay(sp); _tags.push(sp); if (!_tagHook) { _tagHook = true; onBeforeShot((cam) => fitTags(cam)); } fitTags(camera); return sp;
}
export function setTagSub(sp, subText) {
  if (!sp?.userData?.tag) return;
  const t = sp.userData.tag;
  const clean = subText || null;
  if (t.sub === clean) return;
  t.sub = clean;
  const { tex, cw, ch } = drawTagCanvas(t.text, clean, t.color);
  if (sp.material.map) sp.material.map.dispose();
  sp.material.map = tex;
  sp.material.needsUpdate = true;
  t.w = cw; t.h = ch;
  fitTags(camera);
}

// ------------------------------------------------------------------ the person
const TOPS = {
  tshirt: { hem: -.045, loose: .010, sleeves: 'short', sl: 1.2, neckband: 1 },
  polo: { hem: -.045, loose: .011, sleeves: 'short', sl: 1.2, collar: 1, placket: .12, buttons: 2 },
  shirt: { hem: -.05, loose: .013, sleeves: 'long', sl: 1.17, collar: 1, placket: .3, buttons: 5 },
  blouse: { hem: -.13, loose: .022, sleeves: 'long', sl: 1.28, flare: .012, cuff: 1.2 },
  kurung: { hem: -.232, loose: .024, sleeves: 'long', sl: 1.34, flare: .03, cuff: 1.3, neckslit: 1 },
  bajuMelayu: { hem: -.125, loose: .022, sleeves: 'long', sl: 1.32, flare: .012, cuff: 1.2, placket: .13, buttons: 3, gold: 1, pocket: 1 },
  jacket: { hem: -.045, loose: .028, sleeves: 'long', sl: 1.38, collar: 1, zip: 1, band: 1 },
  hoodie: { hem: -.05, loose: .027, sleeves: 'long', sl: 1.34, hood: 1, pouch: 1 },
  cardigan: { hem: -.17, loose: .012, sleeves: 'long', sl: 1.26, open: 1 },
};
const SKIN = { light: '#ecc6a4', lightTan: '#e2b38d', tan: '#cf9a70', mediumTan: '#c38a61', brown: '#9d6a45', deep: '#7c5335' };

/** A posed person. See lib/API-people.md for every option. Returns a Group (origin on the floor between the feet, facing +z). */
export function person(opts = {}) {
  const o = { ...opts }, g = root(o);
  const f = (o.sex || 'm') === 'f', child = o.age === 'child', older = o.age === 'older';
  const Ht = o.height ?? 1.65, k = Ht / 1.7, bw = (({ slim: .93, average: 1, broad: 1.09 })[o.build || 'average'] ?? 1) * (child ? .9 : 1);
  const headH = (.105 + .07 * Ht) * (o.real && RH.hasReal(o.real) ? RH.headScale(o.real) : 1), ry = headH / 2, rx = headH * .345, rz = headH * .415, hk = headH / .224;
  const chinY = Ht - headH, shY = chinY - .052 * Ht, hipY = (child ? .5 : .53) * Ht, thigh = hipY * .462, shin = hipY * .453, ankleY = hipY * .085, Tl = shY - hipY;
  const upper = .172 * Ht, fore = .148 * Ht, sxw = (f ? .097 : .105) * Ht * bw;
  const rA1 = (f ? .040 : .047) * k * bw, rA2 = (f ? .033 : .038) * k * bw, rA3 = (f ? .026 : .030) * k;
  const rL1 = (f ? .074 : .078) * k * bw, rL2 = (f ? .05 : .054) * k, rL3 = (f ? .037 : .041) * k, hipHalf = (f ? .085 : .088) * k;
  const chestR = sxw - .008, waistR = (f ? .079 : .09) * Ht * bw, hipR = (f ? .103 : .097) * Ht * bw, zs = f ? .66 : .68, neckR = (f ? .041 : .049) * k;
  const real = o.real && RH.hasReal(o.real) ? o.real : null; _realCloth = !!real;
  const skinC = (real && RH.realSkin(real)) || SKIN[o.skin] || o.skin || SKIN.tan, skin = M(skinC, .62), hairC = o.hairColor || '#17120f';

  // ---------- options → garments
  const pose = o.pose || 'stand', seated = pose === 'sit' || pose === 'ride';
  const topKind = TOPS[o.top] ? o.top : 'tshirt', T = { ...TOPS[topKind] };
  if (o.sleeves) T.sleeves = o.sleeves; if (o.long != null && topKind === 'cardigan') T.hem = o.long ? -.235 : -.12;
  const tudung = ['bawal', 'shawl', 'instant'].includes(o.head) ? o.head : null;
  const bottom = o.bottom || (f && ['kurung', 'blouse', 'cardigan'].includes(topKind) ? 'skirt' : 'trousers'), skirtLike = bottom === 'skirt' || bottom === 'sarung';
  const topC = o.topColor || '#d8d2c8', botC = o.bottomColor || (bottom === 'jeans' ? '#40577a' : '#343842');
  const topMat = fabric(topC, o.topPattern, o.topColor2, [7, 6]), topDark = M(shade(topC, -.07), .85);
  const botMat = fabric(botC, o.bottomPattern || (bottom === 'sarung' ? 'checks' : null), o.bottomColor2, bottom === 'sarung' ? [5, 5] : [7, 7]);
  const legMat = bottom === 'sarung' ? skin : skirtLike ? M(shade(botC, -.06), .86) : botMat;

  // ---------- skeleton
  const G = (parent, x = 0, y = 0, z = 0) => { const n = new THREE.Group(); n.position.set(x, y, z); parent.add(n); return n; };
  const body = G(g), pelvis = G(body, 0, hipY, 0), spine = G(pelvis), neck = G(spine, 0, chinY - hipY + .008, .004 * k), head = G(neck, 0, ry - .012, .012 * hk);
  const J = { body, pelvis, spine, neck, head };
  for (const [n, s] of [['R', -1], ['L', 1]]) {
    J['shoulder' + n] = G(spine, s * sxw, Tl - .02 * Ht, 0); J['elbow' + n] = G(J['shoulder' + n], 0, -upper, 0); J['wrist' + n] = G(J['elbow' + n], 0, -fore, 0);
    J['grip' + n] = G(J['wrist' + n], -s * .017 * k, -.075 * k, .004);
    J['hip' + n] = G(pelvis, s * hipHalf, 0, 0); J['knee' + n] = G(J['hip' + n], 0, -thigh, 0); J['ankle' + n] = G(J['knee' + n], 0, -shin, 0);
  }
  const relMat = (node) => { const m = new THREE.Matrix4(), chain = []; for (let n = node; n && n !== g; n = n.parent) chain.push(n); for (let i = chain.length - 1; i >= 0; i--) { chain[i].updateMatrix(); m.multiply(chain[i].matrix); } return m; };
  const toFrame = (node, p) => p.clone().applyMatrix4(relMat(node).invert()), fromFrame = (node, p = V()) => p.clone().applyMatrix4(relMat(node));
  const relQuat = (node) => new THREE.Quaternion().setFromRotationMatrix(relMat(node));
  function solve2(j1, j2, L1, L2, target, pole, bend) {
    const im = relMat(j1.parent).invert(), t = target.clone().applyMatrix4(im).sub(j1.position), pl = pole.clone().transformDirection(im);
    const dist = clamp(t.length(), Math.abs(L1 - L2) + .01, (L1 + L2) * .999), dn = t.clone().normalize();
    const a = Math.acos(clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1));
    const pp = pl.clone().addScaledVector(dn, -pl.dot(dn)); if (pp.lengthSq() < 1e-6) pp.set(0, 0, -bend); pp.normalize();
    const u = dn.clone().multiplyScalar(Math.cos(a)).addScaledVector(pp, Math.sin(a)), fv = dn.clone().multiplyScalar(dist).addScaledVector(u, -L1).normalize();
    const Y = u.clone().negate(), Z = fv.clone().addScaledVector(u, -fv.dot(u)); if (Z.lengthSq() < 1e-8) Z.copy(pp).negate(); Z.normalize().multiplyScalar(bend);
    j1.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(Y, Z), Y, Z));
    j2.rotation.set(-bend * Math.acos(clamp(u.dot(fv), -1, 1)), 0, 0);
  }
  const SG = { R: -1, L: 1 };
  /** Arm IK. `grip` = where the palm centre goes (person-local). With `fingers` + `palm` directions the hand is oriented too. */
  function armTo(n, grip, { pole, fingers, palm } = {}) {
    const s = SG[n], sh = fromFrame(J['shoulder' + n]); let wt;
    if (fingers) { fingers = fingers.clone().normalize(); palm = palm.clone().addScaledVector(fingers, -palm.dot(fingers)).normalize(); wt = grip.clone().addScaledVector(fingers, -.075 * k).addScaledVector(palm, -.017 * k); }
    else wt = grip.clone().addScaledVector(grip.clone().sub(sh).normalize(), -.075 * k);
    solve2(J['shoulder' + n], J['elbow' + n], upper, fore, wt, pole || V(s * .3, -.2, -1), 1);
    const wr = J['wrist' + n]; wr.quaternion.identity();
    if (fingers) { const Y = fingers.clone().negate(), X = palm.clone().multiplyScalar(-s), Z = new THREE.Vector3().crossVectors(X, Y);
      wr.quaternion.copy(relQuat(wr.parent).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)))); }
  }
  let sideClear = Math.max(sxw + .045 * k, hipR + .05);
  function armRest(n, fwd = .02, out = 0, bendK = .985) { const s = SG[n], sh = fromFrame(J['shoulder' + n]), L = (upper + fore) * bendK, dx = sideClear + out - sxw, dz = fwd;
    const wt = V(sh.x + s * dx, sh.y - Math.sqrt(Math.max(.01, L * L - dx * dx - dz * dz)), sh.z + dz);
    solve2(J['shoulder' + n], J['elbow' + n], upper, fore, wt, V(s * .25, 0, -1), 1); J['wrist' + n].quaternion.identity(); }
  function legTo(n, ankle, { yaw = 0, pitch = 0, pole } = {}) { const s = SG[n];
    solve2(J['hip' + n], J['knee' + n], thigh, shin, ankle, pole || V(s * .06, 0, 1), -1);
    const an = J['ankle' + n]; an.quaternion.copy(relQuat(an.parent).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, s * yaw, 0, 'YXZ')))); }

  // ---------- pose
  let lean = 0, headPitch = 0, headYaw = 0, heldTilt = null, phoneInHand = false;
  const stride = skirtLike ? .62 : 1, held = o.held || null, hold = o.hold || held?.userData?.hold || 'handle';
  const tableH = o.tableH ?? .92, hw = k * .09;
  const stand = (toe = .12) => { legTo('R', V(-hw, ankleY, 0), { yaw: toe }); legTo('L', V(hw, ankleY, 0), { yaw: toe }); };
  const setLean = (a) => { lean = a; spine.rotation.x = a; };
  body.position.y = -.004 * k;
  if (pose === 'sit' || pose === 'ride') {
    const ride = pose === 'ride', seatH = o.seatH ?? (ride ? .78 : .45), hipT = seatH + .088 * k; body.position.y = hipT - hipY;
    if (ride) { const gripH = o.gripH ?? 1.02, gripF = o.gripF ?? .67, gh = o.gripHalf ?? .28, footH = o.footH ?? .30, footF = o.footF ?? .35;
      legTo('R', V(-.17 * k, footH + ankleY, footF), { pole: V(-.3, 1, .6), yaw: .1 }); legTo('L', V(.17 * k, footH + ankleY, footF), { pole: V(.3, 1, .6), yaw: .1 });
      for (let a = .06; a <= .62; a += .03) { setLean(a); const sh = fromFrame(J.shoulderR); if (sh.distanceTo(V(-gh, gripH + .03, gripF - .06)) < (upper + fore) * .95) break; }
      for (const n of ['R', 'L']) armTo(n, V(SG[n] * gh, gripH + .022 * k, gripF), { pole: V(SG[n] * .7, -1, -.3), fingers: V(-SG[n] * .25, -.3, 1), palm: V(0, -1, -.25) });
      headPitch = -lean * .75;
    } else { const footY = o.footH ?? Math.max(0, hipT - (shin + ankleY) - .05), dyv = hipT - footY - ankleY, fz = Math.min(thigh * 1.0, Math.sqrt(Math.max(.0004, Math.pow((thigh + shin) * .985, 2) - dyv * dyv)));
      legTo('R', V(-.1 * k, footY + ankleY, fz), { pole: V(-.05, 1, .4), yaw: .08 }); legTo('L', V(.1 * k, footY + ankleY, fz), { pole: V(.05, 1, .4), yaw: .08 }); setLean(.03);
      const kn = fromFrame(J.kneeR), hp = fromFrame(J.hipR), ty = hp.y + (kn.y - hp.y) * .6 + (rL1 + rL2) / 2 + .03, tz = hp.z + (kn.z - hp.z) * .6;
      if (!held || hold === 'bag') for (const n of ['R', 'L']) armTo(n, V(SG[n] * .105 * k, ty, tz), { pole: V(SG[n] * .6, -.4, -1), fingers: V(-SG[n] * .12, -.12, 1), palm: V(0, -1, 0) }); }
  } else if (pose === 'walk') { body.position.y = -.028 * k * stride; setLean(.04);
    legTo('R', V(-.075 * k, ankleY + .02, .27 * k * stride), { pitch: -.28, yaw: .05 }); legTo('L', V(.075 * k, ankleY + .075 * k * stride, -.31 * k * stride), { pitch: .55 * stride, yaw: .05 });
    armRest('L', .2 * k, 0, .95); armRest('R', -.17 * k, 0, .965);
  } else if (pose === 'idle') { body.position.x = -.018; legTo('R', V(-.065 * k - .018, ankleY, 0) .setX(-.065 * k), { yaw: .1 }); legTo('L', V(.15 * k, ankleY, .075 * k), { yaw: .38 }); spine.rotation.z = -.022; headYaw = .12; armRest('R', .015); armRest('L', .06, .005, .965);
  } else { stand(); armRest('R'); armRest('L', .03, 0, .975); }
  const SH = shY + body.position.y;        // shoulder height in this pose (before lean)
  const both = (fn) => { fn('R', -1); fn('L', 1); };
  if (pose === 'work') { setLean(.1); headPitch = .32; const hf = o.handF ?? .31 * k; both((n, s) => armTo(n, V(s * .15 * k, tableH + .014, hf), { pole: V(s * .8, -.6, -1), fingers: V(-s * .18, 0, 1), palm: V(0, -1, 0) }));
  } else if (pose === 'wrap') { setLean(.08); headPitch = .36; both((n, s) => armTo(n, V(s * .075 * k, tableH + (o.handUp ?? .2), .27 * k), { pole: V(s * .9, -.7, -.6), fingers: V(-s * .3, -.25, 1), palm: V(-s, 0, 0) }));
  } else if (pose === 'carry' && hold === 'box') { const hx = clamp((o.holdW ?? (held?.userData?.size?.w ?? .3) / 2) - .03, .06, .2), y = hipY + .15 * k, z = .30 * k; both((n, s) => armTo(n, V(s * hx, y - .017, z), { pole: V(s * .8, -1, -.5), fingers: V(-s * .1, .05, 1), palm: V(0, 1, 0) }));
  } else if (pose === 'carry') { const y = hipY + .03 * k, z = .235 * k; heldTilt = [.26, 0, .3];
    armTo('R', V(-.01, y, z), { pole: V(-.8, -1, -.5), fingers: V(.55, .3, .6), palm: V(.5, .1, -1) }); armTo('L', V(.012, y - .085 * k, z - .012), { pole: V(.8, -1, -.5), fingers: V(-.6, .3, .55), palm: V(-.5, .1, -1) });
  } else if (pose === 'handover') { setLean(.07); const gp = V(-.09 * k, SH - .38 * k, .5 * k); heldTilt = [.3, 0, 0];
    if (hold === 'box') armTo('R', gp, { pole: V(-.5, -1, -.3), fingers: V(.05, .05, 1), palm: V(0, 1, 0) }); else armTo('R', gp, { pole: V(-.5, -1, -.3) });
  } else if (pose === 'receive') { setLean(.05); headPitch = .12; both((n, s) => armTo(n, V(s * .11 * k, SH - .34 * k, .4 * k), { pole: V(s * .6, -1, -.4), fingers: V(-s * .18, 0, 1), palm: V(0, 1, 0) }));
  } else if (pose === 'wave') { armTo('R', V(-(sxw + .19 * k), Ht * 1.0, .1 * k), { pole: V(-.7, -1, -.15), fingers: V(-.18, 1, 0), palm: V(0, 0, 1) }); headYaw = -.06;
  } else if (pose === 'phone') { headPitch = .36; phoneInHand = true; armTo('R', V(-.07 * k, SH - .2 * k, .25 * k), { pole: V(-.6, -1, -.5), fingers: V(.2, .8, .45), palm: V(.25, .35, -1) });
  } else if (pose === 'point') { setLean(.03); armTo('R', V(-.2 * k, SH - .04 * k, (upper + fore) * .93 + .05), { pole: V(-.5, -1, 0) }); headYaw = -.1;
  } else if (pose === 'reach') { setLean(.03); headPitch = -.26; const ry2 = Math.min(o.reachH ?? 1.8, SH + (upper + fore) * .93); armTo('R', V(-.14 * k, ry2, .36 * k), { pole: V(-.7, -1, -.2) });
  } else if (pose === 'browse') { headPitch = -.13; headYaw = .08; armTo('R', V(-.012 * k, chinY - .012 * k, rz + .07 * hk), { pole: V(-.5, -1, .3), fingers: V(.3, 1, -.25), palm: V(.2, .1, -1) });
    armTo('L', V(-.1 * k, SH - .31 * k, chestR * zs + T.loose + .06), { pole: V(.6, -1, -.5), fingers: V(-1, .1, .1), palm: V(0, .2, -1) }); }
  if (o.stick && !seated) armTo('R', V(-(sideClear + .06), hipY - .03 * k, .14 * k), { pole: V(-.5, -.3, -1), fingers: V(0, -.2, 1), palm: V(0, -1, 0) });
  if (held && hold === 'bag' && ['stand', 'idle', 'walk', 'sit'].includes(pose)) armRest(o.heldHand === 'L' ? 'L' : 'R', .03, .05, .97);
  neck.rotation.set(headPitch * .35 + (o.headPitch || 0) * .35, 0, 0); head.rotation.set(headPitch * .65 + (o.headPitch || 0) * .65, headYaw + (o.headYaw || 0), 0, 'YXZ');

  // ---------- legs + feet
  const shoeKind = o.shoes || (f ? 'flats' : 'shoes'), shoeC = o.shoeColor || ({ sneakers: '#f1efe9', sandals: '#5a3d2b', slippers: '#b98aa0', flats: '#3a2a2e' })[shoeKind] || '#2b2422';
  const shoeM = M(shoeC, .55), soleM = M(shoeKind === 'sneakers' ? '#e9e6df' : '#221c1a', .8), fl = .255 * k * (f ? .94 : 1), fw = .096 * k * (f ? .93 : 1);
  both((n) => { mesh(limbGeo(rL1, rL2, thigh), legMat, 0, 0, 0, J['hip' + n]); mesh(limbGeo(rL2 * 1.02, bottom === 'trousers' ? rL3 * 1.22 : rL3 * 1.05, shin), legMat, 0, 0, 0, J['knee' + n]);
    const an = J['ankle' + n], open = shoeKind === 'sandals' || shoeKind === 'slippers', z0 = fl / 2 - .07 * k;
    rbox(fw * .95, .018, fl * .97, .008, soleM, 0, -ankleY + .009, z0, an);
    if (open) { rbox(fw * .88, .042 * k, fl * .92, .02, skin, 0, -ankleY + .016 + .021 * k, z0, an); noShadow(rbox(fw * 1.04, .03 * k, fl * (shoeKind === 'slippers' ? .4 : .16), .008, shoeM, 0, -ankleY + .045 * k, z0 + fl * (shoeKind === 'slippers' ? .2 : .14), an)); }
    else { rbox(fw, (shoeKind === 'flats' ? .05 : .068) * k, fl, .026 * k, shoeM, 0, -ankleY + .016 + (shoeKind === 'flats' ? .025 : .034) * k, z0, an); if (shoeKind === 'flats') mesh(limbGeo(rL3 * .92, rL3 * .92, .03), skin, 0, .01, 0, an); } });

  // ---------- lower garments (pelvis frame)
  const hemY = -(hipY - ankleY * 1.25), hemR = (f ? .142 : .128) * Ht;
  const skirtRings = bottom === 'sarung' ? [[hipR + .04, hemY + .05 * k, .86], [hipR + .034, -.2 * Ht, .82], [hipR + .022, -.02 * Ht, zs + .05], [hipR + .014, .03 * Ht, zs], [waistR + .014, .095 * Ht, zs]]
    : [[hemR, hemY, pose === 'walk' ? .95 : .8], [(hipR + hemR) * .5, -.2 * Ht, .76], [hipR + .026, -.07 * Ht, .7], [hipR + .012, .015 * Ht, zs], [waistR + .008, .095 * Ht, zs]];
  const ripple = (amp, n = 9, rows = 1) => (v, j, phi) => { if (j <= rows) { const s = 1 + amp * Math.sin(phi * n + 1) * (j === 0 ? 1 : .45); v.x *= s; v.z *= s; } };
  const baseR = (y) => skirtLike && !seated ? ringR(skirtRings, y) : hipR + .006;
  if (!skirtLike) mesh(ovalLathe([[.02, -.064 * Ht, 1], [hipR * .62, -.058 * Ht, zs], [hipR * .97, -.022 * Ht, zs], [hipR + .002, .02 * Ht, zs], [waistR + .004, .09 * Ht, zs]], { seg: 22 }), botMat, 0, 0, 0, pelvis);
  else if (!seated) { mesh(ovalLathe(skirtRings, { fn: ripple(bottom === 'sarung' ? .012 : .035) }), botMat, 0, 0, 0, pelvis);
    if (bottom === 'sarung') mesh(ovalLathe([[waistR + .014, .07 * Ht, zs], [waistR + .03, .086 * Ht, zs], [waistR + .012, .102 * Ht, zs]], { seg: 22 }), M(shade(botC, -.05), .9), 0, 0, 0, pelvis); }
  let lapTop = null;
  if (seated && (skirtLike || T.hem < -.1)) { const kn = toFrame(pelvis, fromFrame(J.kneeR)), an = toFrame(pelvis, fromFrame(J.ankleR)), wLap = 2 * (hipHalf + rL1) + .04, ang = Math.atan2(-kn.y, kn.z), len = Math.hypot(kn.y, kn.z);
    const lap = (m, grow, frac) => { const b = rbox(wLap + grow, 2 * rL1 + .02 + grow, len * frac + .1, .05, m, 0, kn.y * frac / 2 + grow * .3, kn.z * frac / 2 - .03, pelvis); b.rotation.x = ang; return b; };
    if (skirtLike) { lap(botMat, 0, 1); const dh = kn.y - an.y + .02; rbox(wLap + .05, dh, 2 * rL2 + .1, .045, botMat, 0, kn.y - dh / 2 + .02, kn.z + .005 + (an.z - kn.z) / 2, pelvis).rotation.x = Math.atan2(kn.z - an.z, kn.y - an.y) * -1; }
    if (T.hem < -.1) lapTop = lap(topMat, .022, clamp(-T.hem * Ht / thigh, .3, .92)); }
  if (o.sampin && !seated) { const sp = o.sampin === true ? {} : o.sampin, sm = fabric(sp.color || PLUM, 'songket', sp.color2 || GOLD, [5, 1], { rough: .7 });
    const top = T.hem < -.1 ? T.loose + (T.flare || 0) * Ht : .01, sr = [[hipR + top + .034, -.205 * Ht, zs + .1], [hipR + top + .026, -.1 * Ht, zs + .08], [hipR + top + .016, .0, zs + .06], [waistR + T.loose * 1.3 + .016, .1 * Ht, zs + .04]];
    mesh(ovalLathe(sr, { fn: ripple(.012, 7) }), sm, 0, 0, 0, pelvis); const fz = (hipR + top + .03) * (zs + .08);
    rbox(.085 * k, .3 * Ht, .016, .007, sm, .05 * k, -.052 * Ht, fz + .004, pelvis).rotation.z = .04; mesh(ovalLathe([[waistR + T.loose * 1.3 + .02, .085 * Ht, zs + .04], [waistR + T.loose * 1.3 + .028, .1 * Ht, zs + .04], [waistR + T.loose * 1.3 + .018, .112 * Ht, zs + .04]], { seg: 22 }), sm, 0, 0, 0, pelvis); }

  // ---------- torso + top garment (spine frame)
  const topHem = (seated ? Math.max(T.hem, -.03) : T.hem) * Ht, long = topHem < -.08 * Ht;
  function topRings(extra = 0, hem = topHem) { const L = T.loose + extra, R = [];
    const sk = skirtLike && !seated, skR = (y) => (sk ? ringR(skirtRings, y) + .016 : 0), skZ = (y) => (sk ? ringZv(skirtRings, y) + .035 : 0), lg = hem < -.08 * Ht;
    if (lg) { R.push([Math.max(hipR + L + (T.flare || 0) * Ht * Math.min(1, -hem / (.232 * Ht)), skR(hem)), hem, Math.max(zs + .06, skZ(hem))]);
      if (hem < -.15 * Ht) R.push([Math.max(hipR + L + (T.flare || 0) * Ht * .5, skR(hem * .5)), hem * .5, Math.max(zs + .03, skZ(hem * .5))]); }
    else R.push([hipR + L * .9 + .004, hem, zs]);
    R.push(lg ? [Math.max(hipR + L + .004, skR(0)), 0, Math.max(zs, skZ(0))] : [hipR + L + .004, 0, zs]);
    R.push([waistR + L * 1.4 + .004, .1 * Ht, zs], [chestR + L * .7, .2 * Ht, zs], [chestR + L * .55, Tl - .05 * Ht, zs], [sxw + L * .3 + .003, Tl - .004 * Ht, zs + .02], [sxw * (real ? .86 : .9), Tl + (real ? .011 : .02) * Ht, zs + .04], [sxw * (real ? .54 : .58), Tl + (real ? .026 : .035) * Ht, zs + .12], [neckR * (real ? 1.42 : 1.32), Tl + (real ? .031 : .045) * Ht, 1], [neckR * .95, Tl + (real ? .035 : .052) * Ht, 1]);
    return R; }
  const tRings = topRings(0), chestZ = (chestR + T.loose * .6) * zs, outerR = (y) => Math.max(y >= topHem ? ringR(tRings, y) : 0, y < .1 * Ht ? baseR(y) : 0);
  const outerZ = (y) => Math.max(y >= topHem ? ringZv(tRings, y) : 0, y < .1 * Ht && skirtLike && !seated ? ringZv(skirtRings, y) : zs);
  if (T.open) { const inner = fabric(o.inner || CREAM, o.innerPattern, null, [7, 6]); mesh(ovalLathe(topRings(-.004, -.045 * Ht).map(r => [r[0] - .004, r[1], r[2]]), {}), inner, 0, 0, 0, spine);
    const R = topRings(.008).slice(0, -1), gap = .2; mesh(ovalLathe(R, { phiStart: gap, phiLen: TAU - 2 * gap, seg: 30, fn: ripple(.02, 8) }), fabric(topC, o.topPattern, o.topColor2, [7, 6], { double: true }), 0, 0, 0, spine);
  } else mesh(ovalLathe(tRings, { fn: long ? ripple(.022, 8) : null }), topMat, 0, 0, 0, spine);
  const neckMesh = mesh(new THREE.CylinderGeometry(neckR * (real ? 1.0 : .96), neckR * (real ? 1.1 : 1.08), .085 * k, real ? 28 : 14), skin, 0, Tl + .075 * Ht * .82, .004 * k, spine);
  const fz = (y) => (ringR(tRings, y) + (T.open ? .01 : 0)) * zs;      // front surface z of the top at height y
  const openJacket = !!real && topKind === 'jacket' && !!o.inner;
  if (openJacket) { const cy = Tl + .024 * Ht, tee = RH.clothMaterial(o.inner, { rough: .85 }), rib = RH.clothMaterial(shade(o.inner, -.45), { rough: .9 }), col = RH.clothMaterial(shade(topC, -.05), { rough: .8 }).clone(); col.side = THREE.DoubleSide;
    mesh(ovalLathe([[neckR * 1.62, cy - .016, 1], [neckR * 1.18, cy + .004, 1.02], [neckR * 1.07, cy + .013, 1.02]], { seg: 28 }), tee, 0, 0, 0, spine);
    noShadow(mesh(new THREE.TorusGeometry(neckR * 1.075, .0045, 8, 28), rib, 0, cy + .0135, .002, spine)).rotation.x = Math.PI / 2;
    mesh(ovalLathe([[neckR * 1.16, cy + .020, 1.0], [neckR * 1.5, cy + .013, 1.0], [neckR * 2.0, cy - .014, .96], [neckR * 2.12, cy - .03, .94]], { phiStart: .42, phiLen: TAU - .84, seg: 26 }), col, 0, 0, 0, spine);
    // the tee in the open V of the jacket
  }
  if (T.collar && !openJacket && real) { const cm = RH.clothMaterial(o.collarColor || topC, { rough: .8 }).clone(); cm.side = THREE.DoubleSide;
    const R = [.0265, .031].map(d => { const y = Tl + d * Ht; return [ringR(tRings, y) + .005, y, ringZv(tRings, y)]; }); R.push([neckR * 1.2, Tl + .037 * Ht, 1.02], [neckR * 1.14, Tl + .046 * Ht, 1.02]);
    mesh(ovalLathe(R, { phiStart: .2, phiLen: TAU - .4, seg: 40 }), cm, 0, 0, 0, spine); }
  else if (T.collar && !openJacket) { const cy = Tl + .041 * Ht;
    mesh(ovalLathe([[neckR * 1.75, cy - .012, 1], [neckR * 1.22, cy + .018, 1.02], [neckR * 1.12, cy + .03 * k, 1.02]], { phiStart: .28, phiLen: TAU - .56, seg: 20 }), fabric(o.collarColor || (topKind === 'jacket' ? shade(topC, -.07) : topC), null, null, undefined, { double: true }), 0, 0, 0, spine); }
  if (T.neckband) noShadow(mesh(new THREE.TorusGeometry(neckR * 1.3, .006, 6, 20), topDark, 0, Tl + .043 * Ht, .003, spine)).rotation.x = Math.PI / 2;
  if (T.neckslit) noShadow(mesh(new THREE.BoxGeometry(.006, .07 * k, .004), topDark, 0, Tl - .012 * Ht, fz(Tl - .012 * Ht) + .0015, spine));
  if (T.placket) { const ph = o.apron ? Math.min(T.placket * Ht, .07 * Ht) : T.placket * Ht, y1 = Tl + (real ? .006 : .018) * Ht, yc = y1 - ph / 2, z = fz(yc) + .002; const pl = noShadow(mesh(new THREE.BoxGeometry(.02 * k, ph, .004), M(shade(topC, topC < '#666666' ? .05 : -.05), .85), 0, yc, z, spine)); pl.rotation.x = Math.atan2(fz(y1 - ph) - fz(y1), ph) * -1;
    const bm = T.gold ? M(GOLD, .35, { metalness: .7 }) : M(shade(topC, .18), .4); for (let i = 0; i < T.buttons; i++) { const y = y1 - .02 - i * (ph - .03) / Math.max(1, T.buttons - 1) * (T.buttons > 1 ? 1 : 0); noShadow(mesh(new THREE.SphereGeometry(.0055, 8, 6), bm, 0, y, fz(y) + .005, spine)); } }
  if (T.pocket) noShadow(rbox(.075 * k, .08 * k, .004, .002, topDark, sxw * .5, Tl - .1 * Ht, fz(Tl - .1 * Ht) - .001, spine));
  if (T.zip && o.inner && !openJacket) { const im = M(o.inner, .8), yy = Tl + .012 * Ht, pz = fz(yy) + .001; const pm = noShadow(mesh(new THREE.SphereGeometry(1, 16, 10), im, 0, yy, pz - .006, spine)); pm.scale.set(.042 * k, .036 * k, .008); noShadow(mesh(new THREE.TorusGeometry(neckR * 1.12, .007, 6, 20), im, 0, Tl + .046 * Ht, .004, spine)).rotation.x = Math.PI / 2; }
  if (T.zip) { const y1 = Tl + (openJacket ? .012 : o.inner ? -.02 : .02) * Ht, y0 = topHem + .01; noShadow(mesh(new THREE.BoxGeometry(.012, y1 - y0, .005), M('#2a2a2e', .4, { metalness: .5 }), 0, (y0 + y1) / 2, Math.max(fz(.05 * Ht), fz(.2 * Ht)) + .002, spine)); }
  if (T.band && o.band !== false) mesh(ovalLathe([[ringR(tRings, .185 * Ht) + .003, .185 * Ht, zs], [ringR(tRings, .21 * Ht) + .003, .21 * Ht, zs]], { seg: 24 }), M(o.bandColor || '#d9d9d2', .45), 0, 0, 0, spine);
  if (T.hood) { rbox(sxw * 1.25, .13 * k, .1 * k, .045, topMat, 0, Tl + .012 * Ht, -chestZ - .012, spine).rotation.x = .25; for (const s of [-1, 1]) noShadow(mesh(new THREE.CylinderGeometry(.003, .003, .12 * k, 6), M(shade(topC, .2), .8), s * .03, Tl - .04 * Ht, fz(Tl - .04 * Ht) + .004, spine)); }
  if (T.pouch && !seated) rbox(.26 * k, .11 * k, .02, .009, topMat, 0, .045 * Ht, fz(.045 * Ht) + .002, spine);

  // ---------- arms + hands
  const long2 = T.sleeves === 'long', cuff = T.cuff || 1;
  const skinLimbMeshes = [neckMesh];
  const jointCapGeo = cached(_g, 'jointCap', () => new THREE.SphereGeometry(1, 10, 8));
  both((n, s) => { const shd = J['shoulder' + n], el = J['elbow' + n], wr = J['wrist' + n];
    if (long2) {
      mesh(limbGeo(rA1 * Math.min(T.sl, 1.1), rA2 * T.sl, upper), topMat, 0, 0, 0, shd);
      mesh(limbGeo(rA2 * T.sl, rA3 * T.sl * cuff, fore * .97, true), topMat, 0, 0, 0, el);
      const ec = noShadow(mesh(jointCapGeo, topMat, 0, 0, 0, el)); ec.scale.setScalar(rA2 * T.sl * .98);
    } else {
      skinLimbMeshes.push(mesh(limbGeo(rA1, rA2, upper), skin, 0, 0, 0, shd));
      mesh(limbGeo(rA1 * 1.1, rA1 * T.sl, upper * .52, true), topMat, 0, 0, 0, shd);
      skinLimbMeshes.push(mesh(limbGeo(rA2, rA3, fore), skin, 0, 0, 0, el));
      const ec = noShadow(mesh(jointCapGeo, skin, 0, 0, 0, el)); ec.scale.setScalar(rA2 * .98); skinLimbMeshes.push(ec);
    }
    const hm = mesh(limbGeo(.031 * k, .026 * k, .098 * k), skin, 0, -.016 * k, 0, wr); hm.scale.set(.5, 1, 1); skinLimbMeshes.push(hm);
    const th = mesh(limbGeo(.0115 * k, .009 * k, .036 * k), skin, -s * .004, -.045 * k, .026 * k, wr); th.rotation.x = -.6; noShadow(th); skinLimbMeshes.push(th);
    if (o.watch && n === 'L') { const wm = M(typeof o.watch === 'string' ? o.watch : '#2b2b30', .4, { metalness: .5 }); noShadow(mesh(new THREE.CylinderGeometry(rA3 * (long2 ? T.sl * cuff : 1) + .003, rA3 * (long2 ? T.sl * cuff : 1) + .003, .02, 12), wm, 0, -fore + .035, 0, el)); noShadow(rbox(.008, .03, .03, .003, M('#d9dde2', .25, { metalness: .8 }), s * (rA3 * (long2 ? T.sl * cuff : 1) + .004), -fore + .035, 0, el)); }
  });
  let phoneProp = null;
  if (phoneInHand || o.phone === 'hand' || o.phone === 'toggle') {
    const ph = rbox(.009, .15, .073, .004, M('#1c1d22', .3, { metalness: .4 }), .017 * k + .008, -.085 * k, .004, J.wristR);
    noShadow(mesh(new THREE.PlaneGeometry(.066, .14), new THREE.MeshStandardMaterial({ color: '#0d1016', emissive: '#9db8d8', emissiveIntensity: .55, roughness: .2 }), -.0048, 0, 0, ph)).rotation.y = -Math.PI / 2;
    ph.visible = phoneInHand || o.phone === 'hand';
    phoneProp = ph;
  }

  // ---------- head, face, hair
  const helmet = o.head === 'helmet';
  const tudungEarly = ['bawal', 'shawl', 'instant'].includes(o.head), realHead = real ? RH.realHead(real, { rx, ry, rz }, { ears: !tudungEarly && o.head !== 'helmet' }) : null;
  if (realHead) {
    head.add(realHead.group);
    // Match neck, arms & hands to realHead's studio PBR skin so there is zero tone seam
    if (realHead.skinMat) for (const sm of skinLimbMeshes) sm.material = realHead.skinMat;
  } else {
  mesh(cached(_g, `head|${rx.toFixed(4)}|${ry.toFixed(4)}`, () => headGeo(rx, ry, rz)), skin, 0, 0, 0, head);
  const lipC = o.lipColor || (f ? 'rgba(196,84,104,.82)' : 'rgba(160,84,74,.5)');
  const ft = faceTex({ skin: skinC, f, eye: o.eyeColor || '#3b2415', brow: o.browColor || (older && !tudung ? shade(hairC, -.1) : shade('#241812', 0)), hair: o.beardColor || hairC, beard: o.beard === true ? 'light' : (o.beard || null), older, lip: lipC });
  noShadow(mesh(cached(_g, `face|${rx.toFixed(4)}|${ry.toFixed(4)}`, () => headGeo(rx * 1.004, ry * 1.004, rz * 1.004, Math.PI / 2 - PHI_HALF, 2 * PHI_HALF, TH0, THL)), cached(_m, 'facem' + ft.uuid, () => new THREE.MeshStandardMaterial({ map: ft, roughness: .62 })), 0, 0, 0, head));
  noShadow(mesh(new THREE.SphereGeometry(1, 10, 8), skin, 0, -.2 * ry, rz * .928, head)).scale.set(.0105 * hk, .0135 * hk, .0098 * hk);
  if (!tudung && !helmet) for (const s of [-1, 1]) noShadow(mesh(new THREE.SphereGeometry(1, 8, 8), skin, s * rx * .98, -.012, -.008, head)).scale.set(.011 * hk, .03 * hk, .019 * hk); }
  const hairM = M(hairC, .62), hair = tudung || helmet ? 'none' : (o.hair || (f ? 'bun' : 'short'));
  const cap = (thL, tilt, sc = 1.065, m = hairM) => { return mesh(headGeo(rx * sc, ry * sc, rz * (sc + .012), 0, TAU, 0, thL, tilt), m, 0, .002, -.002, head); };
  if (realHead && hair !== 'none') head.add(RH.photoHair(realHead.shape, real) || RH.realHair(realHead.shape, { color: o.hairColor }));
  else if (hair === 'short') cap(1.72, .72, 1.07); else if (hair === 'thin') cap(1.5, 1.02, 1.045);
  else if (hair === 'sidePart') { cap(1.74, .72, 1.07); const fr = mesh(new THREE.SphereGeometry(1, 14, 10), hairM, rx * .18, ry * .74, rz * .46, head); fr.scale.set(rx * .86, ry * .24, rz * .56); fr.rotation.set(.35, 0, -.22); }
  else if (hair === 'twoBlock') { cap(1.88, .9, 1.022, M(shade(hairC, .07), .9)); cap(1.4, .45, 1.12);
    const pc = Math.PI / 2 + (o.part === 'middle' ? 0 : .62), pg = o.part === 'middle' ? .23 : .2;
    for (const [p0, pl] of [[.2, pc - pg - .2], [pc + pg, Math.PI - .2 - pc - pg]]) mesh(headGeo(rx * 1.105, ry * 1.105, rz * 1.117, p0, pl, 0, .9, -.62), M(hairC, .62, { side: THREE.DoubleSide }), 0, .002, -.002, head); }
  else if (hair === 'bun') { cap(1.8, .8, 1.07); mesh(new THREE.SphereGeometry(.043 * hk, 14, 10), hairM, 0, ry * .3, -rz * 1.08, head); }
  else if (hair === 'ponytail') { cap(1.8, .8, 1.07); const t = mesh(limbGeo(.03 * hk, .012 * hk, .2 * hk), hairM, 0, ry * .32, -rz * 1.0, head); t.rotation.x = .42; }
  else if (hair === 'long') { cap(1.8, .78, 1.08); const c = mesh(new THREE.SphereGeometry(1, 16, 12), hairM, 0, -.135 * hk, -rz * .5, head); c.scale.set(rx * 1.16, .2 * hk, rz * .62);
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(1, 12, 10), hairM, s * rx * 1.0, -.075 * hk, -.006, head).scale.set(.021 * hk, .135 * hk, .05 * hk); }
  if (o.glasses) { const gm = M(typeof o.glasses === 'string' ? o.glasses : '#1f1b1c', .35, { metalness: .3 }), gz = rz * .93 + .012 * hk, gx = .42 * rx, gr = .0195 * hk;
    for (const s of [-1, 1]) { const r = noShadow(mesh(new THREE.TorusGeometry(gr, .0022, 6, 20), gm, s * gx, 0, gz, head)); r.scale.x = 1.12; r.rotation.y = s * .16; noShadow(strut(V(s * (gx + gr * 1.12), 0, gz - .003), V(s * rx * 1.02, .004, -.01), .003, .003, gm, head)); }
    noShadow(mesh(new THREE.BoxGeometry(gx * 2 - gr * 2.2, .003, .003), gm, 0, .004, gz + .002, head)); }

  // ---------- head wear
  let hatTop = 0; const headC = o.headColor || (tudung ? BLUSH : helmet ? '#e8e6e1' : '#18161a');
  if (tudung) { const tm = realHead ? RH.clothMaterial(headC) : fabric(headC, o.headPattern, o.headColor2, [5, 4], { rough: tudung === 'shawl' ? .7 : .82 }), tm2 = realHead ? tm : fabric(headC, o.headPattern, o.headColor2, [5, 4], { rough: tudung === 'shawl' ? .7 : .82, double: true });
    if (realHead) head.add(RH.realHood(realHead.shape, { material: tm, inner: o.headInner || '#2a2226' })); else {
    const th0 = .86, hx = rx * 1.1, hy = ry * 1.085, hz = rz * 1.1, hood = G(head, 0, .004, -.006); hood.rotation.x = .2;
    const hg = new THREE.SphereGeometry(1, 30, 16, 0, TAU, th0, Math.PI - th0); hg.rotateX(Math.PI / 2); mesh(hg, tm2, 0, 0, 0, hood).scale.set(hx, hy, hz);
    const rim = mesh(new THREE.TorusGeometry(1, tudung === 'bawal' ? .13 : .1, 8, 30), tm, 0, 0, Math.cos(th0) * hz + .001, hood); rim.scale.set(Math.sin(th0) * hx, Math.sin(th0) * hy, hx * (tudung === 'bawal' ? 1.1 : .8));
    if (o.headInner) { const ig = new THREE.SphereGeometry(1, 24, 8, Math.PI + .3, Math.PI - .6, .6, th0 - .6 + .06); ig.rotateX(Math.PI / 2); mesh(ig, M(o.headInner, .85, { side: THREE.DoubleSide }), 0, 0, 0, hood).scale.set(hx * .975, hy * .975, hz * .975); } }
    const yc = chinY - hipY, cr = sxw + rA1 * .9, P4 = (c) => Math.pow(Math.max(0, c), 4), P2 = (c) => Math.pow(Math.max(0, c), 2);
    const topPart = [[cr + .016, Tl - .012 * Ht, .72], [cr * .86, Tl + .026 * Ht, .8], [neckR * 1.8 + .012, Tl + .043 * Ht, .98], [.068 * hk, yc - .006, 1.02], [.060 * hk, yc + .016 * hk, .98]];
    if (realHead) { const r0 = rx * .92, r1 = cr + .028, yT = yc - .002, yS = Tl - .03 * Ht, N = 9; topPart.length = 0;
      for (let i = 0; i <= N; i++) { const t = i / N, e = Math.pow(t, 1.5), yy = yS + (yT - yS) * t, rr = r0 + (r1 - r0) * (1 - Math.pow(t, 2.2)); topPart.push([rr, yy, .7 + .22 * e]); }
      topPart.push([rx * .62, yc + .014, .82]); }
    const style = { bawal: { hem: -.085, fn: (v, j, phi) => { const c = Math.cos(phi); if (j <= 1) { v.y -= (.075 * P4(c) + .09 * P4(-c)) * Ht * (j === 0 ? 1 : .5); const s = 1 + .018 * Math.sin(phi * 10) * (j === 0 ? 1 : .4); v.x *= s; v.z *= s; } } },
      shawl: { hem: -.125, fn: (v, j, phi) => { const c = Math.cos(phi); if (j <= 1) { v.y -= (.035 * P2(c) + .02 * P2(-c)) * Ht * (j === 0 ? 1 : .5); const s = 1 + .04 * Math.sin(phi * 7 + .6) * (j === 0 ? 1 : .5); v.x *= s; v.z *= s; } } },
      instant: { hem: -.07, fn: (v, j, phi) => { const c = Math.cos(phi); if (j <= 1) { v.y -= (.045 * P2(c) + .03 * P2(-c)) * Ht * (j === 0 ? 1 : .5); } } } }[tudung];
    const foldFn = realHead ? (v, j, phi) => {
      style.fn(v, j, phi);
      const a = [.05, .046, .04, .034, .028, .022, .016, .011, .007, .004, .002][j] || 0, sF = 1 + a * (.6 * Math.sin(phi * 11 + 1.3) + .4 * Math.sin(phi * 19 + j * 1.7));
      v.x *= sF; v.z *= sF;
      // Sculpt front neckline neatly under the chin so jaw & smile never clip into static chest drape
      if (j >= 8 && Math.cos(phi) > 0) {
        const front = Math.pow(Math.cos(phi), 2);
        const topW = (j - 7) / 5;
        v.y -= 0.018 * front * topW;
        v.z -= 0.014 * front * topW;
      }
    } : style.fn;
    mesh(ovalLathe([[cr + (realHead ? .022 : .004), Tl + style.hem * Ht, .66], [cr + (realHead ? .03 : .016), Tl + style.hem * Ht * .5, .69], ...topPart], { fn: foldFn, seg: realHead ? 96 : 36 }), tm2, 0, 0, 0, spine);
    if (tudung === 'shawl') { const roll = mesh(new THREE.TorusGeometry(.082 * hk, .024 * hk, 8, 22), tm, 0, yc - .018, .002, spine); roll.rotation.x = Math.PI / 2 - .25; roll.scale.set(1, .92, 1.05);
      const tz = (cr + .016) * .69 + .012, tail = rbox(.1 * k, .3 * k, .022, .01, tm, sxw * .5, Tl - .13 * Ht, tz * .93, spine); tail.rotation.set(.1, 0, -.1); const t2 = rbox(.085 * k, .16 * k, .02, .009, tm, sxw * .62, Tl + .0 * Ht, tz * .72, spine); t2.rotation.set(-.75, 0, -.2); }
    hatTop = .012;
  } else if (o.head === 'songkok') { const sk = mesh(new THREE.CylinderGeometry(1, 1.05, 1, 28), M(headC, .98), 0, ry * .5 + .043 * hk, -.004, head); sk.scale.set(rx * .97, .092 * hk, rz * .99); sk.rotation.x = -.06; hatTop = .028 * hk;
  } else if (o.head === 'kopiah') { cap(1.02, .12, 1.05, M(o.headColor || '#f3f1ec', .95)); hatTop = .006;
  } else if (o.head === 'cap') { const cm = M(headC, .85); cap(1.36, .2, 1.08, cm); const br = mesh(new THREE.CylinderGeometry(1, 1, 1, 22), cm, 0, ry * .36, rz * .98, head); br.scale.set(rx * .98, .007, rz * .95); br.rotation.x = .2; noShadow(mesh(new THREE.SphereGeometry(.008, 8, 6), cm, 0, ry * 1.08, -rz * .3, head)); hatTop = .01;
  } else if (helmet) { const hm = M(headC, .28, { side: THREE.DoubleSide }), th0 = .8, sh = G(head, 0, .014, -.006), hxr = rz * 1.27, hyr = ry * 1.2, hzr = rz * 1.36, trim = M('#1d1d20', .7); sh.rotation.x = .16;
    const hg = new THREE.SphereGeometry(1, 30, 16, 0, TAU, th0, Math.PI * .86 - th0); hg.rotateX(Math.PI / 2); mesh(hg, hm, 0, 0, 0, sh).scale.set(hxr, hyr, hzr);
    const rim = mesh(new THREE.TorusGeometry(1, .075, 8, 30), trim, 0, 0, Math.cos(th0) * hzr, sh); rim.scale.set(Math.sin(th0) * hxr, Math.sin(th0) * hyr, hxr);
    const pk = mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, -1.1, 2.2), hm, 0, hyr * .56, hzr * .62, sh); pk.scale.set(hxr * .8, .008, hzr * .62); pk.rotation.x = .12;
    if (o.visor !== false) { const vg = new THREE.SphereGeometry(1, 20, 8, Math.PI / 2 - .8, 1.6, .42, .62), vz = noShadow(mesh(vg, new THREE.MeshStandardMaterial({ color: '#2b3a46', roughness: .08, metalness: .3, transparent: true, opacity: .6, side: THREE.DoubleSide }), 0, .004, .0, sh)); vz.scale.set(hxr * 1.05, hyr * 1.05, hzr * 1.08); }
    for (const s of [-1, 1]) noShadow(strut(V(s * rx * .97, -ry * .7, .012), V(0, -ry * 1.05, rz * .52), .014, .003, trim, head)); hatTop = hyr - ry + .02;
  }

  if (o.chestLogo && ASSETS.logoBadge) { const ly = Tl - .085 * Ht, lm = cached(_m, 'logoBadge', () => new THREE.MeshStandardMaterial({ map: imgTex(ASSETS.logoBadge, { w: 256, h: 256 }), roughness: .7, transparent: true })); const lp = noShadow(mesh(new THREE.PlaneGeometry(.06 * k, .06 * k), lm, sxw * .5, ly, fz(ly) - .004, spine)); lp.rotation.y = .28; }
  // ---------- apron
  if (o.apron) { const ap = o.apron === true ? {} : (typeof o.apron === 'string' ? { color: o.apron } : o.apron), ac = ap.color || PLUM, am = fabric(ac, null, null, undefined, { double: true, rough: .9 }), ad = M(shade(ac, -.07), .9);
    const yw = .1 * Ht, yb = Tl - .075 * Ht, ya = seated ? -.02 * Ht : -.2 * Ht, off = .013 + (T.open ? .01 : 0), swing = pose === 'walk' ? .2 : pose === 'idle' ? .12 : 0, R = (y) => [outerR(y) + off, y, outerZ(y) + .012 + (y < 0 ? swing * (-y / (.2 * Ht)) : 0)];
    const lowYs = seated ? [ya, .04 * Ht, yw] : [ya, ya * .5, 0, .05 * Ht, yw], hipFix = (r) => r;
    mesh(ovalLathe(lowYs.map(y => y < 0 && !skirtLike && y < topHem ? [outerR(Math.max(topHem, y)) + off, y, outerZ(Math.max(topHem, y)) + .012 + swing * (-y / (.2 * Ht))] : hipFix(R(y))), { phiStart: -1.02, phiLen: 2.04, seg: 16 }), am, 0, 0, 0, spine);
    mesh(ovalLathe([yw, yw + (yb - yw) / 3, yw + (yb - yw) * 2 / 3, yb].map(R), { phiStart: -.5, phiLen: 1.0, seg: 10 }), am, 0, 0, 0, spine);
    mesh(ovalLathe([[outerR(yw) + off + .002, yw - .013, zs], [outerR(yw) + off + .002, yw + .013, zs]], { seg: 26 }), ad, 0, 0, 0, spine);
    if (!tudung) { const ringZ = (y) => { for (let i = 1; i < tRings.length; i++) if (y <= tRings[i][1]) return tRings[i - 1][2]; return 1; }, sp = (s, y, phi) => { const r = ringR(tRings, y) + off; return V(s * r * Math.sin(phi), y, r * Math.cos(phi) * ringZ(y)); };
      if (real) both((n, s) => { const pts = [], N = 12, y0 = yb - .004, y1 = Tl + .022 * Ht; for (let i = 0; i <= N; i++) { const t = i / N, y = y0 + (y1 - y0) * t, r = ringR(tRings, y) + off * (1 - .5 * t), phi = .46 + .1 * t * t; pts.push(V(s * r * Math.sin(phi), y, r * Math.cos(phi) * ringZv(tRings, y))); }
        pts.push(V(s * neckR * 1.3, Tl + .031 * Ht, -.02));
        const pos = [], idx = [], w = .011; for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tg = b.clone().sub(a).normalize(), nr = V(pts[i].x, 0, pts[i].z * 2.2).normalize(), sd = new THREE.Vector3().crossVectors(tg, nr).normalize(), c = pts[i].clone().addScaledVector(nr, .003); pos.push(c.x - sd.x * w, c.y - sd.y * w, c.z - sd.z * w, c.x + sd.x * w, c.y + sd.y * w, c.z + sd.z * w); if (i) { const q = 2 * i; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals(); const sm = ad.clone(); sm.side = THREE.DoubleSide; noShadow(mesh(sg, sm, 0, 0, 0, spine)); });
      if (real) mesh(ovalLathe([[outerR(yb) + off + .0015, yb - .012, outerZ(yb) + .012], [outerR(yb) + off + .0015, yb + .002, outerZ(yb) + .012]], { phiStart: -.52, phiLen: 1.04, seg: 12 }), ad, 0, 0, 0, spine);
      else both((n, s) => { const pts = [sp(s, yb - .004, .46), sp(s, Tl - .022 * Ht, .43), sp(s, Tl + .014 * Ht, .4), sp(s, Tl + .03 * Ht, .3), V(s * neckR * 1.35, Tl + .047 * Ht, -.022)]; for (let i = 0; i < 4; i++) noShadow(strut(pts[i], pts[i + 1], .02, .005, ad, spine)); }); }
    if (ap.pocket !== false && !seated) mesh(ovalLathe([-.115 * Ht, -.02 * Ht].map(y => { const yy = skirtLike || y >= topHem ? y : Math.max(topHem, y); return [outerR(yy) + off + .004, y, outerZ(yy) + .014 + swing * (-y / (.2 * Ht))]; }), { phiStart: -.55, phiLen: 1.1, seg: 8 }), fabric(shade(ac, -.045), null, null, undefined, { double: true, rough: .9 }), 0, 0, 0, spine);
    if (ap.logo && ASSETS.logoBadge) { const ly = Tl - .14 * Ht, lm = cached(_m, 'logoBadge', () => new THREE.MeshStandardMaterial({ map: imgTex(ASSETS.logoBadge, { w: 256, h: 256 }), roughness: .7, transparent: true })); noShadow(mesh(new THREE.PlaneGeometry(.085 * k, .085 * k), lm, 0, ly, (outerR(ly) + off) * (outerZ(ly) + .012) + .003, spine)); } }

  // ---------- bags
  const bag = o.bag, bagC = o.bagColor || ({ handbag: '#7a4a2e', tote: '#e9dfcb', backpack: '#39424e', thermal: '#2f8f83' })[bag] || '#555';
  if (bag === 'handbag' || bag === 'tote') { const tote = bag === 'tote', bmat = M(bagC, tote ? .95 : .5), bx = Math.max(sxw, outerR(.08 * Ht)) + (tote ? .03 : .045), bh = tote ? .34 * k : .17 * k, topY = tote ? .12 * Ht : .2 * Ht;
    rbox(tote ? .07 : .09, bh, tote ? .33 * k : .25 * k, tote ? .012 : .03, bmat, bx, topY - bh / 2, -.05, spine);
    const lp = noShadow(mesh(new THREE.TorusGeometry(1, .05, 6, 24), M(shade(bagC, -.1), .6), bx - .04, (Tl + .03 * Ht + topY) / 2, -.04, spine)); lp.rotation.y = Math.PI / 2; lp.scale.set(.085, (Tl + .034 * Ht - topY) / 2 + .01, .16);
    if (!tote) noShadow(rbox(.012, .03, .04, .004, M(GOLD, .35, { metalness: .7 }), bx + .045, topY - .05, -.05, spine)); }
  if (bag === 'backpack' || bag === 'thermal') { const th = bag === 'thermal', bm = M(bagC, th ? .6 : .85), bz = -(chestZ + (th ? .21 : .085)), by = th ? Tl - .17 : Tl - .22 * k;
    if (th) { rbox(.42, .44, .38, .022, bm, 0, by, bz, spine); noShadow(mesh(new THREE.BoxGeometry(.424, .012, .384), M(shade(bagC, -.12), .6), 0, by + .14, bz, spine)); noShadow(mesh(new THREE.BoxGeometry(.3, .05, .006), M('#e4e6e3', .35), 0, by - .05, bz - .19, spine)); noShadow(rbox(.1, .02, .03, .008, M('#22252a', .7), 0, by + .23, bz, spine)); }
    else { rbox(.29 * k, .4 * k, .15, .05, bm, 0, by, bz, spine); rbox(.22 * k, .16 * k, .04, .015, M(shade(bagC, -.06), .85), 0, by - .08 * k, bz - .08, spine); }
    both((n, s) => { const lp = noShadow(mesh(new THREE.TorusGeometry(1, .06, 6, 22), M(shade(bagC, -.15), .8), s * sxw * .66, Tl - .1 * k, -.01, spine)); lp.rotation.y = Math.PI / 2; lp.scale.set(chestZ + .034, .155 * k, .28); }); }

  // ---------- soft grounded contact shadow disc (keeps characters firmly planted on indoor & outdoor surfaces)
  if (!seated) {
    const shTex = cached(_t, 'contactShadow', () => canvasTex(128, 128, (ctx, w, h) => {
      const gr = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(24,18,22,0.34)');
      gr.addColorStop(0.55, 'rgba(24,18,22,0.14)');
      gr.addColorStop(1, 'rgba(24,18,22,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    }));
    const shMat = cached(_m, 'contactShadowM', () => new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const disc = new THREE.Mesh(cached(_g, 'contactShadowG', () => new THREE.CircleGeometry(0.28, 20)), shMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.006;
    disc.scale.setScalar(k);
    disc.castShadow = false;
    disc.receiveShadow = false;
    disc.userData.noAO = true;
    g.add(disc);
    g.userData.contactShadow = disc;
  }

  // ---------- anchors, held item, extras, name tag
  g.updateMatrixWorld(true);
  const arr = (v) => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)], handR = fromFrame(J.gripR), handL = fromFrame(J.gripL), headTop = fromFrame(head, V(0, ry + hatTop, 0));
  if (o.stick && !seated) { const top = handR.clone().add(V(0, .02, 0)), st = strut(V(top.x, 0, top.z + .03), top, .022, .022, M('#5b4030', .6), g); void st; rbox(.03, .03, .11, .012, M('#5b4030', .6), top.x, top.y + .012, top.z - .01, g); }
  if (held) { const hg = G(g); if (pose === 'carry' && hold === 'box') hg.position.set(0, (handR.y + handL.y) / 2 + .017, (handR.z + handL.z) / 2);
    else if (pose === 'wrap') hg.position.set(0, (handR.y + handL.y) / 2 - .04, (handR.z + handL.z) / 2);
    else if (hold === 'box') hg.position.copy(o.heldHand === 'L' ? handL : handR).add(V(0, .017, 0)); else hg.position.copy(o.heldHand === 'L' ? handL : handR);
    if (hold === 'bag') hg.position.y -= .01; if (heldTilt && hold === 'handle') hg.rotation.set(...heldTilt); hg.add(held); g.userData.held = hg; }
  _realCloth = false;
  g.userData.height = Ht; g.userData.size = { w: 2 * (sxw + rA1) + .04, h: headTop.y, d: .34 * k };
  g.userData.anchors = { headTop: arr(headTop), handR: arr(handR), handL: arr(handL), chest: arr(fromFrame(spine, V(0, Tl - .1 * Ht, chestZ))), tag: [headTop.x, +(headTop.y + .25).toFixed(4), headTop.z] };
  g.userData.joints = J; g.userData.person = { name: o.name || null, pose, sex: f ? 'f' : 'm', hipY, k, skirtLike, hasHijab: !!tudung };
  if (phoneProp) g.userData.phoneProp = phoneProp;
  if (o.name) g.userData.tag = nameTag(o.name, { color: o.tagColor || (f ? PLUM : '#2f6f8f'), scale: o.tagScale ?? 1, parent: g, x: headTop.x, y: headTop.y + .25, z: headTop.z, interior: o.interiorTag ?? true });
  return g;
}

// ------------------------------------------------------------------ cast presets
const SHAH_ID = { sex: 'm', height: 1.72, skin: 'lightTan', real: 'shah', hair: 'twoBlock', hairColor: '#121010', name: 'Shah', tagColor: '#2f6f8f', watch: true, top: 'polo', topColor: PLUM, bottom: 'trousers', bottomColor: '#2d2f38' };
const AISYAH_ID = { sex: 'f', height: 1.58, real: 'aisyah', skin: 'light', head: 'bawal', headColor: '#d79aa6', headInner: '#2a2226', name: 'Aisyah', tagColor: PLUM, top: 'kurung', topColor: BLUSH, bottom: 'skirt', bottomColor: BLUSH };
/** Five clearly different looks for the two owners; pass the key as `outfit` to SHAH() / AISYAH(). */
export const OUTFITS = {
  urban: { shah: { top: 'jacket', topColor: '#3b3d42', inner: '#4f7fb0', band: false, bottom: 'trousers', bottomColor: '#2b2d36', shoes: 'sneakers', shoeColor: '#2a2422' },
    aisyah: { top: 'kurung', topColor: '#f6d3dc', bottom: 'skirt', bottomColor: '#f6d3dc', head: 'bawal', headColor: '#d79aa6', shoes: 'flats', shoeColor: '#6b3a4a', apron: { color: PLUM, logo: true } } },
  u1: { shah: { top: 'polo', topColor: PLUM, collarColor: '#f3c3d3', bottom: 'trousers', bottomColor: '#2b2d36', shoes: 'sneakers', shoeColor: '#f1ece4', apron: { color: '#f3ead9', logo: true } },
    aisyah: { top: 'kurung', topColor: PLUM, bottom: 'skirt', bottomColor: PLUM, head: 'bawal', headColor: '#f3c3d3', headInner: '#611237', shoes: 'flats', shoeColor: '#e8cfc0', apron: { color: '#f3ead9', logo: true } } },
  u2: { shah: { top: 'shirt', sleeves: 'long', topColor: '#f6efe4', bottom: 'trousers', bottomColor: '#3a3c44', shoes: 'shoes', shoeColor: '#2a2422', apron: { color: PLUM, logo: true } },
    aisyah: { top: 'kurung', topColor: '#f6d3dc', bottom: 'skirt', bottomColor: '#f6d3dc', head: 'bawal', headColor: '#d79aa6', headInner: '#2a2226', shoes: 'flats', shoeColor: '#6b3a4a', apron: { color: PLUM, logo: true } } },
  u3: { shah: { top: 'polo', topColor: '#34363c', collarColor: PLUM, bottom: 'trousers', bottomColor: '#25262b', shoes: 'sneakers', shoeColor: '#2a2422', apron: { color: PLUM_DARK, logo: true } },
    aisyah: { top: 'blouse', topColor: '#34363c', bottom: 'skirt', bottomColor: '#34363c', head: 'bawal', headColor: PLUM, headInner: '#1c1418', shoes: 'flats', shoeColor: '#2a2422', apron: { color: PLUM_DARK, logo: true } } },
  park: { shah: { top: 'shirt', sleeves: 'short', topColor: '#5f7fa6', bottom: 'trousers', bottomColor: '#b9a47e', shoes: 'sneakers', apron: { color: '#eadfc8', logo: true } },
    aisyah: { top: 'cardigan', long: false, topColor: '#9aae8c', inner: '#f3ead9', bottom: 'skirt', bottomColor: '#f1e7d3', head: 'shawl', headColor: '#f2e8d6', shoes: 'sneakers', apron: { color: '#eadfc8', logo: true } } },
  kampung: { shah: { top: 'bajuMelayu', topColor: '#5d9593', bottom: 'trousers', bottomColor: '#5d9593', sampin: { color: PLUM, color2: GOLD }, head: 'songkok', shoes: 'sandals', shoeColor: '#3b2a20' },
    aisyah: { top: 'kurung', topColor: '#f1dfc6', topPattern: 'floral', topColor2: '#c0607f', bottom: 'skirt', bottomColor: '#f1dfc6', bottomPattern: 'floral', bottomColor2: '#c0607f', head: 'bawal', headColor: '#c0607f', shoes: 'sandals', shoeColor: '#7a5a48' } },
  mall: { shah: { top: 'shirt', sleeves: 'long', topColor: '#f4f3ef', bottom: 'trousers', bottomColor: '#3a3c44', shoes: 'shoes', shoeColor: '#1e1a19', apron: { color: PLUM, logo: true } },
    aisyah: { top: 'kurung', topColor: PLUM, bottom: 'skirt', bottomColor: PLUM, head: 'shawl', headColor: '#f4c9d6', shoes: 'flats', shoeColor: '#e8cfc0' } },
  home: { shah: { top: 'tshirt', topColor: '#9a9da3', bottom: 'sarung', bottomColor: '#3f5f73', bottomColor2: '#d7d2c2', shoes: 'slippers', shoeColor: '#4a4f58', watch: false },
    aisyah: { top: 'cardigan', long: true, topColor: '#d9c7cf', inner: '#8d6f84', bottom: 'skirt', bottomColor: '#8d6f84', head: 'instant', headColor: '#a98aa6', shoes: 'slippers', shoeColor: '#e3b9c8' } },
};
const withOutfit = (id, who, o) => { const { outfit, ...rest } = o; const of = typeof outfit === 'string' ? OUTFITS[outfit]?.[who] : outfit; return person({ ...id, ...(of || {}), ...rest }); };
/** Shah (man, 1.72 m, glasses, light beard, teal-blue tag). SHAH({ outfit: 'urban', pose: 'work', x, z, ... }) → Group */
export function SHAH(o = {}) { return withOutfit(SHAH_ID, 'shah', o); }
/** Aisyah (woman, 1.58 m, always in a tudung, plum tag). AISYAH({ outfit: 'park', pose: 'wrap', x, z, ... }) → Group */
export function AISYAH(o = {}) { return withOutfit(AISYAH_ID, 'aisyah', o); }

export const CUSTOMERS = [
  { sex: 'f', height: 1.56, skin: 'lightTan', head: 'bawal', headColor: '#d9a441', top: 'kurung', topColor: '#2f7f86', topPattern: 'floral', topColor2: '#f0d9a0', bottom: 'skirt', bottomColor: '#2f7f86', bag: 'tote', shoes: 'flats' },
  { sex: 'm', height: 1.70, skin: 'tan', hair: 'short', top: 'polo', topColor: '#27405e', bottom: 'trousers', bottomColor: '#b7a688', watch: true, shoes: 'sneakers' },
  { sex: 'f', height: 1.60, skin: 'light', hair: 'long', hairColor: '#1b1513', top: 'blouse', topColor: '#f3efe8', bottom: 'jeans', bag: 'handbag', bagColor: '#b0563e', shoes: 'sneakers' },
  { sex: 'm', height: 1.74, skin: 'brown', hair: 'sidePart', beard: 'moustache', glasses: true, top: 'shirt', topColor: '#bcd0e6', topPattern: 'stripes', topColor2: '#8fb0d6', bottom: 'trousers', bottomColor: '#30323a', shoes: 'shoes', watch: true },
  { sex: 'f', height: 1.52, skin: 'tan', age: 'older', head: 'shawl', headColor: '#b9aec6', top: 'cardigan', long: true, topColor: '#6f6a86', inner: '#e6dfd6', bottom: 'skirt', bottomColor: '#3d3a4b', glasses: '#7a5a3a', bag: 'handbag', bagColor: '#3a2c2a' },
  { sex: 'm', height: 1.66, skin: 'light', age: 'older', hair: 'thin', hairColor: '#a9a7a3', glasses: true, top: 'polo', topColor: '#5f8a6b', bottom: 'trousers', bottomColor: '#6b6e73', shoes: 'shoes', build: 'broad' },
  { sex: 'f', height: 1.57, skin: 'brown', hair: 'bun', hairColor: '#14100e', top: 'kurung', topColor: '#b23a78', topPattern: 'batik', topColor2: '#f0c05a', bottom: 'trousers', bottomColor: '#efe3cf', bag: 'handbag', bagColor: '#8a6a3a', shoes: 'sandals' },
  { sex: 'm', height: 1.66, skin: 'mediumTan', age: 'older', hair: 'short', hairColor: '#8f8d89', beard: 'light', beardColor: '#9a9894', head: 'kopiah', top: 'bajuMelayu', topColor: '#e6e0cf', bottom: 'sarung', bottomColor: '#5a4a6a', bottomColor2: '#d9d2bf', shoes: 'sandals' },
  { sex: 'f', height: 1.55, skin: 'lightTan', head: 'instant', headColor: '#2b2b33', top: 'hoodie', topColor: '#e9a9bb', bottom: 'jeans', bottomColor: '#5b7396', bag: 'backpack', bagColor: '#6a5a7a', shoes: 'sneakers' },
  { sex: 'm', height: 1.76, skin: 'tan', hair: 'short', head: 'cap', headColor: '#2f3b4a', top: 'tshirt', topColor: '#e08a3c', bottom: 'jeans', bag: 'backpack', shoes: 'sneakers', build: 'slim' },
  { sex: 'f', height: 1.18, age: 'child', skin: 'lightTan', hair: 'ponytail', top: 'tshirt', topColor: '#f2cf5b', bottom: 'trousers', bottomColor: '#7b9bc2', shoes: 'sneakers' },
  { sex: 'f', height: 1.5, skin: 'tan', age: 'older', head: 'bawal', headColor: '#7a8f7a', top: 'kurung', topColor: '#7a8f7a', topPattern: 'batik', topColor2: '#e6dcc0', bottom: 'skirt', bottomColor: '#4f5f52', stick: true, glasses: true, shoes: 'sandals' },
];
/** customer(i, overrides) → a varied customer (index wraps). Presets: CUSTOMERS. */
export function customer(i = 0, o = {}) { const n = CUSTOMERS.length; return person({ ...CUSTOMERS[((Math.round(i) % n) + n) % n], ...o }); }
export const RIDERS = [
  { sex: 'm', height: 1.71, skin: 'tan', head: 'helmet', headColor: '#f0eee9', top: 'jacket', topColor: '#2f8f83', bottom: 'jeans', bottomColor: '#2e3b52', bag: 'thermal', bagColor: '#2f8f83', shoes: 'sneakers', shoeColor: '#2a2a2d' },
  { sex: 'm', height: 1.68, skin: 'brown', head: 'helmet', headColor: '#232327', top: 'jacket', topColor: '#d6a531', bottom: 'trousers', bottomColor: '#2b2c30', bag: 'thermal', bagColor: '#33363c', shoes: 'shoes', beard: 'light' },
  { sex: 'f', height: 1.6, skin: 'lightTan', head: 'helmet', headColor: '#8e9aa6', top: 'jacket', topColor: '#b0453f', bottom: 'jeans', bottomColor: '#2c2f36', bag: 'backpack', bagColor: '#2c2f36', shoes: 'sneakers' },
];
/** rider(i, overrides) → a delivery rider (helmet, jacket, thermal box). Use pose: 'ride' on a scooter. Presets: RIDERS. */
export function rider(i = 0, o = {}) { const n = RIDERS.length; return person({ ...RIDERS[((Math.round(i) % n) + n) % n], ...o }); }
export const SKIN_TONES = SKIN;

/**
 * Smooth 60fps procedural joint animator for Shah, Aisyah, customers, and riders.
 * Works directly on `personGroup.userData.joints` without rebuilding geometry.
 *
 * Sign convention (character faces +Z, +X = left, -X = right, XYZ Euler):
 *   shoulderR.rotation.z > 0 swings RIGHT arm INWARD (+X); < 0 swings OUTWARD (-X).
 *   shoulderL.rotation.z < 0 swings LEFT arm INWARD (-X);  > 0 swings OUTWARD (+X).
 */
export function animatePerson(personGroup, mode, t, dt = 0.016, opts = {}) {
  const J = personGroup?.userData?.joints;
  if (!J) return;
  const k = Math.min(1, dt * 10);
  const lerp = (a, b, f) => a + (b - a) * f;
  const setRot = (node, rx, ry, rz) => {
    if (!node) return;
    node.rotation.x = lerp(node.rotation.x, rx, k);
    node.rotation.y = lerp(node.rotation.y, ry, k);
    node.rotation.z = lerp(node.rotation.z, rz, k);
  };

  const meta = personGroup.userData.person || {};
  const isSkirt = meta.skirtLike ?? (meta.sex === 'f');
  const hurry = opts.hurry ? 1.32 : 1;
  const speedScale = opts.speedScale || 1;
  const phase = t * 5.6 * hurry * speedScale + (opts.phaseOffset || 0);
  const breath = Math.sin(t * 2.1 + (opts.phaseOffset || 0));

  // Target angles (radians)
  let bodyY = 0;
  let spineX = 0.02 + breath * 0.012, spineY = 0, spineZ = 0;
  let headX = 0.04, headY = Math.sin(t * 0.7 + (opts.phaseOffset || 0)) * 0.14;
  let shRX = 0.05, shRY = 0, shRZ = -0.1, elRX = -0.14;
  let shLX = 0.05, shLY = 0, shLZ = 0.1, elLX = -0.14;
  let hipRX = 0, kneeRX = 0, hipLX = 0, kneeLX = 0;

  if (mode === 'walk') {
    const stride = isSkirt ? 0.28 : 0.44;
    const s = Math.sin(phase);
    bodyY = Math.abs(Math.cos(phase)) * 0.028;
    spineX = 0.055;
    spineY = -s * 0.07;
    headY = Math.sin(t * 0.9 + (opts.phaseOffset || 0)) * 0.08;
    hipRX = -s * stride;
    hipLX = s * stride;
    kneeRX = Math.max(0, s) * (isSkirt ? 0.35 : 0.62);
    kneeLX = Math.max(0, -s) * (isSkirt ? 0.35 : 0.62);
    if (opts.carrying === 'box' || opts.carrying === 'bouquet') {
      shRX = -0.58 + Math.sin(phase * 2) * 0.03; shRZ = 0.11; elRX = -0.78;
      shLX = -0.58 + Math.sin(phase * 2) * 0.03; shLZ = -0.11; elLX = -0.78;
    } else if (opts.carrying === 'bag') {
      // Right hand carries gift bag naturally at side; left arm swings freely
      shRX = 0.08 + s * 0.12; shRZ = -0.14; elRX = -0.22;
      shLX = -s * 0.42; shLZ = 0.09; elLX = -0.22 - Math.max(0, s) * 0.25;
    } else {
      shRX = s * 0.42; shRZ = -0.09; elRX = -0.22 - Math.max(0, -s) * 0.25;
      shLX = -s * 0.42; shLZ = 0.09; elLX = -0.22 - Math.max(0, s) * 0.25;
    }
  } else if (mode === 'browse') {
    // Leaning subtly to admire bouquets, gentle scanning glance & pensive hand gesture
    const scan = Math.sin(t * 0.85 + (opts.phaseOffset || 0));
    spineX = 0.075 + breath * 0.012;
    spineY = scan * 0.08;
    spineZ = Math.sin(t * 0.55 + (opts.phaseOffset || 0)) * 0.02;
    headX = 0.14;
    headY = scan * 0.28;
    shRX = -0.56 + Math.sin(t * 1.4 + (opts.phaseOffset || 0)) * 0.07;
    shRZ = 0.13;
    elRX = -0.96 + Math.cos(t * 1.2 + (opts.phaseOffset || 0)) * 0.08;
    shLX = opts.carrying === 'bag' ? 0.06 : 0.04;
    shLZ = 0.11;
    elLX = -0.2;
  } else if (mode === 'photo') {
    // Raising smartphone with both hands centered in front of chest/eyes
    const aim = Math.sin(t * 1.2 + (opts.phaseOffset || 0));
    spineX = 0.03 + breath * 0.01;
    spineY = aim * 0.05;
    headX = -0.06;
    headY = aim * 0.1;
    shRX = -1.16 + aim * 0.04; shRY = 0.18; shRZ = 0.18; elRX = -0.92;
    shLX = -1.12 - aim * 0.03; shLY = -0.18; shLZ = -0.18; elLX = -0.96;
  } else if (mode === 'pose') {
    // Playful photo pose at the Flower Wall (gentle lean, smiling tilt, right hand raised outward)
    const sway = Math.sin(t * 1.3 + (opts.phaseOffset || 0));
    spineX = -0.02 + breath * 0.01;
    spineY = 0.14 + sway * 0.04;
    spineZ = 0.055;
    headX = -0.04;
    headY = -0.1 + sway * 0.06;
    shRX = -1.15 + sway * 0.05; shRY = -0.12; shRZ = -0.28; elRX = -1.18;
    shLX = -0.16; shLZ = 0.24; elLX = -0.62;
  } else if (mode === 'sit' || mode === 'sit_phone') {
    const pk = meta.k ?? 1;
    const hipY = meta.hipY ?? 0.88 * pk;
    const seatH = opts.seatH ?? 0.43;
    bodyY = seatH + 0.088 * pk - hipY;
    hipRX = -1.48;
    hipLX = -1.48;
    kneeRX = 1.44;
    kneeLX = 1.44;
    spineX = -0.04 + breath * 0.012;
    if (mode === 'sit_phone') {
      headX = 0.30;
      headY = Math.sin(t * 0.6 + (opts.phaseOffset || 0)) * 0.07;
      shRX = -0.46 + Math.sin(t * 1.8) * 0.02; shRY = 0.44; shRZ = 0.20; elRX = -1.32;
      shLX = -0.34; shLY = -0.26; shLZ = -0.14; elLX = -1.02;
    } else {
      headX = 0.04;
      headY = Math.sin(t * 0.55 + (opts.phaseOffset || 0)) * 0.24;
      shRX = -0.24; shRZ = 0.06; elRX = -0.72;
      shLX = -0.24; shLZ = -0.06; elLX = -0.72;
    }
  } else if (mode === 'work') {
    const w1 = Math.sin(t * 5.2), w2 = Math.cos(t * 3.8);
    spineX = 0.10 + breath * 0.015;
    headX = 0.28; headY = w2 * 0.12;
    shRX = -0.62 + w1 * 0.08; shRZ = 0.14 + w2 * 0.04; elRX = -0.82 + w2 * 0.10;
    shLX = -0.60 - w2 * 0.07; shLZ = -0.14 - w1 * 0.04; elLX = -0.84 - w1 * 0.10;
  } else if (mode === 'wrap') {
    const w1 = Math.sin(t * 4.4), w2 = Math.cos(t * 4.4);
    spineX = 0.08 + breath * 0.015;
    headX = 0.22; headY = w1 * 0.1;
    shRX = -0.74 + w2 * 0.08; shRZ = 0.18 + w1 * 0.06; elRX = -0.92 + w1 * 0.12;
    shLX = -0.74 - w2 * 0.08; shLZ = -0.18 - w1 * 0.06; elLX = -0.92 - w1 * 0.12;
  } else if (mode === 'counter') {
    const tap = Math.sin(t * 6.5);
    spineX = 0.05; headX = 0.18; headY = Math.sin(t * 1.1) * 0.16;
    shRX = -0.62 + tap * 0.04; shRZ = 0.10; elRX = -0.84 + tap * 0.06;
    shLX = -0.46; shLZ = -0.08; elLX = -0.68;
  } else if (mode === 'handover') {
    spineX = 0.08; headX = 0.06; headY = 0;
    shRX = -0.92; shRZ = 0.08; elRX = -0.34;
    shLX = -0.86; shLZ = -0.08; elLX = -0.36;
  } else if (mode === 'wave') {
    const wv = Math.sin(t * 9.5);
    spineX = 0.01; headX = -0.04; headY = -0.08;
    shRX = -2.35; shRZ = -0.38 + wv * 0.22; elRX = -0.38 + wv * 0.18;
    shLX = 0.06; shLZ = 0.12; elLX = -0.18;
  } else if (mode === 'celebrate') {
    const hop = Math.abs(Math.sin(t * 6.5));
    bodyY = hop * 0.08;
    spineX = -0.04; headX = -0.1; headY = Math.sin(t * 4) * 0.12;
    shRX = -2.45; shRZ = -0.35 + Math.sin(t * 10) * 0.18; elRX = -0.25;
    shLX = -2.45; shLZ = 0.35 - Math.sin(t * 10) * 0.18; elLX = -0.25;
  } else if (mode === 'carry') {
    spineX = 0.03; headX = 0.08;
    shRX = -0.62; shRZ = 0.12; elRX = -0.84;
    shLX = -0.62; shLZ = -0.12; elLX = -0.84;
  } else if (mode === 'water') {
    // Gently leaning forward & pouring brass watering can onto indoor plants
    const pour = Math.sin(t * 2.2 + (opts.phaseOffset || 0));
    spineX = 0.11 + breath * 0.015;
    spineY = Math.sin(t * 0.9 + (opts.phaseOffset || 0)) * 0.06;
    headX = 0.24;
    headY = Math.sin(t * 0.8 + (opts.phaseOffset || 0)) * 0.1;
    shRX = -0.78 + pour * 0.12; shRY = 0.14; shRZ = 0.12; elRX = -0.62 + pour * 0.16;
    shLX = 0.08; shLZ = 0.14; elLX = -0.34;
  } else if (mode === 'tidy') {
    // Softly fluffing bouquet petals or aligning kit boxes on display shelves
    const s1 = Math.sin(t * 2.8 + (opts.phaseOffset || 0));
    const s2 = Math.cos(t * 2.1 + (opts.phaseOffset || 0));
    spineX = 0.06 + breath * 0.012;
    spineY = s2 * 0.08;
    headX = 0.14; headY = s1 * 0.14;
    shRX = -0.68 + s1 * 0.14; shRY = 0.12; shRZ = 0.14; elRX = -0.88 + s2 * 0.16;
    shLX = -0.58 - s2 * 0.12; shLY = -0.10; shLZ = -0.14; elLX = -0.82 - s1 * 0.14;
  } else if (mode === 'tea' || mode === 'tea_sit') {
    // Cozy boutique tea break: relaxed chat + periodic warm sip from ceramic mug
    const phaseT = t * 0.85 + (opts.phaseOffset || 0);
    const sip = Math.pow(Math.max(0, Math.sin(phaseT)), 4);
    const chat = Math.sin(t * 1.45 + (opts.phaseOffset || 0));
    if (mode === 'tea_sit') {
      const pk = meta.k ?? 1;
      const hipY = meta.hipY ?? 0.88 * pk;
      const seatH = opts.seatH ?? 0.43;
      bodyY = seatH + 0.088 * pk - hipY;
      hipRX = -1.48; hipLX = -1.48;
      kneeRX = 1.44; kneeLX = 1.44;
      spineX = -0.03 + breath * 0.012;
      shLX = -0.26; shLZ = -0.08; elLX = -0.78;
    } else {
      spineX = 0.02 + breath * 0.012;
      spineZ = Math.sin(t * 0.7 + (opts.phaseOffset || 0)) * 0.02;
      shLX = -0.14; shLZ = -0.06; elLX = -0.55;
    }
    headX = 0.04 - sip * 0.08;
    headY = chat * 0.14 * (1 - sip * 0.7);
    shRX = -0.42 - sip * 0.46;
    shRY = 0.28 + sip * 0.20;
    shRZ = 0.18 + sip * 0.1;
    elRX = -1.26 - sip * 0.34;
  } else {
    // Cohesive living idle (gentle weight shift + natural head glances)
    spineZ = Math.sin(t * 0.9 + (opts.phaseOffset || 0)) * 0.022;
    shRX = 0.04 + breath * 0.02; elRX = -0.18;
    shLX = 0.04 - breath * 0.02; elLX = -0.18;
  }

  // Keep hijab-wearing characters' chin cleanly above their static chest drape
  if (meta.hasHijab && headX > 0.14) {
    spineX += (headX - 0.14) * 0.24;
    headX = 0.14;
  }

  // Holding rain umbrella upright in left hand while walking/standing outdoors
  if (opts.umbrella && mode !== 'sit' && mode !== 'sit_phone' && mode !== 'tea_sit') {
    shLX = -0.52;
    shLY = 0.04;
    shLZ = 0.08;
    elLX = -1.12;
  }

  if (personGroup.userData.phoneProp) {
    personGroup.userData.phoneProp.visible = mode === 'photo' || mode === 'sit_phone';
  }
  if (personGroup.userData.contactShadow) {
    personGroup.userData.contactShadow.visible = mode !== 'sit' && mode !== 'sit_phone' && mode !== 'tea_sit';
  }

  if (J.body) J.body.position.y = lerp(J.body.position.y, bodyY, k);
  setRot(J.spine, spineX, spineY, spineZ);
  setRot(J.head, headX, headY, 0);
  setRot(J.shoulderR, shRX, shRY, shRZ);
  setRot(J.elbowR, elRX, 0, 0);
  setRot(J.shoulderL, shLX, shLY, shLZ);
  setRot(J.elbowL, elLX, 0, 0);
  setRot(J.hipR, hipRX, 0, 0);
  setRot(J.kneeR, kneeRX, 0, 0);
  setRot(J.hipL, hipLX, 0, 0);
  setRot(J.kneeL, kneeLX, 0, 0);
}

export function resetCaches() {
  _m.clear();
  _g.clear();
  _t.clear();
  _tags.length = 0;
  _tagHook = false;
  _showInteriorTags = true;
  RH.resetRealHeadCaches();
}
