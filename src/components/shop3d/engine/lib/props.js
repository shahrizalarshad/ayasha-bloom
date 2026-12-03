// lib/props.js — interior furniture, fixtures, signage, decor, light fittings, indoor plants (true scale, metres).
// Imports ONLY from ./core.js. Reference for world builders: lib/API-props.md
import { Reflector } from 'three/addons/objects/Reflector.js';
import { THREE, RoundedBoxGeometry, PLUM, PLUM_DARK, PETAL, BLUSH, GOLD, CREAM, INK, FONT_SERIF, FONT_SANS, ASSETS, mat, mesh, root, canvasTex, texMat, imgTex, panel, rnd, shade } from './core.js';

// =====================================================================================================================
// shared caches + small helpers (nothing is created at import time)
// =====================================================================================================================
const GEO = new Map(), MAT = new Map(), TEX = new Map();
const PI = Math.PI, f4 = (n) => Math.round(n * 1e4) / 1e4;
const memo = (map, k, make) => { let v = map.get(k); if (v === undefined) { v = make(); map.set(k, v); } return v; };
const gBox = (w, h, d, r = 0) => { r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); r = r > .0008 ? f4(r) : 0;
  return memo(GEO, `b${f4(w)},${f4(h)},${f4(d)},${r}`, () => (r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d))); };
const gCyl = (rt, rb, h, seg = 20, open = false) => memo(GEO, `c${f4(rt)},${f4(rb)},${f4(h)},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
const gSph = (r, seg = 16) => memo(GEO, `s${f4(r)},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * .75)));
const gPlane = (w, h) => memo(GEO, `p${f4(w)},${f4(h)}`, () => new THREE.PlaneGeometry(w, h));
/** cached plain material */
const M = (color, rough = .75, metal = 0, extra) => memo(MAT, `m${color}|${rough}|${metal}|${extra ? JSON.stringify(extra) : ''}`, () => mat(color, { roughness: rough, metalness: metal, ...extra }));
/** cached emissive material (lamps, LEDs) */
const E = (color, i = 2, base = '#ffffff') => memo(MAT, `e${color}|${i}|${base}`, () => new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: i, roughness: .5 }));
const metalM = (c = '#1f1f22', rough = .4) => M(c, rough, .85);
const BRASS = '#c9a24b', STEEL = '#c9c9cd', BLACK = '#1d1d20', WHITE = '#f3efe8', OAK = '#c9a27a', WALNUT = '#7a5234';
/** named default colours used by the builders (pass any css colour instead) */
export const COLORS = { OAK, WALNUT, BRASS, STEEL, BLACK, WHITE };
/** relative luminance 0–1 of a css colour */
const lum = (hex) => { const c = new THREE.Color(hex); return .2126 * c.r + .7152 * c.g + .0722 * c.b; };
/** true when cream lettering reads on this colour (plum, walnut, charcoal …); oak, brass, steel, white count as light */
const isDark = (hex) => lum(hex) < .27;

function woodTex(c, vert) {
  return memo(TEX, `wood${c}${vert ? 1 : 0}`, () => {
    const t = canvasTex(512, 512, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) { const y = rnd() * h, a = (rnd() - .5) * 12; g.strokeStyle = `rgba(${rnd() > .5 ? '70,38,14' : '255,238,212'},${.04 + rnd() * .1})`; g.lineWidth = .6 + rnd() * 2.4;
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + a, w * .7, y - a, w, y + (rnd() - .5) * 8); g.stroke(); } });
    if (vert) { t.center.set(.5, .5); t.rotation = PI / 2; } return t; });
}
/** wood material from a colour (grain along x, or along y with vert = true); a THREE.Material passes through */
const wood = (c = OAK, vert = false, rough = .55) => (c && c.isMaterial ? c : memo(MAT, `wood${c}${vert}${rough}`, () => texMat(woodTex(c, vert), { roughness: rough })));
function weaveTex() { return memo(TEX, 'weave', () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const v = 205 + Math.floor(rnd() * 50); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, ((x + y) / 4) % 2 ? 4 : 3, ((x + y) / 4) % 2 ? 3 : 4); } }, [5, 5])); }
/** upholstery / cloth material */
const fabric = (c = '#b9a89a', extra) => (c && c.isMaterial ? c : memo(MAT, `fab${c}${extra ? JSON.stringify(extra) : ''}`, () => new THREE.MeshStandardMaterial({ color: c, map: weaveTex(), roughness: .95, ...extra })));
const glassM = (op = .2, c = '#dcecec') => memo(MAT, `glass${op}${c}`, () => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: op, roughness: .04, metalness: .1, depthWrite: false, envMapIntensity: 1.6 }));
const anyMat = (v, rough = .6, metal = 0) => (v && v.isMaterial ? v : M(v, rough, metal));

const B = (w, h, d, m, x, y, z, p, r = 0) => mesh(gBox(w, h, d, r), m, x, y, z, p);
const C = (rt, rb, h, m, x, y, z, p, seg = 20) => mesh(gCyl(rt, rb, h, seg), m, x, y, z, p);
const Cx = (r, len, m, x, y, z, p, seg = 16) => { const c = mesh(gCyl(r, r, len, seg), m, x, y, z, p); c.rotation.z = PI / 2; return c; };
const Cz = (r, len, m, x, y, z, p, seg = 16) => { const c = mesh(gCyl(r, r, len, seg), m, x, y, z, p); c.rotation.x = PI / 2; return c; };
const S = (r, m, x, y, z, p, seg = 16) => mesh(gSph(r, seg), m, x, y, z, p);
const ns = (m) => { m.castShadow = false; return m; };
const sub = (p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); p.add(g); return g; };
const _up = new THREE.Vector3(0, 1, 0);
/** thin cylinder between two points */
function rod(a, b, r, m, p, seg = 8) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
  const c = mesh(gCyl(r, r, f4(len), seg), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, p);
  c.quaternion.setFromUnitVectors(_up, vb.sub(va).normalize()); return c;
}
/** surface of revolution from [[radius, y], …] */
function lathe(pts, m, x, y, z, p, seg = 28) {
  const geo = memo(GEO, 'l' + seg + JSON.stringify(pts), () => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(Math.max(q[0], 0.0001), q[1])), seg));
  return mesh(geo, m, x, y, z, p);
}
/** flat textured plane facing +z (o: ry, rx, rough, glow, alpha, basic, noShadow) */
function face(tex, w, h, x, y, z, p, o = {}) {
  const m = memo(MAT, `f${tex.uuid}|${o.rough ?? .6}|${o.glow || 0}|${o.alpha || 0}|${o.basic ? 1 : 0}|${o.tint || ''}`, () => {
    if (o.basic) return new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false, color: o.tint || '#fff' });
    const mm = new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? .6, color: o.tint || '#fff' });
    if (o.alpha) { mm.alphaTest = o.alpha; }
    if (o.glow) { mm.emissive = new THREE.Color('#fff'); mm.emissiveMap = tex; mm.emissiveIntensity = o.glow; }
    return mm; });
  const f = mesh(gPlane(w, h), m, x, y, z, p); if (o.ry) f.rotation.y = o.ry; if (o.rx) f.rotation.x = o.rx; f.castShadow = false; return f;
}
const done = (g, w, h, d, anchors = {}) => { g.userData.size = { w: f4(w), h: f4(h), d: f4(d) }; g.userData.anchors = anchors; return g; };
const _bb = new THREE.Box3(), _m4 = new THREE.Matrix4();
/** bounding box of everything inside group g, in g's LOCAL coordinates */
function localBox(g) { const out = new THREE.Box3(); g.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  g.traverse(c => { if (!c.isMesh) return; if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); out.union(_bb.copy(c.geometry.boundingBox).applyMatrix4(_m4.multiplyMatrices(inv, c.matrixWorld))); }); return out; }
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function addLight(g, o, x, y, z, color, def = 8) {
  if (!o.light) return null;
  const L = new THREE.PointLight(color, o.intensity ?? def, o.range ?? 9, 2); L.position.set(x, y, z); L.castShadow = false; g.add(L); g.userData.light = L; return L;
}
/** the wordmark PNGs are 1800 × 400 with the artwork only in the left part: crop to the artwork (aspect WMA) */
const WMC = [28, 28, 1036, 344], WMA = WMC[2] / WMC[3];
const drawWordmark = (g, img, x, y, hgt) => { if (!img) return; const k = img.width / 1800; g.drawImage(img, WMC[0] * k, WMC[1] * k, WMC[2] * k, WMC[3] * k, x, y, hgt * WMA, hgt); };
const logoTex = (name) => memo(TEX, 'logo' + name, () => (/wordmark/.test(name) ? canvasTex(WMC[2], WMC[3], (g, w, h) => { g.clearRect(0, 0, w, h); drawWordmark(g, ASSETS[name], 0, 0, h); }) : imgTex(ASSETS[name])));
const WARM = '#ffd9a8';

// =====================================================================================================================
// SERVICE AND ORDER FLOW
// =====================================================================================================================
function posTex() { return memo(TEX, 'pos', () => canvasTex(512, 320, (g, w, h) => {
  g.fillStyle = '#fbf7f2'; g.fillRect(0, 0, w, h); g.fillStyle = PLUM; g.fillRect(0, 0, w, 44);
  g.fillStyle = CREAM; g.font = `600 24px ${FONT_SANS}`; g.textBaseline = 'middle'; g.fillText('Ayasha Blooms · POS', 14, 23);
  const cols = [BLUSH, '#ffe9b8', '#d9ecd8', '#dce8f6', '#f1dcea', '#f6e3d2'];
  for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; rr(g, 12 + (i % 3) * 104, 56 + Math.floor(i / 3) * 104, 94, 94, 10); g.fill(); g.fillStyle = PLUM; g.beginPath(); g.arc(59 + (i % 3) * 104, 96 + Math.floor(i / 3) * 104, 20, 0, 7); g.fill(); }
  g.fillStyle = '#efe8df'; g.fillRect(330, 44, 182, 276); g.fillStyle = INK; g.font = `600 18px ${FONT_SANS}`; g.fillText('LIVE QUEUE', 342, 68);
  g.font = `500 15px ${FONT_SANS}`; ['Brick Bouquet  1', 'Greeting Card  1', 'Gift Bag       1'].forEach((t, i) => g.fillText(t, 342, 100 + i * 26));
  g.font = `700 20px ${FONT_SANS}`; g.fillText('AYASHA POS', 342, 214); g.fillStyle = '#3c9463'; rr(g, 340, 250, 162, 52, 10); g.fill(); g.fillStyle = '#fff'; g.font = `700 22px ${FONT_SANS}`; g.fillText('READY', 382, 277);
})); }
function terminalTex() { return memo(TEX, 'term', () => canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#26262a'; g.fillRect(0, 0, w, h); g.fillStyle = '#bfe3d4'; rr(g, 14, 14, 100, 78, 6); g.fill();
  g.fillStyle = '#1d1d20'; g.font = '700 20px sans-serif'; g.fillText('RM129.00', 18, 60);
  for (let i = 0; i < 12; i++) { g.fillStyle = i === 11 ? '#3c9463' : i === 9 ? '#c0443c' : '#4a4a50'; rr(g, 16 + (i % 3) * 34, 108 + Math.floor(i / 3) * 34, 28, 26, 5); g.fill(); } })); }

/** Cashier + pickup counter. Faces +z (public side). */
export function counter(o = {}) {
  const { w = 2.4, d = .7, h = 1.05, front = PLUM, top = OAK, logo = true, sign = true, pos = true, signText = 'PICK UP HERE', signSub = 'ORDERS', trim = BRASS, drawers = true } = o;
  const g = root(o), fm = M(front, .55), tm = wood(top), darkM = M('#2a2326', .6), inM = M(shade(front, -.1), .7), tr = metalM(trim, .35);
  const cw = w - .04, bh = h - .14, by = .1 + bh / 2, zf = d / 2 - .05, zb = -d / 2 + .02, sd = zf - zb, zc = (zf + zb) / 2;
  B(cw - .04, .1, sd - .1, darkM, 0, .05, zc - .02, g);                               // recessed kick plate
  B(cw, bh, .04, fm, 0, by, zf - .02, g);                                             // front panel
  for (const sx of [-1, 1]) B(.04, bh, sd - .04, fm, sx * (cw / 2 - .02), by, zc - .02, g);   // sides
  B(cw - .08, .03, sd - .04, inM, 0, .115, zc - .02, g);                              // bottom shelf
  B(cw - .08, .025, sd - .1, inM, 0, .1 + bh * .52, zc + .01, g);                     // mid shelf (worker side is open)
  B(.03, bh, sd - .06, inM, 0, by, zc - .01, g);                                      // centre divider
  // raised front panels: a wide centre panel for the logo and equal side panels
  const lw = logo ? Math.min(1.25, cw * .5) : 0, side = (cw - lw) / 2, k = Math.max(1, Math.round(side / .55)), pw = side / k, ph = bh - .16, pm = M(shade(front, .035), .5);
  const pan = (x, ww) => B(ww - .07, ph, .014, pm, x, by - .005, zf + .005, g, .006);
  if (lw) pan(0, lw + .0); for (let i = 0; i < k; i++) for (const sx of [-1, 1]) pan(sx * (lw / 2 + pw * (i + .5)), pw);
  if (!lw && k === 0) pan(0, cw);
  if (logo) { const lt = logoTex(isDark(front) ? 'wordmarkLight' : 'wordmark'), ww = (lw - .07) * .6; face(lt, ww, ww / WMA, 0, by + .01, zf + .0135, g, { alpha: .4, rough: .45 }); }
  B(cw, .012, .012, tr, 0, h - .052, zf + .004, g);                                   // trim line under the worktop
  B(w, .04, d, tm, 0, h - .02, 0, g, .008);                                           // worktop with overhang
  if (drawers) {                                                                        // worker side: drawer stack in the left bay, cash drawer under the POS
    const bw = cw / 2 - .075, dx = -(cw / 4 - .0025), n = 3, dh = (bh - .05) / n, hm = metalM(trim, .35);
    for (let i = 0; i < n; i++) { const y = .125 + dh * (i + .5); B(bw, dh - .012, .018, fm, dx, y, zb + .009, g, .004); B(bw * .32, .012, .012, hm, dx, y + dh * .22, zb - .016, g, .004); for (const sx of [-1, 1]) B(.012, .012, .02, hm, dx + sx * bw * .14, y + dh * .22, zb - .006, g); }
    const cx = Math.min(w * .2, cw / 2 - .3); B(.42, .1, Math.min(.42, sd - .08), M('#2a2a2e', .45, .4), cx, h - .04 - .052, zb + .02 + Math.min(.42, sd - .08) / 2, g, .006); ns(B(.3, .012, .004, M('#111114', .5), cx, h - .04 - .035, zb + .017, g));
  }
  if (pos) {
    const px = w * .2, pz = -.06, pl = M('#222226', .45);
    B(.2, .014, .17, pl, px, h + .007, pz, g, .005); rod([px, h + .01, pz], [px, h + .2, pz + .03], .014, pl, g);
    const sg = sub(sub(g, px, h + .27, pz + .03, 0, PI), 0, 0, 0, -.28);            // screen faces the worker (−z), tilted up
    B(.37, .245, .022, pl, 0, 0, 0, sg, .008); face(posTex(), .34, .2125, 0, 0, .0115, sg, { glow: .75, rough: .3 });
    const tg = sub(g, px - .36, h + .028, d / 2 - .2, .28);                           // card terminal, faces the customer
    B(.082, .035, .17, pl, 0, 0, 0, tg, .01); face(terminalTex(), .07, .15, 0, .0182, 0, tg, { rx: -PI / 2, glow: .25 });
    B(.15, .12, .2, pl, px + .36, h + .06, -.08, g, .018);                            // receipt printer
    const pp = B(.076, .085, .001, M('#fbfbf8', .9), px + .36, h + .15, -.03, g); pp.rotation.x = -.5; ns(pp);
  }
  if (sign) {
    const sx = -w * .27, sz = d / 2 - .14, st = signCanvas(signText, signSub, { w: .4, h: .17, bg: CREAM, color: PLUM, accent: GOLD });
    B(.36, .014, .08, tr, sx, h + .007, sz, g, .004);
    panel(st, .4, .17, { parent: g, x: sx, y: h + .014 + .083, z: sz - .012, rx: -.2, depth: .008, edge: BRASS });
  }
  return done(g, w, h + (pos ? .4 : 0), d, { worker: { x: w * .08, z: -d / 2 - .38, ry: 0 }, customer: { x: -w * .18, z: d / 2 + .55, ry: PI }, top: h, pickup: [f4(-w * .27), h, -.06], handover: [f4(-.035 * w - .115), h, .1] });
}

/** texture for a station / direction sign: big Malay word, small English line, thin accent frame */
function signCanvas(text, subText, { w, h, bg = PLUM, color = CREAM, accent = GOLD, serif = false }) {
  if (accent === GOLD && !isDark(bg)) accent = '#8f6410';   // gold is unreadable on a light board
  const px = 1024, py = Math.max(96, Math.round(1024 * h / w));
  return memo(TEX, `sign${text}|${subText}|${px}x${py}|${bg}|${color}|${accent}|${serif}`, () => canvasTex(px, py, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, px, py);
    const mgn = py * .075; g.strokeStyle = accent; g.lineWidth = Math.max(3, py * .014); rr(g, mgn, mgn, px - 2 * mgn, py - 2 * mgn, py * .07); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = py * (subText ? .4 : .46); const fam = serif ? FONT_SERIF : FONT_SANS, sp = serif ? 0 : fs * .06;
    const fit = (t, size, weight, spacing, maxW) => { let s = size; for (let i = 0; i < 20; i++) { g.font = `${weight} ${s}px ${fam}`; try { g.letterSpacing = `${spacing * s / size}px`; } catch (e) {} if (g.measureText(t).width <= maxW) break; s *= .93; } return s; };
    fs = fit(text, fs, 600, sp, px * .8); g.fillStyle = color; g.fillText(text, px / 2 + sp / 2, subText ? py * .4 : py * .52);
    if (subText) { const ss = py * .175; fit(subText, ss, 600, ss * .16, px * .8); g.fillStyle = accent; g.fillText(subText, px / 2 + ss * .08, py * .745); }
    try { g.letterSpacing = '0px'; } catch (e) {}
  }));
}

