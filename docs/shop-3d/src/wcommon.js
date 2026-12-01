// wcommon.js — shared by all five worlds. READ-ONLY for world authors (owned by the orchestrator).
// SPEC conventions (see w<N>-spec.js):
//   * Shop-local coordinates in metres. Finished floor = y 0 (the whole shop sits at world y = SPEC.floorY). Front / street side = +z. The public entrance is on the wall at z = 0.
//   * rooms: clear interior rectangles { id, x0, x1, z0, z1, h } (h = clear height to the ceiling).
//   * walls: { id, from:[x,z], to:[x,z], out:[nx,nz], h, t, base, openings:[{ from, to, sill, head, kind, note }] }
//       The INNER face of the wall lies exactly on the line from → to. The wall's thickness t extends toward `out` (the outside).
//       Openings are measured in metres along the wall starting at `from`. sill = bottom of the hole above the floor, head = top of the hole.
//       base = height where the wall starts (default 0; used for clerestory strips above another volume).
//   * columns: { x, z, w, shape:'square'|'round', h }
import { THREE, scene, box, cyl, mat, group, textTex, panel, PLUM, CREAM } from './lib/core.js';

export const wallLength = (w) => Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]);
/** Point on a wall's inner face, `dist` metres from its `from` end, pushed `inset` metres into the room. Returns [x, z]. */
export function wallPoint(w, dist, inset = 0) {
  const L = wallLength(w), ux = (w.to[0] - w.from[0]) / L, uz = (w.to[1] - w.from[1]) / L;
  return [w.from[0] + ux * dist - w.out[0] * inset, w.from[1] + uz * dist - w.out[1] * inset];
}
/** Rotation (ry) that makes an object's front (+z) face INTO the room when its back is placed against this wall. */
export const wallFacing = (w) => Math.atan2(-w.out[0], -w.out[1]);
export const wallById = (SPEC, id) => SPEC.walls.find(w => w.id === id);
export const roomById = (SPEC, id) => SPEC.rooms.find(r => r.id === id);

/** Plain placeholder building made from a SPEC: floors, walls with holes, columns, flat ceilings (in their own group, so a cut-away shot can hide them).
 *  INTERIOR authors use it to test their fit-out before the real building exists. Returns { group, ceilings, walls, floors }. */
export function stubShell(SPEC, { wallColor = '#efe9e1', floorColor = '#cbb596', ceilingColor = '#f1eee9', parent = scene, labels = false } = {}) {
  const g = group(0, SPEC.floorY || 0, 0, 0, parent), walls = group(0, 0, 0, 0, g), ceilings = group(0, 0, 0, 0, g), floors = group(0, 0, 0, 0, g);
  const wm = mat(wallColor, { roughness: .9 }), fm = mat(floorColor, { roughness: .7 }), cm = mat(ceilingColor, { roughness: .95 });
  for (const r of SPEC.rooms) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    box(w, .12, d, fm, (r.x0 + r.x1) / 2, -.06, (r.z0 + r.z1) / 2, floors);
    if (r.h && r.ceiling !== false) box(w, .1, d, cm, (r.x0 + r.x1) / 2, r.h + .05, (r.z0 + r.z1) / 2, ceilings);
  }
  for (const w of SPEC.walls) {
    const L = wallLength(w), t = w.t ?? .2, base = w.base ?? 0, h = w.h, ang = Math.atan2(w.to[1] - w.from[1], w.to[0] - w.from[0]);
    const wg = group(w.from[0], 0, w.from[1], -ang, walls); // local +x runs along the wall
    // outward direction in the wall group's local frame: rotate `out` by +ang around y
    const oz = (-Math.sin(ang) * w.out[0] + Math.cos(ang) * w.out[1]) >= 0 ? 1 : -1; // sign of the wall group's local z that points outward
    const zc = oz * t / 2;
    const ops = [...(w.openings || [])].sort((a, b) => a.from - b.from); let cur = 0;
    const seg = (a, b, y0, y1) => { if (b - a > .005 && y1 - y0 > .005) box(b - a, y1 - y0, t, wm, (a + b) / 2, (y0 + y1) / 2, zc, wg); };
    for (const o of ops) { seg(cur, o.from, base, h); seg(o.from, o.to, base, Math.max(base, o.sill || 0)); seg(o.from, o.to, o.head ?? h, h); cur = o.to; }
    seg(cur, L, base, h);
    if (labels) { const p = panel(textTex(w.id, { w: 512, h: 128, bg: PLUM, color: CREAM }), .8, .2, { parent: wg, x: L / 2, y: Math.min(h - .2, 2.6), z: -oz * .02, ry: oz > 0 ? Math.PI : 0 }); p.castShadow = false; }
  }
  for (const c of SPEC.columns || []) {
    const h = c.h ?? (SPEC.rooms[0].h); if (c.shape === 'round') cyl(c.w / 2, c.w / 2, h, wm, c.x, h / 2, c.z, walls, 24); else box(c.w, h, c.w, wm, c.x, h / 2, c.z, walls);
  }
  return { group: g, ceilings, walls, floors };
}
