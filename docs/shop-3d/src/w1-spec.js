// WORLD 1 — corner double shoplot in a Malaysian town centre, morning. Fixed interface between the SITE author and the INTERIOR author. READ-ONLY.
// Conventions: see wcommon.js (shop-local metres, floor y = 0, front = +z, wall inner face on from→to, thickness toward `out`, openings measured from `from`).
export const SPEC = {
  id: 'w1', title: 'Shoplot bandar, pagi', outfit: 'urban', preset: 'morning',
  floorY: 0,
  rooms: [{ id: 'main', x0: -6.1, x1: 6.1, z0: -16, z1: 0, h: 3.8 }],                     // 12.2 × 16 m = 195 m², two shop lots joined
  walls: [
    { id: 'front', from: [-6.1, 0], to: [6.1, 0], out: [0, 1], h: 3.8, t: .2, openings: [
      { from: .5, to: 11.7, sill: 0, head: 3.2, kind: 'shopfront', note: 'full-width glazing; double glass door 2.0 m wide centred at x = 0, standing open' }] },
    { id: 'right', from: [6.1, 0], to: [6.1, -16], out: [1, 0], h: 3.8, t: .2, openings: [               // corner lot: this wall faces the side street
      { from: 1.2, to: 6.8, sill: .8, head: 2.9, kind: 'windows', note: 'three large fixed panes with slim mullions' },
      { from: 11.2, to: 12.4, sill: 0, head: 2.2, kind: 'rider-door', note: 'side door where riders collect orders; open; sign RIDER above it outside' }] },
    { id: 'back', from: [6.1, -16], to: [-6.1, -16], out: [0, -1], h: 3.8, t: .2, openings: [], note: 'solid; the shell draws a closed staff door at x 3.6…4.5 (no hole)' },
    { id: 'left', from: [-6.1, -16], to: [-6.1, 0], out: [-1, 0], h: 3.8, t: .2, openings: [], note: 'solid party wall shared with the neighbouring shoplot' },
  ],
  columns: [{ x: 0, z: -5.33, w: .4, shape: 'square' }, { x: 0, z: -10.67, w: .4, shape: 'square' }],  // where the two lots were joined
  entrance: { x: 0, z: 0, w: 2.0 },
  riderPoint: { x: 7.7, z: -11.8, note: 'pavement of the side street, outside the rider door' },
  kakiLima: { z0: 0.2, z1: 2.6, note: 'covered five-foot way in front of the shopfront, columns along z = 2.6' },
  zones: [ // guidance for the interior author: keep the clockwise order of the flow and keep SIAP next to the rider door
    { id: 'display', x0: -5.8, x1: -1.2, z0: -5.4, z1: -.6, note: 'feature display: plinths and tables with hero bouquets; flower-wall photo corner on the left wall' },
    { id: 'lounge', x0: 1.6, x1: 5.8, z0: -6.6, z1: -.8, note: 'waiting lounge by the side windows: sofa, armchairs, rug, coffee table, plants' },
    { id: 'kaunter', x0: 1.2, x1: 5.0, z0: -9.4, z1: -7.6, note: 'counter facing the entrance (+z); order screen / order board visible behind or above it' },
    { id: 'stok', x0: -6.1, x1: -5.4, z0: -13.6, z1: -6.2, note: 'STOK KIT: about 6 shelving bays against the left wall, facing +x' },
    { id: 'pasang', x0: -5.2, x1: -.5, z0: -14.8, z1: -11.4, note: 'PASANG: assembly benches (Shah), facing +z' },
    { id: 'balut', x0: .5, x1: 5.2, z0: -14.8, z1: -12.8, note: 'BALUT: wrapping stations (Aisyah), facing +z' },
    { id: 'siap', x0: 5.4, x1: 6.1, z0: -10.9, z1: -7.2, note: 'SIAP: about 3 ready bays against the right wall, facing −x, between the windows and the rider door' },
  ],
};