/** Brand-style sign hung from the ceiling on two rods or chains. ORIGIN = ceiling attachment point (centre); hangs down. */
export function hangingSign(o = {}) {
  const { text = 'COUNTER', sub: subText = 'Pay & collect', w = 1.4, h = .42, drop = .6, bg = PLUM, color = CREAM, accent = GOLD, hang = 'rod', twoSided = true, metal = BRASS, serif = false } = o;
  const g = root(o), mm = metalM(metal, .35), tex = signCanvas(text, subText, { w, h, bg, color, accent, serif }), yc = -drop - h / 2;
  panel(tex, w, h, { parent: g, y: yc, depth: .04, edge: shade(bg, -.1), rough: .5 });
  if (twoSided) face(tex, w, h, 0, yc, -.0205, g, { ry: PI, rough: .5 });
  for (const sx of [-1, 1]) { const x = sx * (w / 2 - Math.min(.18, w * .15));
    C(.028, .028, .012, mm, x, -.006, 0, g, 16); B(.012, .03, .03, mm, x, -drop + .012, 0, g);
    if (hang === 'chain') { const n = Math.max(2, Math.round(drop / .035)); for (let i = 0; i < n; i++) { const l = B(.004, .034, .016, mm, x, -.012 - (i + .5) * (drop - .012) / n, 0, g, .002); l.rotation.y = (i % 2) * PI / 2; ns(l); } }
    else rod([x, -.01, 0], [x, -drop, 0], .006, mm, g); }
  return done(g, w, drop + h, .04, { board: [0, yc, 0], bottom: -drop - h });
}

/** Same sign style, flat on a wall. ORIGIN = centre of the sign on the wall surface (back at z = 0). */
export function wallSign(o = {}) {
  const { text = 'READY', sub: subText = 'Ready for pickup', w = 1.2, h = .36, bg = PLUM, color = CREAM, accent = GOLD, serif = false, glow = 0 } = o;
  const g = root(o), tex = signCanvas(text, subText, { w, h, bg, color, accent, serif }), mm = metalM(BRASS, .3);
  panel(tex, w, h, { parent: g, z: .022, depth: .02, edge: shade(bg, -.1), rough: .5, glow });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { Cz(.011, .034, mm, sx * (w / 2 - .04), sy * (h / 2 - .04), .017, g, 10); }
  return done(g, w, h, .034, {});
}

function aFrameTex(lines, subText, bg) {
  return memo(TEX, `af${lines.join('|')}${subText}${bg}`, () => canvasTex(600, 900, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; rr(g, 22, 22, w - 44, h - 44, 18); g.stroke();
    const dark = isDark(bg), img = dark ? ASSETS.wordmarkLight : ASSETS.wordmark; if (img) { const ih = 124; drawWordmark(g, img, (w - ih * WMA) / 2, 62, ih); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = dark ? CREAM : PLUM;
    let fs = 170; g.font = `700 ${fs}px ${FONT_SANS}`; while (g.measureText(lines[0]).width > w * .8) { fs *= .93; g.font = `700 ${fs}px ${FONT_SANS}`; } g.fillText(lines[0], w / 2, 380);
    if (lines[1]) { g.fillStyle = dark ? GOLD : '#8f6410'; let f2 = 110; g.font = `600 ${f2}px ${FONT_SANS}`; while (g.measureText(lines[1]).width > w * .7) { f2 *= .93; g.font = `600 ${f2}px ${FONT_SANS}`; } g.fillText(lines[1], w / 2, 540); }
    g.fillStyle = dark ? BLUSH : PLUM_DARK; g.fillRect(w * .3, 640, w * .4, 4);
    g.font = `italic 600 54px ${FONT_SERIF}`; g.fillStyle = dark ? CREAM : INK; const ss = (subText || '').split('\n'); ss.forEach((t, i) => g.fillText(t, w / 2, 715 + i * 66));
  }));
}
/** Pavement A-frame board with the brand logo on both faces. Text 'COME IN · WE\'RE OPEN' is split at '·' into two lines. */
export function aFrameSign(o = {}) {
  const { text = "COME IN · WE'RE OPEN", sub: subText = 'Brick bouquets\nBuilt to last', w = .6, h = 1.0, bg = PLUM, frame = WALNUT } = o;
  const g = root(o), a = .2, L = h / Math.cos(a), wm = wood(frame, true), tex = aFrameTex(text.split('·').map(t => t.trim()), subText, bg);
  const panels = [];
  for (const s of [1, -1]) {
    const hg = sub(g, 0, h - .01, 0, -s * a), fg = sub(hg, 0, 0, s * .012, 0, s > 0 ? 0 : PI);
    for (const sx of [-1, 1]) B(.04, L, .022, wm, sx * (w / 2 - .02), -L / 2, 0, fg, .004);
    const phh = L * .72; B(w - .08, .04, .022, wm, 0, -.03, 0, fg, .004); B(w - .08, .04, .022, wm, 0, -.07 - phh, 0, fg, .004);
    panels.push(panel(tex, w - .08, phh, { parent: fg, y: -.05 - phh / 2, z: .0, depth: .014, edge: '#2b2226', rough: .7 }));
  }
  Cx(.008, w - .02, metalM(STEEL, .4), 0, h - .005, 0, g, 8);
  const zf = Math.tan(a) * h * .7; for (const sx of [-1, 1]) rod([sx * (w / 2 - .02), h * .3, zf * .95], [sx * (w / 2 - .02), h * .3, -zf * .95], .003, metalM(STEEL, .4), g, 5);
  g.userData.panels = panels;
  return done(g, w, h, 2 * Math.tan(a) * h + .03, {});
}
export function updateAFrameSign(aFrameGroup, isClosed, reason) {
  if (!aFrameGroup?.userData?.panels) return;
  const lines = isClosed ? ['CLOSED', 'TODAY'] : ['COME IN', "WE'RE OPEN"];
  const subText = isClosed ? (reason ? `${reason.slice(0, 24)}\nSee you soon` : 'Taking a short break\nSee you soon') : 'Brick bouquets\nBuilt to last';
  const bg = isClosed ? '#3a2430' : PLUM;
  const tex = aFrameTex(lines, subText, bg);
  for (const p of aFrameGroup.userData.panels) {
    if (p?.userData?.faceMat) {
      p.userData.faceMat.map = tex;
      p.userData.faceMat.needsUpdate = true;
    }
  }
}

// ---- live order data shared by the board and the counter TV screen (aligned with real DB order_status) ----
const FLOW = [
  ['NEW', '1', '#3f78b5'],
  ['CONFIRMED', '2', '#881d4e'],
  ['ASSEMBLY', '3', '#d9862b'],
  ['READY', '4', '#2e8b57'],
  ['DONE', '5', '#6e656b'],
];
const NAMES = ['Farah', 'Hafiz', 'Mei Ling', 'Siti', 'Arjun', 'Nurul', 'Daniel', 'Aina'];
const ITEMS = ['Thumbelina', 'Wild Flower', 'Rose Bouquet', 'Pink Bouquet', 'Petite Box', 'Flower Box'];
export function demoOrders() {
  return [];
}
function drawBoardCanvas(g, Wp, Hp, orders) {
  g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, Wp, Hp);
  const th = Hp * .125; g.fillStyle = PLUM; g.fillRect(0, 0, Wp, th);
  if (ASSETS.wordmarkLight) { const ih = th * .72; drawWordmark(g, ASSETS.wordmarkLight, th * .22, (th - ih) / 2, ih); }
  g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillStyle = CREAM; g.font = `600 ${th * .42}px ${FONT_SANS}`; g.fillText('ORDER BOARD', Wp - th * .35, th * .4);
  g.font = `500 ${th * .21}px ${FONT_SANS}`; g.fillStyle = BLUSH;
  const activeCount = orders.filter(q => q.stage < 4).length;
  g.fillText(`${activeCount} ACTIVE  ·  LIVE SUPABASE`, Wp - th * .35, th * .76);
  const m = Wp * .011, cw = (Wp - m * 6) / 5, top = th + m, hh = Hp * .092, ch = Hp * .162, gap = Hp * .016;
  const notes = ['#fff9db', '#ffe8f0', '#e3f0fc', '#e4f5e4', '#ffffff'];
  FLOW.forEach((f, i) => {
    const colOrders = orders.filter(q => q.stage === i);
    const x = m + i * (cw + m);
    g.fillStyle = '#efe9e1'; rr(g, x, top, cw, Hp - top - m, 14); g.fill();
    g.fillStyle = f[2]; rr(g, x, top, cw, hh, 14); g.fill();
    g.fillStyle = '#fff'; g.font = `700 ${Hp * .028}px ${FONT_SANS}`; const countStr = String(colOrders.length);
    const sw = g.measureText(countStr).width + 18;
    let hf = Hp * .046; g.font = `700 ${hf}px ${FONT_SANS}`;
    while (g.measureText(f[0]).width + sw > cw * .86) { hf *= .94; g.font = `700 ${hf}px ${FONT_SANS}`; }
    g.textAlign = 'left'; g.fillText(f[0], x + cw * .05, top + hh * .54);
    g.textAlign = 'right'; g.font = `700 ${Hp * .028}px ${FONT_SANS}`; g.globalAlpha = .92; g.fillText(countStr, x + cw * .94, top + hh * .54); g.globalAlpha = 1;
    if (colOrders.length === 0) {
      g.fillStyle = '#b9aeb3'; g.textAlign = 'center'; g.font = `500 ${Hp * .026}px ${FONT_SANS}`;
      g.fillText('—', x + cw / 2, top + hh + Hp * .12);
    }
    colOrders.slice(0, 4).forEach((q, k) => {
      const cx = x + cw / 2, cy = top + hh + gap + ch / 2 + k * (ch + gap), kw = cw * .91;
      const isLate = q.urgency === 'overdue';
      const isUrgent = q.urgency === 'today' || q.urgency === 'tomorrow';
      g.save(); g.translate(cx, cy); g.rotate((((k * 3 + i * 2) % 5) - 2) * .006);
      g.shadowColor = isLate ? 'rgba(185,28,28,.35)' : isUrgent ? 'rgba(217,119,6,.28)' : 'rgba(40,20,30,.22)';
      g.shadowBlur = isLate ? 14 : 10; g.shadowOffsetY = 4;
      g.fillStyle = isLate ? '#fff0f1' : isUrgent ? '#fffbeb' : notes[(k + i * 2) % notes.length];
      rr(g, -kw / 2, -ch / 2, kw, ch, 8); g.fill(); g.shadowColor = 'transparent';
      if (isLate) { g.strokeStyle = '#dc2626'; g.lineWidth = 4; rr(g, -kw / 2 + 2, -ch / 2 + 2, kw - 4, ch - 4, 7); g.stroke(); }
      else if (isUrgent) { g.strokeStyle = '#e5a424'; g.lineWidth = 3; rr(g, -kw / 2 + 1.5, -ch / 2 + 1.5, kw - 3, ch - 3, 7); g.stroke(); }
      g.fillStyle = isLate ? '#dc2626' : f[2]; g.fillRect(-kw / 2, -ch / 2, kw * .028, ch);
      g.textAlign = 'left'; g.fillStyle = INK; g.font = `700 ${ch * .235}px ${FONT_SANS}`; g.fillText(q.no || q.orderNo, -kw * .42, -ch * .26, kw * .47);
      // Due / Late pill top-right
      const dueStr = q.dueLabel || q.time || '';
      if (dueStr) {
        g.textAlign = 'right'; g.font = `700 ${ch * .145}px ${FONT_SANS}`;
        g.fillStyle = isLate ? '#b91c1c' : isUrgent ? '#b45309' : '#7a6b72';
        g.fillText(dueStr.toUpperCase(), kw * .45, -ch * .26, kw * .36);
      }
      g.textAlign = 'left'; g.fillStyle = INK; g.font = `600 ${ch * .205}px ${FONT_SANS}`;
      g.fillText((q.name || q.firstName || '').slice(0, 14), -kw * .42, ch * .02, kw * .60);
      // Paid / Deposit indicator
      if (q.isPaid || q.hasDeposit) {
        g.textAlign = 'right'; g.font = `700 ${ch * .13}px ${FONT_SANS}`;
        g.fillStyle = q.isPaid ? '#15803d' : '#a16207';
        g.fillText(q.isPaid ? 'PAID' : 'DEP', kw * .45, ch * .02, kw * .22);
      }
      g.textAlign = 'left'; g.font = `500 ${ch * .15}px ${FONT_SANS}`; g.fillStyle = '#6a5a62';
      g.fillText((q.item || q.design || '').slice(0, 18), -kw * .42, ch * .29, kw * .47);
      const ful = q.fulfilment || (q.type === 'HANTAR' ? 'hantar' : 'pickup');
      const badge = ful === 'kurier' ? 'COURIER' : ful === 'hantar' ? 'DELIVERY' : 'PICKUP';
      const pwid = kw * .36, phh = ch * .22;
      g.fillStyle = ful === 'kurier' ? '#1e7874' : ful === 'hantar' ? GOLD : PLUM;
      rr(g, kw * .47 - pwid, ch * .29 - phh / 2, pwid, phh, phh / 2); g.fill();
      g.fillStyle = ful === 'hantar' ? INK : CREAM; g.textAlign = 'center'; g.font = `700 ${phh * .56}px ${FONT_SANS}`;
      g.fillText(badge, kw * .47 - pwid / 2, ch * .295, pwid * .88);
      g.restore();
    });
    if (colOrders.length > 4) {
      g.fillStyle = '#756a6f'; g.textAlign = 'center'; g.font = `600 ${Hp * .022}px ${FONT_SANS}`;
      g.fillText(`+${colOrders.length - 4} more`, x + cw / 2, Hp - m - Hp * .022);
    }
  });
}
function boardTex(w, h, orders) {
  const Wp = 2048, Hp = Math.round(2048 * h / w);
  return canvasTex(Wp, Hp, (g) => drawBoardCanvas(g, Wp, Hp, orders));
}
/** Wall-mounted kanban board of the order flow. ORIGIN = centre of the board on the wall surface (back at z = 0). */
export function orderBoard(o = {}) {
  const { w = 2.4, h = 1.3, frame = STEEL, orders = demoOrders() } = o;
  const g = root(o), fm = metalM(frame, .35), ft = .028;
  const tex = boardTex(w - 2 * ft, h - 2 * ft, orders);
  panel(tex, w - 2 * ft, h - 2 * ft, { parent: g, z: .014, depth: .02, rough: .35, edge: '#ddd' });
  g.userData.boardTex = tex;
  for (const s of [-1, 1]) { B(w, ft, .032, fm, 0, s * (h / 2 - ft / 2), .016, g, .004); B(ft, h - 2 * ft, .032, fm, s * (w / 2 - ft / 2), 0, .016, g, .004); }
  B(w * .45, .014, .07, fm, 0, -h / 2 - .007, .035, g, .003); B(w * .45, .02, .006, fm, 0, -h / 2 + .003, .068, g);
  ['#3f78b5', '#c0443c', '#2a2a2e'].forEach((c, i) => { Cx(.009, .12, M(c, .4), -w * .12 + i * .16, -h / 2 + .01, .045, g, 8); });
  B(.11, .03, .05, M('#3b3b40', .9), w * .14, -h / 2 + .015, .04, g, .006);
  return done(g, w, h, .07, { centre: [0, 0, .03] });
}
export function updateOrderBoard(boardGroup, orders) {
  const tex = boardGroup?.userData?.boardTex;
  if (!tex?.image) return;
  const c = tex.image;
  drawBoardCanvas(c.getContext('2d'), c.width, c.height, orders);
  tex.needsUpdate = true;
}

function drawScreenCanvas(g, w, h, orders, title, clockLabel) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2c1322'); gr.addColorStop(1, '#190b13'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = PLUM; g.fillRect(0, 0, w, 130); if (ASSETS.logoBadge) g.drawImage(ASSETS.logoBadge, 36, 21, 88, 88);
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = CREAM; g.font = `700 58px ${FONT_SANS}`; g.fillText(title, 150, 56);
  g.font = `500 26px ${FONT_SANS}`; g.fillStyle = BLUSH; g.fillText('Live order queue  ·  Ayasha Blooms, Bangi', 152, 102);
  g.textAlign = 'right'; g.fillStyle = CREAM; g.font = `600 52px ${FONT_SANS}`; g.fillText(clockLabel || 'LIVE', w - 40, 66);
  const cols = [50, 290, 660, 950, 1295], heads = ['NO.', 'DESIGN', 'CUSTOMER', 'DUE · METHOD', 'STATUS'];
  g.textAlign = 'left'; g.font = `600 25px ${FONT_SANS}`; g.fillStyle = '#b891a4'; heads.forEach((t, i) => g.fillText(t, cols[i], 172));
  const rows = orders.filter(q => q.stage < 4).slice(0, 7), rh = 84;
  if (rows.length === 0) {
    g.fillStyle = 'rgba(255,255,255,.06)'; rr(g, 40, 260, w - 80, 220, 20); g.fill();
    g.textAlign = 'center'; g.fillStyle = CREAM; g.font = `600 44px ${FONT_SERIF}`;
    g.fillText('All caught up — no pending orders in queue', w / 2, 350);
    g.fillStyle = BLUSH; g.font = `500 28px ${FONT_SANS}`;
    g.fillText('New orders from catalog & WhatsApp appear here automatically', w / 2, 415);
  }
  rows.forEach((q, i) => {
    const y = 200 + i * (rh + 8);
    const isLate = q.urgency === 'overdue';
    g.fillStyle = isLate ? 'rgba(220,38,38,.22)' : i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.09)';
    rr(g, 30, y, w - 60, rh, 14); g.fill();
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `700 38px ${FONT_SANS}`; g.fillText(q.no || q.orderNo, cols[0], y + rh / 2 + 2, 225);
    g.font = `500 34px ${FONT_SANS}`; g.fillStyle = CREAM;
    g.fillText((q.item || q.design || '').slice(0, 18), cols[1], y + rh / 2 + 2, 355);
    g.fillText((q.name || q.firstName || '').slice(0, 13), cols[2], y + rh / 2 + 2, 275);
    const ful = q.fulfilment || (q.type === 'HANTAR' ? 'hantar' : 'pickup');
    const methodLabel = ful === 'kurier' ? 'Courier' : ful === 'hantar' ? 'Delivery' : 'Pickup';
    g.fillStyle = isLate ? '#fca5a5' : ful === 'hantar' ? GOLD : BLUSH;
    g.font = `500 31px ${FONT_SANS}`;
    g.fillText(`${q.dueLabel || 'Today'} · ${methodLabel}`, cols[3], y + rh / 2 + 2, 330);
    const f = FLOW[q.stage] || FLOW[0];
    g.fillStyle = f[2]; rr(g, cols[4], y + 16, 250, rh - 32, (rh - 32) / 2); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 28px ${FONT_SANS}`; g.fillText(f[0], cols[4] + 125, y + rh / 2 + 2, 230);
  });
  g.font = `500 25px ${FONT_SANS}`; g.fillStyle = '#b891a4'; g.textAlign = 'center';
  g.fillText(FLOW.map((f, i) => `${f[0]} ${orders.filter(q => q.stage === i).length}`).join('   ·   '), w / 2, h - 34);
}
function screenTex(orders, title, clockLabel) {
  return canvasTex(1600, 900, (g, w, h) => drawScreenCanvas(g, w, h, orders, title, clockLabel));
}
/** Wall-mounted TV with the live order queue (emissive). ORIGIN = centre of the screen on the wall surface (back at z = 0). */
export function orderScreen(o = {}) {
  const { w = 1.2, orders = demoOrders(), title = "TODAY'S ORDERS", glow = .9, clockLabel = 'LIVE' } = o;
  const g = root(o), sh = w * 9 / 16, pl = M('#141416', .35);
  B(Math.min(.4, w * .4), .22, .03, M('#2a2a2e', .6, .5), 0, 0, .015, g);
  B(w + .024, sh + .024, .034, pl, 0, 0, .047, g, .006);
  const tex = screenTex(orders, title, clockLabel);
  panel(tex, w, sh, { parent: g, z: .0645, depth: .002, glow, rough: .2, edge: '#111' });
  g.userData.screenTex = tex;
  g.userData.title = title;
  ns(S(.004, E('#ff4433', 2), w / 2 - .03, -sh / 2 - .006, .064, g, 6));
  return done(g, w + .024, sh + .024, .066, { centre: [0, 0, .066] });
}
export function updateOrderScreen(screenGroup, orders, clockLabel) {
  const tex = screenGroup?.userData?.screenTex;
  if (!tex?.image) return;
  const c = tex.image;
  drawScreenCanvas(c.getContext('2d'), c.width, c.height, orders, screenGroup.userData.title || "TODAY'S ORDERS", clockLabel);
  tex.needsUpdate = true;
}

// =====================================================================================================================
// DISPLAY
// =====================================================================================================================
/** Display table. shape 'rect' (four legs + apron, optional lower shelf) or 'round' (pedestal; w = diameter). */
export function displayTable(o = {}) {
  const { shape = 'rect', w = shape === 'round' ? 1.0 : 1.4, d = .8, h = .78, top = OAK, legs = 'wood', frame = null, shelf = false } = o;
  const g = root(o), tm = wood(top), metalLegs = legs === 'metal', lm = metalLegs ? metalM(frame || BLACK, .45) : wood(frame || top, true);
  if (shape === 'round') {
    C(w / 2, w / 2, .035, tm, 0, h - .0175, 0, g, 48); C(w / 2 - .02, w / 2 - .04, .012, tm, 0, h - .041, 0, g, 48);
    C(.11, .11, .02, lm, 0, h - .057, 0, g, 24); C(.045, .06, h - .1, lm, 0, (h - .067 + .03) / 2, 0, g, 20); C(w * .27, w * .3, .03, lm, 0, .015, 0, g, 36);
    return done(g, w, h, w, { top: h, spots: [[0, h, 0], [-w * .25, h, .05], [w * .25, h, -.05]] });
  }
  B(w, .04, d, tm, 0, h - .02, 0, g, .01);
  const ix = w / 2 - .09, iz = d / 2 - .09;
  if (metalLegs) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.04, h - .04, .04, lm, sx * ix, (h - .04) / 2, sz * iz, g, .004);
    for (const sz of [-1, 1]) B(2 * ix, .04, .025, lm, 0, h - .06, sz * iz, g); for (const sx of [-1, 1]) B(.025, .04, 2 * iz, lm, sx * ix, h - .06, 0, g); }
  else { for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(.03, .02, h - .04, lm, sx * ix, (h - .04) / 2, sz * iz, g, 14);
    const am = wood(frame || top); for (const sz of [-1, 1]) B(2 * ix - .05, .085, .022, am, 0, h - .0825, sz * iz, g); for (const sx of [-1, 1]) B(.022, .085, 2 * iz - .05, am, sx * ix, h - .0825, 0, g); }
  if (shelf) B(2 * ix + .02, .022, 2 * iz + .02, tm, 0, .22, 0, g, .006);
  return done(g, w, h, d, { top: h, shelf: shelf ? .231 : null, spots: [[-w * .3, h, 0], [0, h, 0], [w * .3, h, 0]] });
}

/** Display plinth. `set: 2 | 3` builds a cluster of different heights (anchors.tops lists every top centre). */
export function plinth(o = {}) {
  const { w = .45, d = w, h = .9, color = WHITE, set = 1, base = '#3a3336' } = o;
  const g = root(o), bm = M(color, .6), km = M(base, .7), tops = [];
  const list = set <= 1 ? [[0, 0, h, w, d]] : set === 2 ? [[-w * .56, -.04, h, w, d], [w * .56, .1, h * .68, w, d]] : [[-w * .62, -.12, h, w, d], [w * .52, -.02, h * .72, w, d], [-w * .06, w * .95, h * .46, w * 1.1, d * 1.1]];
  const x0 = Math.min(...list.map(q => q[0] - q[3] / 2)), x1 = Math.max(...list.map(q => q[0] + q[3] / 2)), z0 = Math.min(...list.map(q => q[1] - q[4] / 2)), z1 = Math.max(...list.map(q => q[1] + q[4] / 2));
  for (const [px, pz, hh, ww, dd] of list) { const x = px - (x0 + x1) / 2, z = pz - (z0 + z1) / 2;                    // the cluster is centred on the origin
    B(ww - .03, .03, dd - .03, km, x, .015, z, g); B(ww, hh - .03, dd, bm, x, .03 + (hh - .03) / 2, z, g, .006); tops.push([f4(x), f4(hh), f4(z)]); }
  return done(g, x1 - x0, h, z1 - z0, { tops, top: tops[0] });
}

/** Floating wall shelves. ORIGIN = on the wall surface, centre of the LOWEST shelf board (shelves extend to +z). */
export function wallShelf(o = {}) {
  const { w = 1.2, levels = 3, gap = .38, d = .26, t = .035, bracket = 'hidden', led = false, metal = BLACK } = o;
  const g = root(o), wm = wood(o.wood || OAK), bm = metalM(metal, .45), lv = [];
  for (let i = 0; i < levels; i++) { const y = i * gap; B(w, t, d, wm, 0, y, d / 2, g, .005); lv.push(f4(y + t / 2));
    if (bracket === 'metal') for (const sx of [-1, 1]) { const x = sx * (w / 2 - .12); B(.03, .16, .006, bm, x, y - t / 2 - .08, .003, g); B(.03, .006, d - .04, bm, x, y - t / 2 - .003, (d - .04) / 2, g); rod([x, y - t / 2 - .15, .006], [x, y - t / 2 - .006, d - .06], .005, bm, g, 6); }
    if (led) ns(B(w - .06, .006, .012, E(WARM, 1.6), 0, y - t / 2 - .003, d - .03, g)); }
  return done(g, w, (levels - 1) * gap + t, d, { levels: lv, depth: d });
}

/** Free-standing double-sided retail display shelf (gondola). Shelves on the +z and −z side. */
export function gondola(o = {}) {
  const { w = 1.2, h = 1.45, d = .9, levels = 3, color = WHITE, shelf = OAK, cap = true } = o;
  const g = root(o), bm = M(color, .55), sm = wood(shelf), km = M('#3a3336', .7), lv = [], z1 = d / 2;
  B(w - .04, .1, d - .06, km, 0, .05, 0, g); B(w, .035, d, sm, 0, .1175, 0, g, .006); lv.push(.135);
  B(w - .04, h - .135, .03, bm, 0, .135 + (h - .135) / 2, 0, g);
  for (const sx of [-1, 1]) B(.035, h - .1, .08, bm, sx * (w / 2 - .0175), .1 + (h - .1) / 2, 0, g, .004);
  const sd = d / 2 - .1, step = (h - .135 - .2) / Math.max(1, levels - 1);
  for (let i = 1; i < levels; i++) { const y = .135 + i * step; lv.push(f4(y + .0125));
    for (const sz of [-1, 1]) { B(w - .08, .025, sd, sm, 0, y, sz * (.015 + sd / 2), g, .004); B(w - .08, .03, .004, M('#fbfbf8', .5), 0, y - .002, sz * (.015 + sd + .002), g);
      for (const sx of [-1, 1]) B(.012, .05, sd - .02, bm, sx * (w / 2 - .06), y - .035, sz * (.015 + sd / 2), g); } }
  if (cap) B(w, .03, .12, sm, 0, h + .015, 0, g, .005);
  return done(g, w, h + (cap ? .03 : 0), d, { levels: lv, sides: [f4(.015 + sd / 2), f4(-.015 - sd / 2)], shelfDepth: f4(sd), baseDepth: f4(z1 - .02) });
}

/** Glass display cabinet with a solid base cupboard, glass shelves and an LED strip. */
export function glassCabinet(o = {}) {
  const { w = .9, h = 1.9, d = .45, levels = 4, frame = BLACK, base = WHITE, lit = true, baseH = .5 } = o;
  const g = root(o), fm = metalM(frame, .4), bm = M(base, .55), gm = glassM(.16), lv = [f4(baseH)];
  B(w - .04, .06, d - .05, M('#3a3336', .7), 0, .03, 0, g); B(w, baseH - .06, d, bm, 0, .06 + (baseH - .06) / 2, 0, g, .006);
  for (const sx of [-1, 1]) { B(w / 2 - .02, baseH - .1, .012, M(shade(base, -.03), .5), sx * (w / 4 - .002), .06 + (baseH - .06) / 2, d / 2 + .004, g, .004); B(.012, .1, .012, fm, sx * .035, baseH - .16, d / 2 + .016, g, .004); }
  const gh = h - baseH - .06, gy = baseH + gh / 2, p = .022;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(p, gh, p, fm, sx * (w / 2 - p / 2), gy, sz * (d / 2 - p / 2), g);
  B(w, .06, d, fm, 0, h - .03, 0, g, .004); B(w - .02, gh, .012, bm, 0, gy, -d / 2 + .017, g);
  for (const sx of [-1, 1]) ns(B(.006, gh, d - 2 * p, gm, sx * (w / 2 - p / 2), gy, 0, g));
  for (const sx of [-1, 1]) { ns(B(w / 2 - p - .002, gh, .006, gm, sx * (w / 4 - p / 4), gy, d / 2 - p / 2, g)); B(.01, .14, .014, fm, sx * .022, baseH + gh * .42, d / 2 + .004, g, .003); }
  const step = gh / levels; for (let i = 1; i < levels; i++) { ns(B(w - 2 * p - .01, .008, d - p - .04, glassM(.3), 0, baseH + i * step, -.005, g)); lv.push(f4(baseH + i * step + .004)); }
  if (lit) ns(B(w - .08, .008, .03, E(WARM, 2.2), 0, h - .064, d / 2 - .06, g));
  return done(g, w, h, d, { levels: lv, innerW: f4(w - 2 * p - .02), innerD: f4(d - .08) });
}

function posterTex(i, mount) {
  return memo(TEX, `poster${i}${mount}`, () => canvasTex(512, 728, (g, w, h) => {
    g.fillStyle = mount; g.fillRect(0, 0, w, h); const P = ASSETS.products, img = P.length ? P[((i % P.length) + P.length) % P.length].img : null, mx = w * .11, iw = w - 2 * mx, ih = iw * 424 / 283, my = (h - ih) / 2;
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(mx - 3, my - 3, iw + 6, ih + 6);
    if (img) g.drawImage(img, mx, my, iw, ih); else { g.fillStyle = BLUSH; g.fillRect(mx, my, iw, ih); }
  }));
}
/** Framed real product photo. ORIGIN = centre of the frame on the wall surface (back at z = 0). Height = w × 1.42. */
export function posterFrame(o = {}) {
  const { product = 0, w = .6, frame = '#2b2226', mount = '#fbf8f3' } = o;
  const g = root(o), h = w * 1.42, fw = Math.max(.014, w * .035), fm = isDark(frame) ? M(frame, .45) : (frame === BRASS || frame === GOLD ? metalM(frame, .35) : wood(frame));
  panel(posterTex(product, mount), w - 2 * fw, h - 2 * fw, { parent: g, z: .011, depth: .012, rough: .22, edge: '#ddd' });
  for (const s of [-1, 1]) { B(w, fw, .032, fm, 0, s * (h / 2 - fw / 2), .016, g, .003); B(fw, h - 2 * fw, .032, fm, s * (w / 2 - fw / 2), 0, .016, g, .003); }
  return done(g, w, h, .032, {});
}
/** Row of framed product photos, centred on the origin (same origin rule as posterFrame). */
export function posterRow(o = {}) {
  const { n = 3, gap = .22, w = .6, start = 0 } = o; const g = root(o);
  for (let i = 0; i < n; i++) posterFrame({ ...o, parent: g, x: (i - (n - 1) / 2) * (w + gap), y: 0, z: 0, ry: 0, s: 1, product: start + i, w });
  return done(g, n * w + (n - 1) * gap, w * 1.42, .032, {});
}

function haloTex() { return memo(TEX, 'halo', () => canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.filter = 'blur(26px)'; g.fillStyle = '#fff'; rr(g, 70, 62, w - 140, h - 124, 50); g.fill(); g.filter = 'none'; })); }
/** Feature wall sign with the real logo, raised lettering, softly back-lit. ORIGIN = centre on the wall surface (back at z = 0).
 *  variant: 'plum' | 'timber' | 'white' */
export function logoWall(o = {}) {
  const { w = 2.4, variant = 'plum', h = w * .42, halo = true, haloColor = '#ffe3c2', frame = true } = o;
  const g = root(o), t = .05;
  const dark = variant !== 'white', bg = variant === 'plum' ? (o.color || PLUM) : variant === 'white' ? (o.color || '#f7f4ef') : (o.color || '#a97c50');
  if (variant === 'timber') {
    B(w, h, t - .02, M(shade(bg, -.25), .8), 0, 0, (t - .02) / 2, g);
    const n = Math.max(4, Math.floor(w / .07)), pitch = w / n, im = new THREE.InstancedMesh(gBox(pitch - .014, h, .028), wood(bg, true), n), m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m4.makeTranslation(-w / 2 + pitch * (i + .5), 0, t - .014); im.setMatrixAt(i, m4); } im.castShadow = im.receiveShadow = true; g.add(im);
  } else {
    B(w, h, t, M(bg, variant === 'white' ? .5 : .6), 0, 0, t / 2, g, .008);
    if (frame) { const fm = metalM(BRASS, .3), q = .05; for (const s of [-1, 1]) { B(w - 2 * q, .008, .006, fm, 0, s * (h / 2 - q), t + .002, g); B(.008, h - 2 * q, .006, fm, s * (w / 2 - q), 0, t + .002, g); } }
  }
  const lw = Math.min(w * .52, h * .5 * WMA), lh = lw / WMA, letters = o.letters || (variant === 'plum' ? 'light' : variant === 'white' ? 'dark' : (lum(bg) < .12 ? 'light' : 'dark')), lt = logoTex(letters === 'light' ? 'wordmarkLight' : 'wordmark');
  if (halo) { const hm = face(haloTex(), lw * 1.45, lh * 2.1, 0, 0, t + .004, g, { basic: true, tint: haloColor }); hm.material.opacity = variant === 'white' ? .9 : variant === 'timber' ? .2 : .22; if (variant !== 'white') hm.material.blending = THREE.AdditiveBlending; }
  for (let i = 0; i < 4; i++) face(lt, lw, lh, 0, 0, t + .022 + i * .004, g, { alpha: .5, rough: .4, tint: i < 3 ? '#8a7f86' : '#ffffff' });
  return done(g, w, h, t + .04, { centre: [0, 0, t + .04] });
}

/** tiny geometry merger: add(geometry, matrix4, color) … build() → one BufferGeometry with position / uv / color / normals */
class Merge {
  constructor() { this.p = []; this.u = []; this.c = []; this.i = []; this.n = 0; this.v = new THREE.Vector3(); }
  add(geo, m4, col) {
    const P = geo.attributes.position, U = geo.attributes.uv, v = this.v;
    for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k); if (m4) v.applyMatrix4(m4); this.p.push(v.x, v.y, v.z); if (U) this.u.push(U.getX(k), U.getY(k)); else this.u.push(0, 0); this.c.push(col ? col.r : 1, col ? col.g : 1, col ? col.b : 1); }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(geo.index.getX(k) + this.n); else for (let k = 0; k < P.count; k++) this.i.push(k + this.n);
    this.n += P.count; return this;
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
/** matrix: scale, then roll about z, tilt about x (leans +y toward +z), then turn about y; then translate */
const TM = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));

function roseGeo() {
  return memo(GEO, 'rose', () => { const mg = new Merge(), petal = new THREE.SphereGeometry(1, 6, 4), white = new THREE.Color(1, 1, 1);
    const rings = [[7, .64, .46, .5, 0], [5, .38, .4, .85, .12], [3, .15, .3, 1.15, .22]];   // count, ring radius, petal size, cup angle, z
    rings.forEach(([n, r, s, cup, z], ri) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + ri * .5, c = new THREE.Color().setScalar(.82 + ri * .09);
      const m = new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(r, 0, z)).multiply(new THREE.Matrix4().makeRotationY(-cup)).multiply(new THREE.Matrix4().makeScale(s, s * .92, s * .22));
      mg.add(petal, m, c); } });
    mg.add(new THREE.SphereGeometry(.17, 6, 4), new THREE.Matrix4().makeTranslation(0, 0, .3), white.clone().setScalar(.7));
    const geo = mg.build(); geo.deleteAttribute('uv'); return geo; });
}
function neonTex(text, color) {
  return memo(TEX, `neon${text}${color}`, () => canvasTex(1024, 320, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 190; g.font = `italic 600 ${fs}px ${FONT_SERIF}`; while (g.measureText(text).width > w * .86) { fs *= .94; g.font = `italic 600 ${fs}px ${FONT_SERIF}`; }
    g.lineJoin = 'round'; g.shadowColor = color; g.strokeStyle = color; for (const [blur, lw, al] of [[60, 14, .55], [30, 10, .8], [12, 7, 1]]) { g.shadowBlur = blur; g.lineWidth = lw; g.globalAlpha = al; g.strokeText(text, w / 2, h / 2); }
    g.shadowBlur = 0; g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.strokeText(text, w / 2, h / 2); g.fillStyle = '#fff6fb'; g.fillText(text, w / 2, h / 2); }));
}
/** Photo-backdrop wall densely covered in flower rosettes, with a small neon-style script sign.
 *  ORIGIN = floor, centre of the wall, back face at z = 0 (stand it against a wall or leave it free-standing on its feet). */
export function flowerWall(o = {}) {
  const { w = 2.4, h = 2.4, text = 'hello, blooms', neon = '#ff7fb6', colors = [BLUSH, '#fbeee6', PETAL, '#ffffff', '#f6d6c8', PLUM, BLUSH, '#fbeee6'], leaves = true, feet = true, y0 = .06 } = o;
  const g = root(o), t = .05;
  B(w, h - y0, t, M('#e9dcd6', .9), 0, y0 + (h - y0) / 2, t / 2, g);
  if (feet) for (const sx of [-1, 1]) B(.05, y0, .5, metalM(BLACK, .5), sx * (w / 2 - .15), y0 / 2, .25, g);
  const cell = .135, nx = Math.max(1, Math.round(w / cell)), ny = Math.max(1, Math.round((h - y0) / cell)), count = nx * ny + Math.floor(nx * ny * .45);
  const im = new THREE.InstancedMesh(roseGeo(), M('#ffffff', .85, 0, { vertexColors: true }), count), col = new THREE.Color(); let k = 0;
  const put = (x, y, r, z) => { y = Math.max(y, r * 1.45 + .004); im.setMatrixAt(k, TM(x, y, t + z, (rnd() - .5) * .35, (rnd() - .5) * .35, rnd() * 6.28, r, r, r)); col.set(colors[Math.floor(rnd() * colors.length)]).offsetHSL(0, 0, (rnd() - .5) * .05); im.setColorAt(k, col); k++; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) put(-w / 2 + (i + .5 + (rnd() - .5) * .5) * w / nx, y0 + (j + .5 + (rnd() - .5) * .5) * (h - y0) / ny, .082 + rnd() * .03, .012 + rnd() * .02);
  while (k < count) put((rnd() - .5) * (w - .1), y0 + .05 + rnd() * (h - y0 - .1), .05 + rnd() * .025, .05 + rnd() * .03);
  im.castShadow = im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; g.add(im);
  if (leaves) { const nl = Math.floor(nx * ny * .16), lm = new THREE.InstancedMesh(gSph(1, 8), M('#5d8a4e', .7), nl);
    for (let i = 0; i < nl; i++) lm.setMatrixAt(i, TM((rnd() - .5) * (w - .08), y0 + .04 + rnd() * (h - y0 - .08), t + .05 + rnd() * .03, (rnd() - .5) * .8, (rnd() - .5) * .8, rnd() * 6.28, .022, .055, .006));
    lm.castShadow = false; lm.receiveShadow = true; g.add(lm); }
  if (text) { const nw = Math.min(w * .62, 1.5), nh = nw * 320 / 1024, ny2 = y0 + (h - y0) * .62, nz = t + .16;
    const plaqueMat = memo(MAT, 'neonPlaque', () => new THREE.MeshStandardMaterial({ color: '#4b102d', roughness: .35, metalness: .08, transparent: true, opacity: .82, depthWrite: true }));
    ns(B(nw + .12, nh + .07, .012, plaqueMat, 0, ny2, nz - .011, g, .005));
    const fm = metalM(BRASS, .32), fw = nw + .13, fh = nh + .08;
    for (const s of [-1, 1]) { ns(B(fw, .01, .014, fm, 0, ny2 + s * (fh / 2), nz - .01, g)); ns(B(.01, fh, .014, fm, s * (fw / 2), ny2, nz - .01, g)); }
    face(neonTex(text, neon), nw, nh, 0, ny2, nz, g, { basic: true });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) Cz(.008, .1, metalM(BRASS, .3), sx * (nw / 2 + .025), ny2 + sy * (nh / 2 - .005), nz - .055, g, 8); }
  return done(g, w, h, feet ? .5 : t + .17, { photoSpot: { x: 0, z: 1.0, ry: 0 }, camera: { x: 0, z: 3.2, ry: PI } });
}

// =====================================================================================================================
// SEATING AND WAITING
// =====================================================================================================================
/** Upholstered sofa. seats = 1–4. Seat height 0.43, depth 0.9, back height 0.82. */
export function sofa(o = {}) {
  const { seats = 2, color = '#b9a89a', seatW = .62, arm = .17, legs = WALNUT, pillows = seats > 1 ? 2 : 1, pillowColors = [PETAL, PLUM, '#e9d9c4'] } = o;
  const g = root(o), fm = fabric(color), fm2 = fabric(shade(color, .025)), lm = wood(legs, true), W = seats * seatW + 2 * arm, D = .9, lh = .13;
  B(W - .04, .17, D - .06, fm, 0, lh + .085, 0, g, .03);                                    // base frame
  B(W - 2 * arm + .02, .5, .16, fm, 0, lh + .17 + .25, -D / 2 + .1, g, .05);                // back frame
  for (const sx of [-1, 1]) B(arm, .5, D - .04, fm, sx * (W / 2 - arm / 2), lh + .25, 0, g, .06);       // arms
  const seatsA = [];
  for (let i = 0; i < seats; i++) { const x = (i - (seats - 1) / 2) * seatW;
    B(seatW - .012, .15, .66, fm2, x, lh + .17 + .065, .1, g, .045);                        // seat cushion (top at 0.43)
    const bc = B(seatW - .02, .42, .17, fm2, x, .645, -D / 2 + .27, g, .06); bc.rotation.x = -.16;
    seatsA.push([f4(x), .43, .1]); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(.024, .016, lh, lm, sx * (W / 2 - .09), lh / 2, sz * (D / 2 - .09), g, 12);
  for (let i = 0; i < pillows; i++) { const sx = i % 2 ? 1 : -1, pm = fabric(pillowColors[i % pillowColors.length]);
    const p = B(.34, .34, .11, pm, sx * (W / 2 - arm - .1 - (i > 1 ? .14 : 0)), .43 + .17, -.02, g, .055); p.rotation.set(-.18, sx * -1.05, sx * .12); }
  return done(g, W, .86, D, { seats: seatsA, seat: seatsA[Math.floor((seats - 1) / 2)] });
}
/** Armchair (a one-seat sofa with slimmer arms). */
export function armchair(o = {}) { return sofa({ seats: 1, seatW: .6, arm: .13, color: '#c9b3a2', pillows: 0, pillowColors: [PLUM], ...o }); }

function caneTex() { return memo(TEX, 'cane', () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9bf93'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a98a58'; g.lineWidth = 2.2;
  for (let i = -16; i < 32; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + h, h); g.stroke(); g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 - h, h); g.stroke(); }
  g.strokeStyle = '#c4a674'; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(0, i * 16 + 8); g.lineTo(w, i * 16 + 8); g.stroke(); } })); }
/** Chair, seat height 0.45. variant: 'wood' | 'metal' | 'rattan'. */
export function chair(o = {}) {
  const { variant = 'wood', color = variant === 'metal' ? BLACK : variant === 'rattan' ? '#b98d5f' : OAK, seat = variant === 'metal' ? OAK : null } = o;
  const g = root(o), metalV = variant === 'metal', fm = metalV ? metalM(color, .45) : wood(color, true), r = metalV ? .011 : .017, sh = .45;
  for (const sx of [-1, 1]) {
    rod([sx * .19, 0, .19], [sx * .175, sh - .03, .17], r, fm, g);                          // front leg
    rod([sx * .2, 0, -.21], [sx * .175, sh, -.17], r, fm, g); rod([sx * .175, sh, -.17], [sx * .17, .86, -.235], r, fm, g);   // back leg + back post
    rod([sx * .186, .2, .182], [sx * .19, .2, -.19], r * .75, fm, g);                       // side stretcher
  }
  rod([-.186, .28, .178], [.186, .28, .178], r * .75, fm, g);
  if (variant === 'rattan') {
    C(.215, .2, .04, fm, 0, sh - .02, 0, g, 28); C(.19, .19, .03, fabric(o.cushion || '#efe6d8'), 0, sh + .012, 0, g, 28);
    const bg = sub(g, 0, .7, -.215, -.13); const ring = mesh(memo(GEO, 'chairRing', () => new THREE.TorusGeometry(.19, .016, 8, 32)), fm, 0, 0, 0, bg);
    const disc = mesh(memo(GEO, 'chairDisc', () => new THREE.CircleGeometry(.185, 32)), memo(MAT, 'cane', () => new THREE.MeshStandardMaterial({ map: caneTex(), roughness: .8, side: THREE.DoubleSide })), 0, 0, 0, bg); ring.castShadow = disc.castShadow = true;
    return done(g, .46, .9, .5, { seat: [0, sh + .027, 0] });
  }
  const sm = seat ? wood(seat) : wood(color); B(.42, .03, .41, sm, 0, sh - .015, 0, g, .012);
  if (o.cushion) B(.38, .03, .37, fabric(o.cushion), 0, sh + .012, 0, g, .014);
  const bg = sub(g, 0, 0, 0);
  if (metalV) { const b = B(.37, .15, .014, sm, 0, .76, -.228, bg, .006); b.rotation.x = -.14; }
  else { const t = B(.37, .075, .02, fm, 0, .82, -.232, bg, .008); t.rotation.x = -.14; const m = B(.35, .04, .016, fm, 0, .64, -.205, bg, .006); m.rotation.x = -.14;
    for (const x of [-.09, 0, .09]) rod([x, .655, -.207], [x, .79, -.227], .008, fm, g, 6); }
  return done(g, .44, .87, .48, { seat: [0, sh + (o.cushion ? .027 : 0), 0] });
}
/** Stool. h = seat height (0.45 low, 0.65 counter, 0.72–0.75 bar). variant: 'wood' | 'metal'. */
export function stool(o = {}) {
  const { h = .72, variant = 'wood', color = variant === 'metal' ? BLACK : OAK, seat = OAK, cushion = null } = o;
  const g = root(o), fm = variant === 'metal' ? metalM(color, .45) : wood(color, true), r = variant === 'metal' ? .011 : .016, sp = .1 + h * .1, fy = Math.max(.14, h * .34);
  C(.17, .165, .035, wood(seat), 0, h - .0175, 0, g, 28); if (cushion) C(.165, .17, .025, fabric(cushion), 0, h + .0125, 0, g, 28);
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (q, y) => { const t = 1 - y / (h - .035), rr2 = .1 + (sp - .1) * t; return [q[0] * rr2, y, q[1] * rr2]; };
  c.forEach((q, i) => { rod(at(q, 0), at(q, h - .035), r, fm, g); rod(at(q, fy), at(c[(i + 1) % 4], fy), r * .7, fm, g, 6); });
  return done(g, sp * 2 + .03, h + (cushion ? .025 : 0), sp * 2 + .03, { seat: [0, h + (cushion ? .025 : 0), 0] });
}
/** Bench with an upholstered pad on a metal or timber frame. Seat height 0.45. */
export function benchSeat(o = {}) {
  const { w = 1.4, d = .42, h = .45, color = '#b9a89a', top = OAK, frame = BLACK, cushion = true } = o;
  const g = root(o), fm = metalM(frame, .45), ph = cushion ? .06 : 0;
  B(w, .04, d, wood(top), 0, h - ph - .02, 0, g, .008); if (cushion) B(w - .03, ph, d - .03, fabric(color), 0, h - ph / 2, 0, g, .022);
  for (const sx of [-1, 1]) { const x = sx * (w / 2 - .14), lh = h - ph - .04; for (const sz of [-1, 1]) B(.03, lh, .03, fm, x, lh / 2, sz * (d / 2 - .05), g); B(.03, .03, d - .1, fm, x, .015, 0, g); B(.03, .03, d - .1, fm, x, lh - .015, 0, g); }
  B(w - .28, .025, .025, fm, 0, .12, 0, g);
  const n = Math.max(1, Math.floor(w / .55)), seats = []; for (let i = 0; i < n; i++) seats.push([f4((i - (n - 1) / 2) * (w / n)), h, 0]);
  return done(g, w, h, d, { seats, seat: seats[Math.floor((n - 1) / 2)] });
}
/** Coffee table, 0.42 high. shape: 'round' (w = diameter) | 'rect'. */
export function coffeeTable(o = {}) {
  const { shape = 'round', w = shape === 'round' ? .85 : 1.1, d = .6, h = .42, top = OAK, frame = BLACK, legs = 'metal' } = o;
  const g = root(o), tm = wood(top), lm = legs === 'metal' ? metalM(frame, .45) : wood(frame === BLACK ? top : frame, true);
  if (shape === 'round') { C(w / 2, w / 2, .03, tm, 0, h - .015, 0, g, 48); C(w / 2 - .015, w / 2 - .03, .01, tm, 0, h - .035, 0, g, 48);
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + .5; rod([Math.sin(a) * w * .3, h - .04, Math.cos(a) * w * .3], [Math.sin(a) * w * .4, 0, Math.cos(a) * w * .4], .016, lm, g, 10); }
    C(w * .372, w * .372, .016, tm, 0, h * .38, 0, g, 40);
    return done(g, w, h, w, { top: h }); }
  B(w, .035, d, tm, 0, h - .0175, 0, g, .01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.035, h - .035, .035, lm, sx * (w / 2 - .06), (h - .035) / 2, sz * (d / 2 - .06), g, .004);
  B(w - .14, .02, d - .14, tm, 0, .15, 0, g, .005);
  return done(g, w, h, d, { top: h, shelf: .16 });
}
/** Small round side table on a single stem. */
export function sideTable(o = {}) {
  const { w = .45, h = .55, top = OAK, metal = BRASS } = o; const g = root(o), mm = metalM(metal, .35);
  C(w / 2, w / 2, .025, wood(top), 0, h - .0125, 0, g, 36); C(.014, .014, h - .04, mm, 0, (h - .04) / 2 + .015, 0, g, 12); C(w * .32, w * .34, .018, mm, 0, .009, 0, g, 32); C(.05, .014, .03, mm, 0, h - .04, 0, g, 16);
  return done(g, w, h, w, { top: h });
}
function rugTex(pattern, color, accent, round) {
  return memo(TEX, `rug${pattern}${color}${accent}${round}`, () => canvasTex(1024, round ? 1024 : 720, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    if (pattern === 'stripe') { for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? accent : shade(color, -.04); g.fillRect(0, h * (i + .25) / 9, w, h / 9 * (i % 2 ? .25 : .08)); } }
    else if (pattern === 'moroccan') { g.strokeStyle = accent; g.lineWidth = 7; const s = 128; for (let y = -s; y < h + s; y += s) for (let x = -s; x < w + s; x += s) { g.beginPath(); g.moveTo(x + s / 2, y); g.lineTo(x + s, y + s / 2); g.lineTo(x + s / 2, y + s); g.lineTo(x, y + s / 2); g.closePath(); g.stroke(); } }
    else if (pattern === 'border') { g.strokeStyle = accent; if (round) { g.lineWidth = 26; g.beginPath(); g.arc(w / 2, h / 2, w * .43, 0, 7); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * .37, 0, 7); g.stroke(); }
      else { g.lineWidth = 28; g.strokeRect(50, 50, w - 100, h - 100); g.lineWidth = 6; g.strokeRect(96, 96, w - 192, h - 192); } }
    for (let i = 0; i < 16000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 2, 2 + rnd() * 4); }
  }));
}
/** Floor rug. pattern: 'border' | 'plain' | 'stripe' | 'moroccan'; shape: 'rect' | 'round' (w = diameter). */
export function rug(o = {}) {
  const { w = 2.4, d = 1.7, pattern = 'border', color = '#e7dccb', accent = PLUM, shape = 'rect' } = o;
  const g = root(o), round = shape === 'round', m = memo(MAT, `rugm${pattern}${color}${accent}${round}`, () => texMat(rugTex(pattern, color, accent, round), { roughness: 1 })), edge = M(shade(color, -.06), 1);
  const r = round ? mesh(gCyl(w / 2, w / 2, .010, 48), [edge, m, edge], 0, .014, 0, g) : mesh(gBox(w, .010, d), [edge, edge, m, edge, edge, edge], 0, .014, 0, g); r.castShadow = false;
  return done(g, w, .019, round ? w : d, { top: .019 });
}

// =====================================================================================================================
// LIGHT FITTINGS — emissive by default; `light: true` adds ONE real shadowless PointLight (`intensity`, `range`)
// =====================================================================================================================
function rattanTex() { return memo(TEX, 'rattan', () => canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineWidth = 7; 
  for (let i = -8; i < 40; i++) { g.strokeStyle = i % 2 ? '#c9a66f' : '#b58f58'; g.beginPath(); g.moveTo(i * 26, 0); g.lineTo(i * 26 + 150, h); g.stroke(); g.beginPath(); g.moveTo(i * 26 + 150, 0); g.lineTo(i * 26, h); g.stroke(); }
  g.strokeStyle = '#a57f4b'; g.lineWidth = 12; for (const y of [6, h / 2, h - 6]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } })); }
/** Pendant lamp. ORIGIN = ceiling attachment; the bottom rim of the shade is at y = −drop. shade: 'cone' | 'dome' | 'globe' | 'rattan'. */
export function pendant(o = {}) {
  const { drop = .9, shade: kind = 'cone', color = kind === 'rattan' ? '#c9a66f' : kind === 'globe' ? BRASS : '#2c2c30', size = kind === 'globe' ? .26 : kind === 'rattan' ? .46 : .36, warm = WARM, cord = '#1d1d20', inner = '#f6ead8' } = o;
  const g = root(o), R = size / 2, cm = M(cord, .6), bulbY = -drop + (kind === 'globe' ? R : kind === 'rattan' ? R * .9 : R * .45);
  C(.05, .05, .022, metalM(kind === 'globe' ? color : cord, .4), 0, -.011, 0, g, 20);
  let topY;
  if (kind === 'globe') { topY = -drop + 2 * R; ns(S(R, E(warm, 1.25, '#fff4e4'), 0, -drop + R, 0, g, 24)); C(.035, .045, .04, metalM(color, .35), 0, topY + .012, 0, g, 16); }
  else {
    const Hs = kind === 'cone' ? R * 1.05 : kind === 'dome' ? R * .95 : R * 1.5; topY = -drop + Hs;
    const prof = kind === 'cone' ? [[.03, Hs], [.045, Hs * .93], [R, 0]] : kind === 'dome' ? Array.from({ length: 9 }, (_, i) => [Math.max(.03, R * Math.sin(i / 8 * PI / 2)), Hs * Math.cos(i / 8 * PI / 2)]) : Array.from({ length: 10 }, (_, i) => [R * (.32 + .68 * Math.sin(Math.min(1, i / 6.5) * PI / 2)) * (i > 7 ? 1 - (i - 7) * .04 : 1), Hs * (1 - i / 9)]);
    if (kind === 'rattan') { lathe(prof, memo(MAT, 'rattanM' + color, () => new THREE.MeshStandardMaterial({ map: rattanTex(), color: '#ffffff', alphaTest: .5, side: THREE.DoubleSide, roughness: .8 })), 0, -drop, 0, g, 32); }
    else { lathe(prof, M(color, .45, color === BRASS ? .85 : .3, { side: THREE.DoubleSide }), 0, -drop, 0, g, 36);
      ns(lathe(prof.map(q => [q[0] * .97, q[1] * .97]), memo(MAT, 'shadeIn' + inner + warm, () => new THREE.MeshStandardMaterial({ color: inner, emissive: warm, emissiveIntensity: .55, side: THREE.DoubleSide, roughness: .8 })), 0, -drop - .001, 0, g, 36)); }
    C(.022, .028, .05, metalM(BRASS, .35), 0, topY + .02, 0, g, 12); ns(S(kind === 'rattan' ? .05 : .042, E(warm, 3), 0, bulbY, 0, g, 14));
  }
  rod([0, -.02, 0], [0, topY + .03, 0], .004, cm, g, 6);
  addLight(g, o, 0, -drop - .05, 0, warm, 10);
  return done(g, size, drop, size, { light: [0, f4(bulbY), 0], bottom: -drop });
}
/** Recessed ceiling downlight. ORIGIN = ceiling surface. */
export function downlight(o = {}) {
  const { r = .055, warm = '#fff1dc', trim = '#f4f4f2' } = o; const g = root(o);
  ns(C(r + .014, r + .018, .008, M(trim, .5), 0, -.004, 0, g, 28)); ns(C(r, r, .004, E(warm, 3), 0, -.0085, 0, g, 24));
  addLight(g, o, 0, -.15, 0, warm, 6);
  return done(g, 2 * r + .036, .01, 2 * r + .036, { light: [0, -.01, 0] });
}
/** Track with spot heads. ORIGIN = ceiling attachment, track runs along x. `aim` = tilt of the heads toward +z in radians (number or array). */
export function trackLight(o = {}) {
  const { len = 2, heads = 4, color = BLACK, warm = '#fff1dc', aim = .5, alternate = false } = o;
  const g = root(o), bm = M(color, .45, .5);
  B(len, .028, .036, bm, 0, -.014, 0, g, .004);
  for (let i = 0; i < heads; i++) { const x = (i - (heads - 1) / 2) * (len / heads), a = Array.isArray(aim) ? aim[i % aim.length] : (alternate && i % 2 ? -aim : aim);
    C(.008, .008, .05, bm, x, -.05, 0, g, 8); const hg = sub(g, x, -.085, 0, -a);
    C(.036, .042, .12, bm, 0, -.035, 0, hg, 18); C(.03, .036, .02, bm, 0, .035, 0, hg, 18); ns(C(.034, .034, .004, E(warm, 3.2), 0, -.0965, 0, hg, 18)); }
  addLight(g, o, 0, -.3, .2, warm, 10);
  return done(g, len, .2, .12, { light: [0, -.18, 0] });
}
/** Flat LED ceiling panel (0.6 × 0.6 default; 1.2 × 0.3 also common). ORIGIN = ceiling surface. */
export function ledPanel(o = {}) {
  const { w = .6, d = .6, color = '#f4f4f2', cool = '#f6f8ff' } = o; const g = root(o);
  ns(B(w, .012, d, M(color, .5), 0, -.006, 0, g, .003)); ns(B(w - .03, .004, d - .03, E(cool, 2.2), 0, -.0125, 0, g));
  addLight(g, o, 0, -.2, 0, cool, 10);
  return done(g, w, .015, d, { light: [0, -.015, 0] });
}
/** LED tube batten along x. ORIGIN = ceiling attachment; `drop` > 0 suspends it on two wires. */
export function tubeLight(o = {}) {
  const { len = 1.2, drop = 0, color = '#f4f4f2', cool = '#f6f8ff' } = o; const g = root(o), bm = M(color, .5);
  if (drop > 0) for (const sx of [-1, 1]) { rod([sx * (len / 2 - .15), 0, 0], [sx * (len / 2 - .15), -drop, 0], .0025, metalM(STEEL, .4), g, 5); C(.015, .015, .01, bm, sx * (len / 2 - .15), -.005, 0, g, 10); }
  B(len, .04, .07, bm, 0, -drop - .02, 0, g, .006); ns(Cx(.015, len - .06, E(cool, 2.6), 0, -drop - .056, 0, g, 12));
  for (const sx of [-1, 1]) B(.025, .035, .04, bm, sx * (len / 2 - .0125), -drop - .05, 0, g, .004);
  addLight(g, o, 0, -drop - .2, 0, cool, 10);
  return done(g, len, drop + .075, .07, { light: [0, -drop - .06, 0] });
}
const drum = (rt, rb, hh, warm, col, y, g, glowI = .7) => ns(mesh(gCyl(rt, rb, hh, 32, true), memo(MAT, `drum${col}${warm}${glowI}`, () => new THREE.MeshStandardMaterial({ color: col, map: weaveTex(), emissive: warm, emissiveIntensity: glowI, side: THREE.DoubleSide, roughness: .9 })), 0, y, 0, g));
/** Floor lamp with a fabric drum shade. */
export function floorLamp(o = {}) {
  const { h = 1.6, metal = BRASS, shade: sc = '#f3e8d6', warm = WARM } = o; const g = root(o), mm = metalM(metal, .35), shh = .28;
  C(.14, .15, .025, mm, 0, .0125, 0, g, 32); C(.011, .011, h - shh * .5, mm, 0, (h - shh * .5) / 2 + .02, 0, g, 12);
  drum(.17, .21, shh, warm, sc, h - shh / 2, g); ns(S(.045, E(warm, 3), 0, h - shh * .55, 0, g, 12));
  for (let i = 0; i < 3; i++) rod([0, h - shh * .1, 0], [Math.sin(i * 2.094) * .172, h - shh * .1, Math.cos(i * 2.094) * .172], .003, mm, g, 5);
  addLight(g, o, 0, h - .1, 0, warm, 8);
  return done(g, .42, h, .42, { light: [0, f4(h - shh * .55), 0] });
}
/** Table lamp (origin at the centre of its base: put it on a table top). */
export function tableLamp(o = {}) {
  const { h = .48, color = '#e7d6cf', shade: sc = '#f6eede', warm = WARM, metal = BRASS } = o; const g = root(o), bh = h * .5, shh = h * .38;
  lathe([[.055, 0], [.075, bh * .12], [.085, bh * .4], [.06, bh * .78], [.022, bh * .96], [.02, bh]], M(color, .3), 0, 0, 0, g, 28);
  C(.008, .008, h - bh - shh * .4, metalM(metal, .35), 0, bh + (h - bh - shh * .4) / 2, 0, g, 8);
  drum(.1, .14, shh, warm, sc, h - shh / 2, g); ns(S(.03, E(warm, 3), 0, h - shh * .6, 0, g, 10));
  addLight(g, o, 0, h - .08, 0, warm, 4);
  return done(g, .28, h, .28, { light: [0, f4(h - shh * .6), 0] });
}
/** Ceiling fan with a light kit. ORIGIN = ceiling attachment. `spin` rotates the blades (radians). */
export function ceilingFan(o = {}) {
  const { blades = 3, r = .66, drop = .32, color = '#f4f4f2', blade = WALNUT, lamp = true, warm = WARM, spin = .4 } = o;
  const g = root(o), bm = M(color, .45, .2), wm = wood(blade);
  C(.06, .045, .05, bm, 0, -.025, 0, g, 20); C(.012, .012, drop - .08, bm, 0, -.04 - (drop - .08) / 2, 0, g, 10);
  C(.1, .115, .07, bm, 0, -drop, 0, g, 28); C(.115, .08, .035, bm, 0, -drop - .052, 0, g, 28);
  const rg = sub(g, 0, -drop + .005, 0, 0, spin);
  for (let i = 0; i < blades; i++) { const ag = sub(rg, 0, 0, 0, 0, i * PI * 2 / blades); B(.14, .008, .045, bm, .16, 0, 0, ag);
    const bl = B(r - .2, .008, .125, wm, .2 + (r - .2) / 2, 0, 0, ag, .004); bl.rotation.x = .2; }
  if (lamp) { const bowl = mesh(memo(GEO, 'fanBowl', () => new THREE.SphereGeometry(.085, 20, 10, 0, PI * 2, PI / 2, PI / 2)), E(warm, 1.3, '#fff4e4'), 0, -drop - .065, 0, g); bowl.scale.y = .7; ns(bowl); }
  addLight(g, o, 0, -drop - .2, 0, warm, 10);
  return done(g, 2 * r, drop + .13, 2 * r, { light: [0, f4(-drop - .12), 0] });
}
/** Wall lamp. ORIGIN = on the wall surface at the back plate centre. variant: 'globe' | 'cone'. */
export function wallSconce(o = {}) {
  const { variant = 'globe', metal = BRASS, warm = WARM } = o; const g = root(o), mm = metalM(metal, .35);
  B(.085, .15, .016, mm, 0, 0, .008, g, .006); rod([0, -.01, .016], [0, -.01, .09], .008, mm, g, 8); rod([0, -.01, .09], [0, .05, .11], .008, mm, g, 8);
  if (variant === 'globe') { C(.03, .022, .03, mm, 0, .06, .11, g, 14); ns(S(.065, E(warm, 1.3, '#fff4e4'), 0, .135, .11, g, 20)); }
  else { lathe([[.02, .0], [.085, .11]], M('#2c2c30', .45, .3, { side: THREE.DoubleSide }), 0, .04, .11, g, 24); ns(S(.03, E(warm, 3), 0, .08, .11, g, 10)); }
  addLight(g, o, 0, .16, .32, warm, 2);
  return done(g, .14, .3, .18, { light: [0, .135, .11] });
}

// =====================================================================================================================
// PLANTS (indoor, in pots) — leaf cards with painted alpha textures, merged into one mesh per plant
// =====================================================================================================================
function leafTex(kind) {
  return memo(TEX, 'leaf' + kind, () => canvasTex(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); const cx = w / 2;
    const leaflet = (x0, y0, len, ang, wd) => { g.save(); g.translate(x0, y0); g.rotate(ang); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .4, -wd, len, 0); g.quadraticCurveTo(len * .4, wd, 0, 0); g.fill(); g.restore(); };
    if (kind === 'monstera' || kind === 'pothos') {
      const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, kind === 'pothos' ? '#4f9448' : '#27623a'); gr.addColorStop(1, kind === 'pothos' ? '#6fb45c' : '#3c8a49'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx, h * .9); g.bezierCurveTo(cx - 44, h * 1.0, 6, h * .96, 6, h * .64); g.bezierCurveTo(6, h * .3, cx - 54, h * .08, cx, 6);
      g.bezierCurveTo(cx + 54, h * .08, w - 6, h * .3, w - 6, h * .64); g.bezierCurveTo(w - 6, h * .96, cx + 44, h * 1.0, cx, h * .9); g.fill();
      if (kind === 'monstera') { g.globalCompositeOperation = 'destination-out';
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y = h * (.8 - i * .135); g.beginPath(); g.ellipse(cx + s * w * .37, y - 22, w * .18, 8, -s * .45, 0, 7); g.fill(); if (i < 4) { g.beginPath(); g.ellipse(cx + s * w * .12, y - 26, 12, 6, -s * .45, 0, 7); g.fill(); } } }
      g.globalCompositeOperation = 'source-atop'; g.strokeStyle = kind === 'pothos' ? 'rgba(222,232,150,.75)' : 'rgba(150,205,140,.7)'; g.lineCap = 'round';
      g.lineWidth = 5; g.beginPath(); g.moveTo(cx, h * .92); g.lineTo(cx, 12); g.stroke(); g.lineWidth = 2.5;
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = h * (.86 - i * .135); g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + s * w * .2, y - 34, cx + s * w * .45, y - 74); g.stroke(); }
      if (kind === 'pothos') { g.fillStyle = 'rgba(230,236,160,.5)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 22, 8 + rnd() * 10, rnd() * 3, 0, 7); g.fill(); } }
      g.globalCompositeOperation = 'source-over';
    } else if (kind === 'fiddle') {
      const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#2a6534'); gr.addColorStop(1, '#3b8443'); g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx, h - 4); g.bezierCurveTo(cx - 34, h * .84, cx - 78, h * .68, cx - 64, h * .55); g.bezierCurveTo(cx - 54, h * .46, 6, h * .42, 8, h * .23); g.bezierCurveTo(10, h * .06, cx - 54, 6, cx, 6);
      g.bezierCurveTo(cx + 54, 6, w - 10, h * .06, w - 8, h * .23); g.bezierCurveTo(w - 6, h * .42, cx + 54, h * .46, cx + 64, h * .55); g.bezierCurveTo(cx + 78, h * .68, cx + 34, h * .84, cx, h - 4); g.fill();
      g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(190,220,150,.8)'; g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, h); g.lineTo(cx, 14); g.stroke(); g.lineWidth = 2.6;
      for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const y = h * (.9 - i * .12); g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + s * w * .22, y - 22, cx + s * w * .46, y - 62); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
    } else if (kind === 'snake') {
      g.fillStyle = '#35603f'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 9 + rnd() * 16) { g.strokeStyle = `rgba(150,185,140,${.35 + rnd() * .4})`; g.lineWidth = 3 + rnd() * 6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y - 10 + rnd() * 20, w * .7, y - 10 + rnd() * 20, w, y + rnd() * 8); g.stroke(); }
      g.fillStyle = '#cfc35f'; g.fillRect(0, 0, w * .1, h); g.fillRect(w * .9, 0, w * .1, h);
    } else {                                                                              // 'frond' (palm) and 'fern'
      const fern = kind === 'fern', step = fern ? 12 : 16; g.strokeStyle = fern ? '#6a9a48' : '#7fa85a'; g.lineWidth = fern ? 4 : 6; g.beginPath(); g.moveTo(cx, h); g.lineTo(cx, 10); g.stroke();
      for (let y = h * .95; y > 12; y -= step) { const t = 1 - y / h, len = fern ? w * .47 * Math.min(1, t * 9) * Math.pow(1 - t, .75) + 6 : w * .48 * Math.min(1, .35 + t * 2.2) * Math.min(1, (1 - t) * 2.2 + .12);
        g.fillStyle = (fern ? ['#4f9440', '#5ea34a', '#458a3a'] : ['#3b8742', '#4a984d', '#33793b'])[Math.floor(rnd() * 3)];
        leaflet(cx, y, len, -(fern ? .35 : .62), fern ? 10 : 13); leaflet(cx, y + step * .4, len, PI + (fern ? .35 : .62), fern ? 10 : 13); }
    }
  }));
}
const leafMat = (kind) => memo(MAT, 'leafM' + kind, () => new THREE.MeshStandardMaterial({ map: leafTex(kind), alphaTest: kind === 'frond' || kind === 'fern' ? .3 : .45, side: THREE.DoubleSide, vertexColors: true, roughness: .6 }));
/** leaf strip growing along +y from the origin, face toward +z, tip bending toward +z (`droop`, radians), edges folded up by `fold` */
function bentCard(len, wid, { rows = 6, droop = .6, fold = .15, profile = null } = {}) {
  const pos = [], uv = [], idx = []; let y = 0, z = 0;
  for (let i = 0; i <= rows; i++) { const t = i / rows, a = droop * t; if (i) { const am = droop * (t - .5 / rows); y += Math.cos(am) * len / rows; z += Math.sin(am) * len / rows; }
    const hw = wid / 2 * (profile ? profile(t) : 1), ny = -Math.sin(a), nz = Math.cos(a), f = fold * hw;
    pos.push(-hw, y - f * ny, z - f * nz, 0, y, z, hw, y - f * ny, z - f * nz); uv.push(0, t, .5, t, 1, t); }
  for (let i = 0; i < rows; i++) for (let c = 0; c < 2; c++) { const a = i * 3 + c, b = a + 1, d = a + 3, e = a + 4; idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const STEM_MAT = () => M('#ffffff', .8, 0, { vertexColors: true });
function foliage(g, kind, H, ox, oz, y0) {
  const L = new Merge(), St = new Merge(), tint = () => new THREE.Color().setScalar(.74 + rnd() * .34), green = new THREE.Color('#5d8a45'), brown = new THREE.Color('#6b5038');
  const tube = (pts, r, col) => St.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 7, r, 5), null, col);
  if (kind === 'monstera') {
    const n = Math.round(9 + H * 5);
    for (let i = 0; i < n; i++) { const az = i * 2.4 + rnd() * .5, sn = Math.sin(az), cs = Math.cos(az), reach = (.14 + rnd() * .24) * H, ly = y0 + H * (.38 + rnd() * .5), len = H * (.42 + rnd() * .16);
      tube([[ox + sn * .02, y0 - .02, oz + cs * .02], [ox + sn * reach * .4, y0 + (ly - y0) * .62, oz + cs * reach * .4], [ox + sn * reach, ly, oz + cs * reach]], .005 + H * .003, green);
      L.add(bentCard(len, len * .84, { droop: .55, fold: .1 }), TM(ox + sn * reach, ly, oz + cs * reach, .9 + rnd() * .55, az, (rnd() - .5) * .3), tint()); }
  } else if (kind === 'fiddle') {
    const top = [ox + .03, y0 + H * .88, oz - .02]; tube([[ox, y0 - .02, oz], [ox - .015, y0 + H * .45, oz + .01], top], .009 + H * .006, brown);
    const n = Math.round(10 + H * 7);
    for (let i = 0; i < n; i++) { const t = .32 + .68 * i / (n - 1), az = i * 2.4, len = (.22 + rnd() * .1) * Math.min(1.3, H / 1.2 + .2), py = y0 + H * .88 * t;
      L.add(bentCard(len, len * .6, { droop: .45, fold: .12 }), TM(ox + Math.sin(az) * .015 + .03 * t, py, oz + Math.cos(az) * .015, Math.max(.12, 1.2 - t * .85 + (rnd() - .5) * .25), az, (rnd() - .5) * .2), tint()); }
  } else if (kind === 'snake') {
    const n = Math.round(9 + H * 6), prof = (t) => Math.min(1, .62 + t * 4) * (t > .72 ? Math.sqrt(Math.max(0, (1 - t) / .28)) : 1);
    for (let i = 0; i < n; i++) { const az = rnd() * 6.28, r0 = rnd() * .06, len = H * (.5 + rnd() * .5);
      L.add(bentCard(len, .05 + H * .03 + rnd() * .015, { rows: 5, droop: .1 + rnd() * .12, fold: .3, profile: prof }), TM(ox + Math.sin(az) * r0, y0 - .01, oz + Math.cos(az) * r0, .03 + rnd() * .2, az, (rnd() - .5) * .12), tint()); }
  } else if (kind === 'palm') {
    const canes = Math.round(4 + H);
    for (let c = 0; c < canes; c++) { const az = c * 2.4 + rnd(), sn = Math.sin(az), cs = Math.cos(az), hb = H * (.28 + rnd() * .3), rb = .04 + rnd() * .09, bx = ox + sn * rb, bz = oz + cs * rb;
      tube([[ox + sn * .03, y0 - .02, oz + cs * .03], [ox + sn * rb * .6, y0 + hb * .5, oz + cs * rb * .6], [bx, y0 + hb, bz]], .008 + H * .003, green);
      for (let k = 0; k < 2; k++) { const a2 = az + (k ? 1.3 + rnd() : -.2 + rnd() * .4), len = H * (.5 + rnd() * .22);
        L.add(bentCard(len, len * .5, { rows: 8, droop: 1.0 + rnd() * .4, fold: .32 }), TM(bx, y0 + hb, bz, .22 + rnd() * .5, a2, (rnd() - .5) * .2), tint()); } }
  } else {                                                                                // fern
    const n = Math.round(14 + H * 10);
    for (let i = 0; i < n; i++) { const az = i * 2.4 + rnd() * .6, len = H * (.85 + rnd() * .5);
      L.add(bentCard(len, len * .3, { rows: 7, droop: 1.1 + rnd() * .5, fold: .2 }), TM(ox + Math.sin(az) * .02, y0, oz + Math.cos(az) * .02, .35 + rnd() * .85, az, (rnd() - .5) * .3), tint()); }
  }
  mesh(L.build(), leafMat(kind === 'palm' ? 'frond' : kind), 0, 0, 0, g);
  if (St.n) mesh(St.build(), STEM_MAT(), 0, 0, 0, g);
}
const POT_COLORS = { terracotta: '#b9684a', white: '#f1eee8', black: '#2a2a2d', concrete: '#a9a6a0', basket: '#c9a66f', plum: PLUM, blush: BLUSH };
function potMesh(g, style, r, hh, x = 0, y = 0, z = 0) {
  const col = POT_COLORS[style] || style, m = style === 'basket' ? memo(MAT, 'basketM', () => new THREE.MeshStandardMaterial({ map: caneTex(), color: '#e0c08a', roughness: .9, side: THREE.DoubleSide })) : M(col, style === 'terracotta' || style === 'concrete' ? .9 : .3, 0, { side: THREE.DoubleSide });
  const prof = style === 'terracotta' ? [[r * .7, 0], [r * .94, hh * .8], [r * 1.05, hh * .8], [r * 1.05, hh], [r * .92, hh], [r * .92, hh * .88]]
    : style === 'concrete' ? [[r, 0], [r, hh], [r * .88, hh], [r * .88, hh * .88]]
    : style === 'basket' ? [[r * .74, 0], [r * 1.03, hh * .32], [r * 1.02, hh * .68], [r * .9, hh], [r * .8, hh], [r * .8, hh * .88]]
    : [[r * .72, 0], [r * .84, hh * .04], [r, hh], [r * .9, hh], [r * .9, hh * .88]];
  lathe(prof, m, x, y, z, g, 28); ns(C(r * .9, r * .9, .01, M('#3b2a20', 1), x, y + hh * .88, z, g, 20));
}
const PLANT_DEF = { monstera: [1.1, .3, .62], fiddle: [1.7, .36, .5], snake: [.9, .24, .58], palm: [1.8, .38, .5], fern: [.6, .2, .72], hanging: [1.0, .16, .7] };   // total h, pot h, pot r / pot h
/** Potted indoor plant. kind: 'monstera' | 'fiddle' | 'snake' | 'palm' | 'fern' | 'hanging'. h = total height incl. pot.
 *  pot: 'white' | 'terracotta' | 'black' | 'concrete' | 'basket' | 'plum' | 'blush' | any css colour.
 *  kind 'hanging': ORIGIN = ceiling hook; pot rim at y = −drop, vines trail down by up to `trail`. */
export function plant(o = {}) {
  const { kind = 'monstera', pot = kind === 'fern' ? 'terracotta' : kind === 'palm' ? 'basket' : 'white' } = o, def = PLANT_DEF[kind] || PLANT_DEF.monstera, h = o.h ?? def[0];
  const g = root(o);
  if (kind === 'hanging') {
    const { drop = .7, trail = .7 } = o, hh = .16, r = .11, yb = -drop - hh, cm = M('#d9c9a8', .9), L = new Merge(), St = new Merge(), green = new THREE.Color('#5d8a45');
    C(.012, .012, .02, metalM(BRASS, .4), 0, -.01, 0, g, 8); potMesh(g, pot, r, hh, 0, yb, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4; rod([0, -.02, 0], [Math.sin(a) * r, -drop, Math.cos(a) * r], .003, cm, g, 5); }
    for (let i = 0; i < 16; i++) { const az = rnd() * 6.28, len = .07 + rnd() * .03; L.add(bentCard(len, len * .85, { rows: 3, droop: .5, fold: .1 }), TM(Math.sin(az) * r * .5, -drop - .01 + rnd() * .04, Math.cos(az) * r * .5, .5 + rnd() * .9, az, (rnd() - .5) * .5), new THREE.Color().setScalar(.8 + rnd() * .3)); }
    for (let v = 0; v < 11; v++) { const az = v * 2.4 + rnd() * .5, sn = Math.sin(az), cs = Math.cos(az), Lv = .2 + rnd() * trail, sway = (rnd() - .5) * .08;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(sn * r * .5, -drop - .01, cs * r * .5), new THREE.Vector3(sn * r * 1.08, -drop + .015, cs * r * 1.08), new THREE.Vector3(sn * r * 1.22, -drop - Lv * .45, cs * r * 1.22), new THREE.Vector3(sn * r * 1.15 + sway, -drop - Lv, cs * r * 1.15 - sway)]);
      St.add(new THREE.TubeGeometry(curve, 10, .0028, 4), null, green);
      const nl = Math.max(3, Math.round(Lv / .05)); for (let k = 1; k <= nl; k++) { const p = curve.getPoint(k / nl), len = .06 + rnd() * .03;
        L.add(bentCard(len, len * .85, { rows: 3, droop: .4, fold: .1 }), TM(p.x, p.y, p.z, PI - .5 - rnd() * .7, az + (rnd() - .5) * 2.2, (rnd() - .5) * .6), new THREE.Color().setScalar(.8 + rnd() * .32)); } }
    mesh(L.build(), leafMat('pothos'), 0, 0, 0, g); mesh(St.build(), STEM_MAT(), 0, 0, 0, g);
    return done(g, .5, drop + hh + trail, .5, { bottom: f4(yb) });
  }
  const k = Math.min(1.5, Math.max(.6, h / def[0])), ph = def[1] * k, pr = ph * def[2];
  potMesh(g, pot, pr, ph); foliage(g, kind, h - ph * .88, 0, 0, ph * .88);
  const bb = localBox(g);                                                             // size = measured spread of the foliage
  return done(g, bb.max.x - bb.min.x, bb.max.y, bb.max.z - bb.min.z, { pot: { r: f4(pr), h: f4(ph) }, top: f4(bb.max.y) });
}
/** Long floor planter (trough) with mixed greenery. */
export function planter(o = {}) {
  const { w = 1.2, h = .55, d = .34, color = WHITE, kinds = ['snake', 'fern', 'monstera', 'fern'], plantH = .6, legs = true, metal = BLACK } = o;
  const g = root(o), lh = legs ? .12 : 0, mm = metalM(metal, .45);
  B(w, h - lh, d, anyMat(color, .55), 0, lh + (h - lh) / 2, 0, g, .012); ns(B(w - .04, .012, d - .04, M('#3b2a20', 1), 0, h + .001, 0, g));
  if (legs) for (const sx of [-1, 1]) { for (const sz of [-1, 1]) B(.025, lh, .025, mm, sx * (w / 2 - .06), lh / 2, sz * (d / 2 - .05), g); B(.025, .02, d - .1, mm, sx * (w / 2 - .06), .03, 0, g); }
  const n = Math.max(2, Math.round(w / .3));
  for (let i = 0; i < n; i++) { const kind = kinds[i % kinds.length], f = kind === 'fern' ? .55 : kind === 'snake' ? 1.15 : kind === 'palm' ? 1.5 : .85; foliage(g, kind, plantH * f * (.85 + rnd() * .3), (i - (n - 1) / 2) * (w - .2) / Math.max(1, n - 1), (rnd() - .5) * .04, h); }
  const bb = localBox(g);
  return done(g, w, bb.max.y, d, { top: h, spread: [f4(bb.max.x - bb.min.x), f4(bb.max.z - bb.min.z)] });
}

// =====================================================================================================================
// BACK OF HOUSE AND DETAILS
// =====================================================================================================================
const KRAFT = '#c49a6c';
function kraftTex() { return memo(TEX, 'kraft', () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(90,60,30,${.012 + rnd() * .012})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '90,60,30' : '255,240,215'},${.015 + rnd() * .025})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 40, 10 + rnd() * 26, rnd() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(80,50,25,${rnd() * .07})`; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } })); }
const kraftM = (c = KRAFT) => memo(MAT, 'kraft' + c, () => new THREE.MeshStandardMaterial({ color: c, map: kraftTex(), roughness: .9 }));
function shipLabelTex(i) { return memo(TEX, 'shipl' + i, () => canvasTex(256, 176, (g, w, h) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#18181a';
  g.fillRect(0, 0, w, 30); g.fillStyle = '#fff'; g.font = `700 20px ${FONT_SANS}`; g.textBaseline = 'middle'; g.fillText(['EXPRESS POST', 'FAST DELIVERY', 'COURIER'][i % 3], 10, 16); g.fillStyle = '#18181a';
  g.font = `600 15px ${FONT_SANS}`; g.fillText('Deliver To:', 10, 46); for (let k = 0; k < 3; k++) g.fillRect(10, 60 + k * 13, 110 + ((k * 37 + i * 23) % 70), 5);
  g.font = `700 30px ${FONT_SANS}`; g.fillText(['BGI', 'KUL', 'SHA'][i % 3] + '-4' + (3 + i) + '0', 150, 62);
  let x = 10; while (x < w - 12) { const bw = 1 + Math.floor(rnd() * 4); g.fillRect(x, 110, bw, 46); x += bw + 1 + Math.floor(rnd() * 3); } g.font = `500 11px ${FONT_SANS}`; g.fillText('AB' + (104300 + i * 7) + 'MY', 10, 166); })); }
function cartonPrintTex() { return memo(TEX, 'cprint', () => canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); const ink = 'rgba(74,44,26,.85)'; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 6; g.lineJoin = 'round';
  g.strokeRect(14, 30, 300, 196); g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 44px ${FONT_SANS}`; g.fillText('FRAGILE', 164, 92); g.font = `600 24px ${FONT_SANS}`; g.fillText('HANDLE WITH CARE', 164, 148); g.font = `500 20px ${FONT_SANS}`; g.fillText('THIS SIDE UP', 164, 194);
  for (const x of [380, 452]) { g.beginPath(); g.moveTo(x, 210); g.lineTo(x, 70); g.stroke(); g.beginPath(); g.moveTo(x - 26, 100); g.lineTo(x, 60); g.lineTo(x + 26, 100); g.closePath(); g.fill(); } g.fillRect(350, 216, 132, 8); })); }
/** one shipping carton (3 draw calls): body, tape band over the top, front print or label. Origin = centre of the bottom face. */
function carton(g, w, h, d, x, y, z, ry = 0, kind = 0, tape = '#dcc79a', color = KRAFT) {
  const c = sub(g, x, y, z, 0, ry); B(w, h, d, kraftM(color), 0, h / 2, 0, c);
  ns(B(w + .003, .07, .05, M(tape, .35), 0, h - .035 + .0015, 0, c));
  if (kind === 1) face(cartonPrintTex(), Math.min(w * .8, .36), Math.min(w * .8, .36) / 2, 0, h * .48, d / 2 + .001, c, { alpha: .3, rough: .9 });
  else if (kind >= 2) { const lw = Math.min(w * .5, .15); face(shipLabelTex(kind), lw, lw * .69, -w * .12, h * .55, d / 2 + .001, c, { rough: .5 }); }
  return c;
}
/** Stack of shipping cartons (some taped with printed handling marks, some with generic courier labels). Faces +z. */
export function cartonStack(o = {}) {
  const { n = 6, size = [.5, .34, .4], tape = '#dcc79a', color = KRAFT, messy = .5 } = o;
  const g = root(o), [bw, bh, bd] = size, cols = Math.max(1, Math.ceil(n / 3)), tops = []; let left = n, H = 0;
  for (let c = 0; c < cols; c++) { const k = Math.min(left, c === cols - 1 ? left : (c % 2 ? 2 : 3)); let y = 0; const x = (c - (cols - 1) / 2) * (bw + .03);
    for (let i = 0; i < k; i++) { const sc = i === 0 ? 1 : .82 + rnd() * .18, hh = bh * (i === 0 ? 1 : .7 + rnd() * .4);
      carton(g, bw * sc, hh, bd * sc, x + (i ? (rnd() - .5) * .05 * messy : 0), y, (i ? (rnd() - .5) * .05 * messy : 0), (i ? (rnd() - .5) * .5 * messy : (rnd() - .5) * .08 * messy), (c * 2 + i) % 4, tape, shade(color, (rnd() - .5) * .05)); y += hh; left--; }
    tops.push([f4(x), f4(y), 0]); H = Math.max(H, y); }
  return done(g, cols * (bw + .03), H, bd, { tops });
}
/** Platform trolley (push handle on the −z side). `load` = number of cartons on the deck. */
export function trolley(o = {}) {
  const { w = .6, d = .9, color = '#2f5d8a', metal = STEEL, load = 0 } = o;
  const g = root(o), mm = metalM(metal, .4), dk = .17, rub = M('#1c1c1e', .9), hy = .9, hz = -d / 2 + .03;
  B(w, .035, d, M(color, .5, .3), 0, dk - .0175, 0, g, .012); ns(B(w - .04, .004, d - .04, rub, 0, dk + .002, 0, g));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (w / 2 - .08), z = sz * (d / 2 - .1); Cx(.05, .028, rub, x, .05, z, g, 18); Cx(.02, .034, mm, x, .05, z, g, 10); B(.045, .06, .05, mm, x, dk - .065, z, g, .004); }
  for (const sx of [-1, 1]) rod([sx * (w / 2 - .04), dk, hz], [sx * (w / 2 - .04), hy, hz], .013, mm, g, 10);
  Cx(.013, w - .08 + .026, mm, 0, hy, hz, g, 10); Cx(.017, w * .45, rub, 0, hy, hz, g, 12);
  let y = dk + .004; for (let i = 0; i < load; i++) { const hh = .3 - (i % 2) * .06; carton(g, .46 - i * .03, hh, .38 - i * .02, (rnd() - .5) * .03, y, .08, (rnd() - .5) * .2, (i + 1) % 4); y += hh; }
  return done(g, w, hy + .015, d, { handle: [0, hy, hz], deck: dk + .004, pusher: { x: 0, z: -d / 2 - .35, ry: 0 } });
}
/** Open metal rack holding courier parcels that wait for the rider. `fill` 0–1 = how full. */
export function parcelShelf(o = {}) {
  const { w = 1.2, h = 1.8, d = .45, levels = 4, metal = '#3a3d42', shelf = OAK, fill = .8, label = 'RIDER PICKUP', labelSub = 'Parcels ready for delivery' } = o;
  const g = root(o), mm = metalM(metal, .5), sm = wood(shelf), lv = [], step = (h - .18) / levels, mail = ['#d8d8dc', '#f3efe8', '#2c2c30', BLUSH, '#8fa7bd'];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(.035, h, .035, mm, sx * (w / 2 - .0175), h / 2, sz * (d / 2 - .0175), g);
  for (let i = 0; i < levels; i++) { const y = .16 + i * step; lv.push(f4(y + .011)); B(w - .04, .022, d - .02, sm, 0, y, 0, g, .003);
    for (const sz of [-1, 1]) B(w - .07, .035, .012, mm, 0, y - .028, sz * (d / 2 - .012), g); for (const sx of [-1, 1]) B(.012, .035, d - .07, mm, sx * (w / 2 - .012), y - .028, 0, g);
    let x = -w / 2 + .07; const clear = step - .08;
    while (x < w / 2 - .2) { if (rnd() > fill) { x += .15 + rnd() * .15; continue; }
      if (rnd() < .6) { const pw = .2 + rnd() * .16, ph = Math.min(clear, .12 + rnd() * .2), pd = Math.min(d - .08, .22 + rnd() * .14); if (x + pw > w / 2 - .05) break;
        carton(g, pw, ph, pd, x + pw / 2, y + .011, d / 2 - .04 - pd / 2 - rnd() * .03, (rnd() - .5) * .12, 2 + Math.floor(rnd() * 3)); x += pw + .02 + rnd() * .05; }
      else { const pw = .22 + rnd() * .1, ph = .035 + rnd() * .03, pd = .28, k = 1 + Math.floor(rnd() * 3); if (x + pw > w / 2 - .05) break;
        for (let j = 0; j < k && (j + 1) * ph < clear; j++) { const m = sub(g, x + pw / 2 + (rnd() - .5) * .02, y + .011 + j * ph, d / 2 - .05 - pd / 2, 0, (rnd() - .5) * .25); B(pw, ph, pd, M(mail[Math.floor(rnd() * mail.length)], .45), 0, ph / 2, 0, m, ph * .45);
          if (j === k - 1) face(shipLabelTex(Math.floor(rnd() * 5)), .1, .069, 0, ph + .0006, .02, m, { rx: -PI / 2, rough: .5 }); }
        x += pw + .02 + rnd() * .05; } } }
  rod([-w / 2 + .02, .2, -d / 2 + .01], [w / 2 - .02, h - .1, -d / 2 + .01], .005, mm, g, 6); rod([w / 2 - .02, .2, -d / 2 + .01], [-w / 2 + .02, h - .1, -d / 2 + .01], .005, mm, g, 6);
  if (label) panel(signCanvas(label, labelSub, { w: Math.min(w - .1, .9), h: .16, bg: PLUM, color: CREAM, accent: GOLD }), Math.min(w - .1, .9), .16, { parent: g, y: h - .08, z: d / 2 + .006, depth: .012, edge: PLUM_DARK });
  return done(g, w, h, d, { levels: lv, innerW: f4(w - .08), innerD: f4(d - .04), rider: { x: 0, z: d / 2 + .6, ry: PI } });
}
/** Wall-mounted split air-conditioner (indoor unit). ORIGIN = centre of the unit on the wall surface (back at z = 0). */
export function aircon(o = {}) {
  const { w = .9, color = '#f6f6f3', pipe = 0 } = o; const g = root(o), bm = M(color, .35), hh = .29, dd = .21;
  B(w, hh, dd, bm, 0, 0, dd / 2, g, .045); ns(B(w - .1, .006, dd - .09, M('#3a3a3e', .7), 0, hh / 2 + .001, dd / 2 - .01, g));
  ns(B(w - .04, .003, .003, M('#cfcfcc', .5), 0, hh * .12, dd + .0005, g)); const fl = B(w - .09, .012, .075, M(shade(color, -.04), .35), 0, -hh / 2 + .035, dd - .03, g, .005); fl.rotation.x = .55;
  ns(B(w - .12, .03, .05, M('#2a2a2e', .8), 0, -hh / 2 + .028, dd - .07, g)); ns(B(.035, .012, .002, E('#7fe0a0', 1.6, '#223'), w / 2 - .12, -hh * .12, dd + .0006, g));
  if (pipe > 0) B(.07, pipe, .055, bm, w / 2 - .06, hh / 2 + pipe / 2 - .02, .0275, g, .008);
  return done(g, w, hh, dd, { outlet: [0, -hh / 2, dd - .04] });
}
function drawClockCanvas(g, w, hr, mn, face2, ink) {
  const c = w / 2; g.fillStyle = face2; g.fillRect(0, 0, w, w); g.fillStyle = ink; g.strokeStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) { const a = i / 60 * PI * 2, big = i % 5 === 0; g.lineWidth = big ? 7 : 2.5; g.beginPath(); g.moveTo(c + Math.sin(a) * 226, c - Math.cos(a) * 226); g.lineTo(c + Math.sin(a) * (big ? 198 : 212), c - Math.cos(a) * (big ? 198 : 212)); g.stroke(); }
  g.font = `600 58px ${FONT_SANS}`; for (let i = 1; i <= 12; i++) { const a = i / 12 * PI * 2; g.fillText(String(i), c + Math.sin(a) * 160, c - Math.cos(a) * 160 + 3); }
  g.font = `600 20px ${FONT_SERIF}`; g.fillStyle = PLUM; g.fillText('Ayasha Blooms', c, c + 78); g.strokeStyle = ink; g.lineCap = 'round';
  const hand = (a, len, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(c - Math.sin(a) * len * .15, c + Math.cos(a) * len * .15); g.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); g.stroke(); };
  hand((hr % 12 + mn / 60) / 12 * PI * 2, 118, 13, ink); hand(mn / 60 * PI * 2, 182, 8, ink); hand(((mn * 7) % 60) / 60 * PI * 2, 196, 3, '#c0443c'); g.fillStyle = ink; g.beginPath(); g.arc(c, c, 12, 0, 7); g.fill();
}
/** Round wall clock. ORIGIN = centre on the wall surface. time = [hour, minute]. */
export function wallClock(o = {}) {
  const { r = .17, frame = BLACK, face: fc = '#fbf8f2', ink = '#26222a', time = [2, 41] } = o; const g = root(o), fm = frame === BRASS || frame === GOLD ? metalM(frame, .3) : isDark(frame) ? M(frame, .4, .3) : wood(frame);
  const tex = canvasTex(512, 512, (ctx, w) => drawClockCanvas(ctx, w, time[0], time[1], fc, ink));
  Cz(r, .03, fm, 0, 0, .015, g, 40); const d = mesh(memo(GEO, 'circ' + f4(r), () => new THREE.CircleGeometry(r * .9, 48)), texMat(tex, { roughness: .5 }), 0, 0, .0306, g); d.castShadow = false;
  ns(mesh(memo(GEO, 'tor' + f4(r), () => new THREE.TorusGeometry(r * .94, r * .06, 10, 48)), fm, 0, 0, .03, g));
  g.userData.clock = { tex, face: fc, ink, hr: time[0], mn: time[1] };
  return done(g, 2 * r, 2 * r, .04, {});
}
export function updateWallClock(clockGroup, hr, mn) {
  const st = clockGroup?.userData?.clock;
  if (!st?.tex?.image) return;
  if (st.hr === hr && st.mn === mn) return;
  st.hr = hr; st.mn = mn;
  const c = st.tex.image;
  drawClockCanvas(c.getContext('2d'), c.width, hr, mn, st.face, st.ink);
  st.tex.needsUpdate = true;
}
/** cheap stand-in for a reflection: soft "ceiling / wall / floor" gradient with two diagonal sheen streaks */
function mirrorTex() { return memo(TEX, 'mirrorFake', () => canvasTex(256, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f4f6f6'); gr.addColorStop(.3, '#e3e8e9'); gr.addColorStop(.62, '#cfd6d8'); gr.addColorStop(.8, '#c3c2bb'); gr.addColorStop(1, '#b3a797'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.save(); g.rotate(-.5); for (const [x, ww, a] of [[-40, 34, .2], [20, 12, .14], [150, 60, .1]]) { const s2 = g.createLinearGradient(x, 0, x + ww, 0); s2.addColorStop(0, 'rgba(255,255,255,0)'); s2.addColorStop(.5, `rgba(255,255,255,${a})`); s2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s2; g.fillRect(x, -200, ww, 1200); } g.restore(); })); }
const mirrorM = () => memo(MAT, 'mirror', () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: mirrorTex(), metalness: .5, roughness: .08, envMapIntensity: 1.1, emissive: '#ffffff', emissiveMap: mirrorTex(), emissiveIntensity: .3 }));
/** Mirror. shape 'rect' | 'round' (w = diameter). ORIGIN = centre on the wall surface; with `lean: true` ORIGIN = floor at the wall
 *  and the mirror stands on the floor leaning back against the wall (full-length dressing mirror).
 *  reflect: true = real planar reflection (the scene is rendered once more per visible mirror and frame; `res` = texture pixels along the longer side). */
export function mirror(o = {}) {
  const { shape = 'rect', w = shape === 'round' ? .7 : .6, h = shape === 'round' ? w : 1.6, frame = BRASS, lean = false, reflect = false, res = 1024 } = o;
  const g = root(o), fm = frame === BRASS || frame === GOLD || frame === STEEL ? metalM(frame, .3) : isDark(frame) ? M(frame, .4, .3) : wood(frame, true), a = lean ? .1 : 0;
  const b = lean ? sub(g, 0, 0, Math.sin(a) * h + .03, -a) : g, cy = lean ? h / 2 : 0, fw = .022, round = shape === 'round';
  if (round) { Cz(w / 2, .02, fm, 0, cy, .01, b, 48); ns(mesh(memo(GEO, 'tor' + f4(w / 2) + 'm', () => new THREE.TorusGeometry(w / 2 - .006, .009, 8, 64)), fm, 0, cy, .02, b)); }
  else B(w, h, .024, fm, 0, cy, .012, b, .005);
  const geo = round ? memo(GEO, 'mcirc' + f4(w / 2 - fw), () => new THREE.CircleGeometry(w / 2 - fw, 48)) : gPlane(w - 2 * fw, h - 2 * fw), zg = round ? .0235 : .0275;
  if (!round) ns(B(w - 2 * fw + .008, h - 2 * fw + .008, .002, M('#17171a', .5), 0, cy, .0232, b));                // shadow gap between frame and glass
  let pane;
  if (reflect) { const pw = round ? w : w - 2 * fw, phh = round ? w : h - 2 * fw, k = res / Math.max(pw, phh);                 // `res` = pixels along the longer side
    pane = new Reflector(geo, { textureWidth: Math.max(64, Math.round(pw * k)), textureHeight: Math.max(64, Math.round(phh * k)), color: '#e9efee' }); pane.position.set(0, cy, zg); b.add(pane); }
  else pane = mesh(geo, mirrorM(), 0, cy, zg, b);
  pane.castShadow = false; pane.receiveShadow = false;
  return done(g, w, h, lean ? Math.sin(a) * h + .06 : .026, { viewer: { x: 0, z: 1.1, ry: PI } });
}
function matTex(text, subText, color, ink) { return memo(TEX, `mat${text}${subText}${color}${ink}`, () => canvasTex(1024, 680, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '60,35,15' : '255,225,175'},${.05 + rnd() * .16})`; g.fillRect(rnd() * w, rnd() * h, 2, 3 + rnd() * 5); }
  g.strokeStyle = ink; g.lineWidth = 16; rr(g, 46, 46, w - 92, h - 92, 26); g.stroke(); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = text.split(' '), lines = words.length > 1 && text.length > 9 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
  let fs = lines.length > 1 ? 168 : 200; const fit = () => { g.font = `700 ${fs}px ${FONT_SANS}`; return Math.max(...lines.map(l => g.measureText(l).width)); }; while (fit() > w * .78) fs *= .94;
  const y0 = subText ? h * .43 : h * .5; lines.forEach((l, i) => g.fillText(l, w / 2, y0 + (i - (lines.length - 1) / 2) * fs * 1.08));
  if (subText) { g.font = `italic 600 70px ${FONT_SERIF}`; g.fillText(subText, w / 2, h * .82); } })); }
/** Coir doormat with printed text. The text reads correctly for someone standing on the +z side (walking toward −z). */
export function doormat(o = {}) {
  const { text = 'WELCOME', sub: subText = 'come on in', w = .9, d = .6, color = '#b08552', ink = '#2b1a12' } = o; const g = root(o);
  ns(B(w, .006, d, M('#1c1c1e', .9), 0, .003, 0, g)); ns(B(w - .03, .012, d - .03, M(shade(color, -.08), 1), 0, .012, 0, g));
  face(matTex(text, subText, color, ink), w - .03, d - .03, 0, .0183, 0, g, { rx: -PI / 2, rough: 1 }).receiveShadow = true;
  return done(g, w, .018, d, {});
}
/** Waste bin. variant 'pedal' (lidded, steel or coloured) | 'open' (tapered open top with a liner). */
export function bin(o = {}) {
  const { variant = 'pedal', color = variant === 'pedal' ? STEEL : '#3a3d42', h = variant === 'pedal' ? .44 : .36, r = variant === 'pedal' ? .135 : .14 } = o;
  const g = root(o), bm = color === STEEL || color === BRASS ? metalM(color, .32) : M(color, .45, .1, { side: THREE.DoubleSide }), blk = M('#1c1c1e', .7);
  if (variant === 'pedal') { C(r + .004, r + .006, .03, blk, 0, .015, 0, g, 28); C(r, r, h - .07, bm, 0, .03 + (h - .07) / 2, 0, g, 32); C(r + .003, r + .003, .012, blk, 0, h - .046, 0, g, 28);
    lathe([[r + .002, 0], [r * .96, .02], [r * .6, .037], [0, .042]], bm, 0, h - .04, 0, g, 32); B(.07, .012, .06, blk, 0, .02, r + .028, g, .004); B(.03, .01, .04, blk, 0, .02, r, g); }
  else { lathe([[r * .74, 0], [r * .78, .008], [r, h], [r * .96, h], [r * .75, .012]], bm, 0, 0, 0, g, 28); ns(lathe([[r * .95, h - .05], [r * 1.015, h - .012], [r * 1.02, h + .004], [r * .97, h + .006], [r * .94, h - .03]], M('#e9e9ec', .5, 0, { side: THREE.DoubleSide }), 0, 0, 0, g, 28)); }
  return done(g, 2 * r, h, 2 * r, { top: h });
}
/** Floor-standing bottled water dispenser (hot / cold taps). */
export function waterDispenser(o = {}) {
  const { color = '#f4f4f1', bottle = true } = o; const g = root(o), bm = M(color, .35), dk = M('#2a2a2e', .5), bh = .98, w = .31, d = .33;
  B(w, bh, d, bm, 0, bh / 2, 0, g, .025); ns(B(w - .05, .25, .012, dk, 0, bh - .2, d / 2 + .0005, g, .006)); ns(B(w - .06, .43, .004, M(shade(color, -.035), .4), 0, .28, d / 2 + .0015, g, .004)); B(.012, .09, .012, metalM(STEEL, .3), w / 2 - .06, .42, d / 2 + .008, g, .004);
  for (const [sx, c] of [[-1, '#2f6fd0'], [1, '#d0392f']]) { B(.03, .035, .03, M('#e8e8e8', .4), sx * .06, bh - .2, d / 2 + .02, g, .006); B(.036, .012, .045, M(c, .4), sx * .06, bh - .176, d / 2 + .03, g, .004); C(.008, .006, .025, M('#e8e8e8', .4), sx * .06, bh - .228, d / 2 + .024, g, 8); ns(S(.005, E(c, 2), sx * .06, bh - .11, d / 2 + .007, g, 6)); }
  B(w - .08, .012, .07, M('#b9b9bd', .4, .6), 0, bh - .335, d / 2 + .03, g, .004); C(.07, .09, .04, bm, 0, bh + .02, 0, g, 24);
  if (bottle) { const wm = memo(MAT, 'waterB', () => new THREE.MeshStandardMaterial({ color: '#8cc3ee', transparent: true, opacity: .62, roughness: .08, depthWrite: false }));
    ns(lathe([[.028, 0], [.03, .05], [.09, .1], [.135, .14], [.135, .21], [.128, .22], [.135, .23], [.135, .32], [.128, .33], [.135, .34], [.135, .4], [.11, .425], [0, .43]], wm, 0, bh + .005, 0, g, 28)); }
  return done(g, w, bh + (bottle ? .44 : .04), d + .06, { user: { x: 0, z: d / 2 + .5, ry: PI } });
}
/** Fire extinguisher. mount 'wall' (ORIGIN = floor at the wall; hangs on a bracket with a sign plate above) | 'floor' (stands on the floor). */
export function fireExtinguisher(o = {}) {
  const { mount = 'wall', sign = true, color = '#c8201c' } = o; const g = root(o), wall = mount === 'wall', y0 = wall ? .72 : 0, z0 = wall ? .085 : 0, rm = M(color, .28, .25), blk = M('#1c1c1e', .5), b = sub(g, 0, y0, z0);
  lathe([[.0, 0], [.06, 0], [.068, .012], [.068, .33], [.06, .375], [.04, .41], [.024, .425], [.024, .45]], rm, 0, 0, 0, b, 24); ns(C(.0688, .0688, .13, M('#f3efe6', .5), 0, .2, 0, b, 24)); ns(C(.0692, .0692, .03, M('#26222a', .5), 0, .23, 0, b, 24));
  C(.022, .026, .04, metalM(BRASS, .35), 0, .465, 0, b, 12); B(.03, .012, .13, blk, 0, .492, .04, b, .004); const lv = B(.03, .01, .13, rm, 0, .522, .045, b, .004); lv.rotation.x = -.22; ns(Cz(.016, .012, M('#f1f1f1', .4), 0, .465, .027, b, 12));
  ns(mesh(memo(GEO, 'fxHose', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.02, .465, 0], [-.07, .47, .01], [-.088, .38, .02], [-.08, .2, .02], [-.078, .1, .02]].map(p => new THREE.Vector3(...p))), 16, .009, 6)), blk, 0, 0, 0, b)); C(.012, .016, .05, blk, -.078, .08, .02, b, 8);
  if (wall) { B(.05, .3, .008, metalM(STEEL, .4), 0, y0 + .3, .004, g); B(.15, .025, .07, metalM(STEEL, .4), 0, y0 + .3, .04, g, .004);
    if (sign) panel(signCanvas('FIRE EXTINGUISHER', 'Emergency Use Only', { w: .3, h: .12, bg: '#c8201c', color: '#ffffff', accent: '#ffffff' }), .3, .12, { parent: g, y: y0 + .75, z: .004, depth: .006, edge: '#8d1512' }); }
  else C(.075, .08, .012, blk, 0, .006, 0, g, 20);
  return done(g, wall ? .3 : .16, y0 + (wall && sign ? .81 : .53), .16, {});
}
/** Security camera. variant 'dome' (ORIGIN = ceiling surface) | 'bullet' (ORIGIN = on the wall surface, looks toward +z and down). */
export function cctv(o = {}) {
  const { variant = 'dome', color = '#f2f2ef', tilt = .45, pan = 0 } = o; const g = root(o), bm = M(color, .4);
  if (variant === 'dome') { C(.062, .068, .03, bm, 0, -.015, 0, g, 28); ns(mesh(memo(GEO, 'cctvDome', () => new THREE.SphereGeometry(.05, 24, 12, 0, PI * 2, PI / 2, PI / 2)), M('#17171a', .08, .4), 0, -.03, 0, g)); ns(S(.004, E('#ff3322', 2), .03, -.062, .03, g, 6));
    return done(g, .136, .08, .136, {}); }
  B(.07, .07, .012, bm, 0, 0, .006, g, .006); rod([0, 0, .01], [0, -.01, .09], .011, bm, g, 8); const h = sub(sub(g, 0, -.01, .09, 0, pan), 0, 0, 0, tilt);
  Cz(.036, .16, bm, 0, 0, .06, h, 20); B(.082, .006, .2, bm, 0, .039, .07, h, .002); ns(Cz(.03, .004, M('#141416', .1, .5), 0, 0, .1405, h, 20)); ns(S(.004, E('#ff3322', 2), .018, -.018, .142, h, 6));
  return done(g, .09, .14, .28, {});
}
function clothGeo(wFlat, wHang, h, seedK) {
  const folds = Math.max(2, Math.round(wHang / .125)), nu = folds * 8, nv = 5, pos = [], uv = [], idx = [], amp = Math.min(.05, wHang / folds / PI * Math.sqrt(Math.max(.04, wFlat / wHang - 1)));
  for (let j = 0; j <= nv; j++) { const v = j / nv; for (let i = 0; i <= nu; i++) { const u = i / nu, ph = u * folds * 2 * PI + seedK;
    pos.push((u - .5) * wHang * (1 + (1 - v) * .03) + Math.sin(ph * .5 + v * 2) * .006, v * h, Math.sin(ph) * amp * (.7 + .3 * (1 - v)) + Math.sin(ph * .37 + 1) * amp * .3); uv.push(u * wFlat, v * h); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; idx.push(a, b, c, b, e, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
/** Curtain on a rod. ORIGIN = floor at the wall, centre of the opening (cloth hangs at z ≈ 0.09). open: 0 = closed … 1 = fully gathered at both sides.
 *  panels: 2 (parts in the middle) | 1 (gathers to the −x side). sheer: true = translucent voile. */
export function curtain(o = {}) {
  const { w = 1.8, h = 2.4, color = '#e9dfd2', open = .35, panels = 2, sheer = false, metal = BRASS, rodOn = true } = o;
  const g = root(o), mm = metalM(metal, .35), z = .09, ry = h - .05, cm = fabric(color, sheer ? { side: THREE.DoubleSide, transparent: true, opacity: .55, depthWrite: false } : { side: THREE.DoubleSide });
  const flat = w / panels * 1.25, hang = Math.max(.14 * flat, (w / panels) * (1 - open * .88));
  for (let p = 0; p < panels; p++) { const sx = panels === 1 ? -1 : (p ? 1 : -1), cx = sx * (w / 2 - hang / 2); const c = mesh(clothGeo(flat, hang, ry - .035, p * 1.7), cm, cx, .015, z, g); if (sheer) c.castShadow = false; }
  if (rodOn) { Cx(.012, w + .16, mm, 0, ry, z, g, 12); for (const sx of [-1, 1]) { S(.022, mm, sx * (w / 2 + .09), ry, z, g, 12); rod([sx * (w / 2 + .03), ry, 0], [sx * (w / 2 + .03), ry, z], .007, mm, g, 6); C(.02, .02, .006, mm, sx * (w / 2 + .03), ry, .003, g, 12).rotation.x = PI / 2; } }
  return done(g, w + .2, h, z + .08, { rod: ry });
}
/** Free-standing screen to divide zones. style 'slat' (vertical timber slats) | 'glass' (black steel grid with glass) | 'panel' (folding screen of upholstered leaves). */
export function partition(o = {}) {
  const { style = 'slat', w = 1.8, h = style === 'panel' ? 1.75 : 2.0, color = style === 'glass' ? BLACK : style === 'panel' ? '#d9c8b8' : OAK, frame = style === 'panel' ? WALNUT : color, fold = .32 } = o; const g = root(o);
  if (style === 'panel') { const n = Math.max(2, Math.round(w / .55)), lw = w / n / Math.cos(fold), wm = wood(frame, true), fm = fabric(color), dz = Math.sin(fold) * lw / 2;
    for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, lg = sub(g, -w / 2 + (i + .5) * (w / n), 0, 0, 0, s * fold);
      for (const sx of [-1, 1]) B(.03, h, .028, wm, sx * (lw / 2 - .015), h / 2, 0, lg, .004); for (const y of [.09, h - .02]) B(lw - .06, .04, .028, wm, 0, y, 0, lg, .004); B(lw - .06, h - .15, .014, fm, 0, .11 + (h - .15) / 2, 0, lg, .004); }
    return done(g, w, h, 2 * dz + .03, {}); }
  const metalF = style === 'glass', fm = metalF ? metalM(frame, .45) : wood(frame, true), t = metalF ? .035 : .05;
  for (const sx of [-1, 1]) { B(t, h, t, fm, sx * (w / 2 - t / 2), h / 2, 0, g, .003); B(t + .02, .018, .42, fm, sx * (w / 2 - t / 2), .009, 0, g, .004); }
  B(w - 2 * t, t, t, fm, 0, h - t / 2, 0, g, .003); B(w - 2 * t, t, t, fm, 0, .08 + t / 2, 0, g, .003);
  if (style === 'slat') { const iw = w - 2 * t, n = Math.max(3, Math.floor(iw / .075)), pitch = iw / n, sh = h - .08 - 2 * t, im = new THREE.InstancedMesh(gBox(.028, sh, .044), wood(color, true), n), m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m4.makeTranslation(-iw / 2 + pitch * (i + .5), .08 + t + sh / 2, 0); im.setMatrixAt(i, m4); } im.castShadow = im.receiveShadow = true; g.add(im); }
  else { const iw = w - 2 * t, cols = Math.max(1, Math.round(iw / .6)), y1 = .08 + t, ih = h - t - y1, kick = .55;
    for (let i = 1; i < cols; i++) B(.022, ih, .03, fm, -iw / 2 + i * iw / cols, y1 + ih / 2, 0, g); for (const y of [kick, kick + (ih - kick + y1) * .5]) B(iw, .022, .03, fm, 0, y, 0, g);
    ns(B(iw, ih - (kick - y1), .006, glassM(.18), 0, kick + (h - t - kick) / 2, 0, g)); B(iw, kick - y1 - .011, .012, M(shade(isDark(frame) ? '#2a2a2e' : frame, .03), .5, .4), 0, y1 + (kick - y1) / 2, 0, g); }
  return done(g, w, h, .42, {});
}

// =====================================================================================================================
// EXTRAS — queue posts and shelf dressing
// =====================================================================================================================
/** Queue barrier: `n` posts along x joined by ropes. Origin = centre of the row. */
export function queuePosts(o = {}) {
  const { n = 3, gap = 1.4, metal = BRASS, rope = PLUM, h = .95 } = o; const g = root(o), mm = metalM(metal, .3), rm = fabric(rope);
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap; lathe([[.16, 0], [.16, .012], [.05, .035], [.026, .05]], mm, x, 0, 0, g, 28); C(.024, .024, h - .09, mm, x, .05 + (h - .09) / 2, 0, g, 16); S(.04, mm, x, h - .01, 0, g, 16); C(.03, .03, .012, mm, x, h - .075, 0, g, 16);
    if (i < n - 1) { const a = x + .03, b = x + gap - .03, pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector3(a + (b - a) * t, h - .075 - Math.sin(t * PI) * .16, 0)); }
      mesh(memo(GEO, `rope${f4(gap)}${f4(h)}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p.x - x, p.y, 0))), 16, .016, 8)), rm, x, 0, 0, g); } }
  return done(g, (n - 1) * gap + .32, h + .03, .32, {});
}
/** Row of upright books for a shelf. Origin = centre of the row on the shelf surface, spines toward +z. */
export function books(o = {}) {
  const { n = 8, colors = [PLUM, '#e9d9c4', '#3f5a6b', BLUSH, '#c9a24b', '#f3efe8', '#56705a', '#2c2c30'], lean = true } = o; const g = root(o); let x = 0; const items = [];
  for (let i = 0; i < n; i++) { const t = .018 + rnd() * .028, hh = .17 + rnd() * .09, dd = .13 + rnd() * .05; items.push([x + t / 2, t, hh, dd, colors[Math.floor(rnd() * colors.length)]]); x += t + .001; }
  items.forEach(([cx, t, hh, dd, c], i) => { const b = B(t, hh, dd, M(c, .7), cx - x / 2, hh / 2, 0, g, .002); if (lean && i === n - 1 && n > 2) { b.rotation.z = .2; b.position.x += .028; b.position.y -= .002; } });
  return done(g, x + .04, .26, .18, {});
}
/** Small group of ceramic vases (1–3) for shelves and tables. Origin on the surface. */
export function vases(o = {}) {
  const { n = 3, colors = ['#f3efe8', BLUSH, '#c9b3a2', PLUM, '#8fa7a0'], stems = true } = o; const g = root(o);
  const profs = [[[.035, 0], [.06, .05], [.065, .12], [.03, .2], [.022, .25], [.03, .27]], [[.04, 0], [.075, .04], [.075, .1], [.045, .15], [.05, .17]], [[.03, 0], [.045, .08], [.04, .2], [.02, .3], [.026, .33]]];
  for (let i = 0; i < n; i++) { const p = profs[(i + (o.start || 0)) % 3], x = (i - (n - 1) / 2) * .16, z = (i % 2) * .05 - .02; lathe(p, M(colors[i % colors.length], .35, 0, { side: THREE.DoubleSide }), x, 0, z, g, 24);
    if (stems && i % 2 === 0) { const top = p[p.length - 1][1]; for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, e = [x + Math.sin(a) * .06, top + .16 + k * .04, z + Math.cos(a) * .05]; rod([x, top - .03, z], e, .0025, M('#8a7a5a', .8), g, 5); ns(S(.016, M(['#e9d9c4', '#d9b8a0', '#f3e6d0'][k], .9), e[0], e[1], e[2], g, 8)); } } }
  return done(g, n * .16, .5, .2, {});
}
/** Pile of wrapped gift boxes with ribbons (brand colours). Origin on the surface. */
export function giftBoxes(o = {}) {
  const { n = 3, colors = [PLUM, BLUSH, CREAM, PETAL], ribbon = GOLD } = o; const g = root(o), rb = M(ribbon, .4, .3);
  const one = (x, y, z, w, hh, d, c, ry) => { const b = sub(g, x, y, z, 0, ry); B(w, hh, d, M(c, .6), 0, hh / 2, 0, b, .004); B(w + .006, .03, d + .006, M(shade(c, -.04), .6), 0, hh - .015, 0, b, .004);
    ns(B(.022, hh + .004, d + .009, rb, 0, hh / 2 + .001, 0, b)); ns(B(w + .009, hh + .004, .022, rb, 0, hh / 2 + .001, 0, b)); for (const s of [-1, 1]) { const l = S(.022, rb, s * .022, hh + .012, 0, b, 10); l.scale.set(1.2, .6, .7); ns(l); } return hh; };
  let x = -(Math.min(n, 2) - 1) * .12; const h0 = one(x, 0, 0, .22, .13, .22, colors[0], .15); if (n > 1) one(x + .25, 0, .02, .17, .1, .17, colors[1 % colors.length], -.25); if (n > 2) one(x + .01, h0, 0, .15, .09, .15, colors[2 % colors.length], .5);
  for (let i = 3; i < n; i++) one(x + .12 + (i - 3) * .19, 0, .21, .12, .08, .12, colors[i % colors.length], i * .7);
  return done(g, n > 1 ? .5 : .24, n > 2 ? .22 : .13, .3, {});
}
export function resetCaches() {
  GEO.clear();
  MAT.clear();
  TEX.clear();
}
