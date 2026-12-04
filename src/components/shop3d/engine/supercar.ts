import type * as THREE_NS from "three";
import { THREE, mat, box, group, textTex, PLUM } from "./lib/index.js";

/**
 * Original mid-engine supercar ("Ayasha Bloom GT"), a low wedge two-seater in Signature Plum
 * with brushed-gold wheels. Not modelled on any real make or model; carries no maker badge.
 * ORIGIN = ground centre of the car; the nose points toward +z.
 */
export interface SupercarOptions {
  parent: THREE_NS.Object3D;
  x?: number;
  z?: number;
  ry?: number;
  color?: string;
  plate?: string;
}

export interface BuiltSupercar {
  group: THREE_NS.Group;
  setNight: (on: boolean) => void;
}

const L = 4.55;
const W = 1.98;
const FRONT_AXLE = 1.3;
const REAR_AXLE = -1.38;
const WHEEL_R = 0.35;

type P = [number, number];

/** Arc points (centre cx, cy, radius r) from angle a0 to a1 (radians), n segments. */
function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, n: number): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** Side profile shape (x = length toward the nose, y = up) extruded across the car's width. */
function sideExtrude(pts: P[], width: number, bevel: number, m: THREE_NS.Material): THREE_NS.Mesh {
  const shape = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px, py)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.7,
    bevelSegments: 5,
    curveSegments: 8,
  });
  geo.translate(0, 0, -(width - 2 * bevel) / 2);
  geo.rotateY(-Math.PI / 2); // length axis x → +z, width axis z → x
  geo.computeVertexNormals();
  const me = new THREE.Mesh(geo, m);
  me.castShadow = true;
  me.receiveShadow = true;
  return me;
}

function wheel(parent: THREE_NS.Object3D, x: number, z: number, side: number, rimMat: THREE_NS.Material, steer = 0) {
  const g = group(x, WHEEL_R, z, steer, parent);
  const tyreMat = mat("#151516", { roughness: 0.9 });
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.3, 36), tyreMat);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true;
  g.add(tyre);
  const face = side * 0.152;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.02, 32), mat("#2a2a2d", { roughness: 0.5, metalness: 0.6 }));
  barrel.rotation.z = Math.PI / 2;
  barrel.position.x = face - side * 0.004;
  g.add(barrel);
  // Brake disc and plum caliper behind the spokes
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 28), mat("#8d8f93", { roughness: 0.35, metalness: 0.85 }));
  disc.rotation.z = Math.PI / 2;
  disc.position.x = face - side * 0.03;
  g.add(disc);
  box(0.04, 0.12, 0.08, mat("#e5b74b", { roughness: 0.35, metalness: 0.6 }), face - side * 0.02, 0.1, 0.12, g);
  // Five twin spokes in brushed gold
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    for (const off of [-0.09, 0.09]) {
      const s = box(0.03, 0.235, 0.034, rimMat, face, 0, 0, g);
      s.rotation.x = a + off;
      s.position.y = Math.cos(a + off) * 0.12;
      s.position.z = Math.sin(a + off) * 0.12;
    }
  }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.018, 8, 36), rimMat);
  lip.rotation.y = Math.PI / 2;
  lip.position.x = face;
  g.add(lip);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), rimMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = face + side * 0.01;
  g.add(hub);
  return g;
}

export function buildSupercar(o: SupercarOptions): BuiltSupercar {
  const g = group(o.x ?? 0, 0.02, o.z ?? 0, o.ry ?? 0, o.parent);
  const paint = new THREE.MeshPhysicalMaterial({
    color: o.color ?? PLUM,
    roughness: 0.32,
    metalness: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const black = mat("#0e0e10", { roughness: 0.45, metalness: 0.3 });
  const carbon = mat("#1b1b1e", { roughness: 0.35, metalness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: "#14161b", roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 });
  const gold = mat("#c9a24b", { roughness: 0.3, metalness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({ color: "#f4f6fb", emissive: new THREE.Color("#eef4ff"), emissiveIntensity: 0.6, roughness: 0.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: "#5a0a12", emissive: new THREE.Color("#ff2236"), emissiveIntensity: 0.35, roughness: 0.3 });

  // ---------------------------------------------------------------- lower body (wedge with wheel arches)
  const hx = L / 2;
  const archR = 0.41;
  const archY = 0.37;
  const sill = 0.14;
  const dy = archY - sill;
  const da = Math.asin(dy / archR);
  const bottom: P[] = [
    [hx - 0.2, sill + 0.02],
    ...arcPts(FRONT_AXLE, archY, archR, -da, Math.PI + da, 18),
    ...arcPts(REAR_AXLE, archY, archR + 0.01, -da, Math.PI + da, 18),
    [-hx + 0.08, sill + 0.06],
  ];
  const top: P[] = [
    [-hx, 0.34],
    [-hx + 0.02, 0.62],
    [-hx + 0.08, 0.83], // tail lip
    [-1.6, 0.87],
    [-0.9, 0.9], // engine cover
    [-0.55, 0.86],
    [0.95, 0.8], // cowl / beltline
    [1.45, 0.72],
    [1.95, 0.58], // hood
    [hx - 0.06, 0.42],
    [hx, 0.3], // nose
    [hx - 0.08, 0.18],
  ];
  const body = sideExtrude([...bottom, ...top], W, 0.16, paint);
  g.add(body);

  // ---------------------------------------------------------------- cabin (dark glass canopy with a plum roof)
  const cabin = sideExtrude(
    [
      [-1.75, 0.84],
      [-1.0, 1.04],
      [-0.45, 1.13],
      [0.12, 1.14],
      [0.55, 1.04],
      [1.12, 0.8],
    ],
    1.5,
    0.14,
    glass,
  );
  g.add(cabin);
  const roof = sideExtrude(
    [
      [-0.95, 1.06],
      [-0.45, 1.145],
      [0.12, 1.155],
      [0.42, 1.09],
      [0.38, 1.07],
      [0.1, 1.125],
      [-0.45, 1.115],
      [-0.9, 1.04],
    ],
    1.32,
    0.03,
    paint,
  );
  g.add(roof);
  // Engine-cover louvres behind the cabin
  for (let i = 0; i < 6; i++) box(1.05, 0.018, 0.06, black, 0, 0.915 - i * 0.004, -1.0 - i * 0.12, g);

  // ---------------------------------------------------------------- side intakes, sills, mirrors
  for (const s of [-1, 1]) {
    const intake = sideExtrude(
      [
        [-0.9, 0.3],
        [-0.15, 0.32],
        [-0.55, 0.66],
        [-0.95, 0.62],
      ],
      0.04,
      0,
      black,
    );
    intake.position.x = s * (W / 2 + 0.005);
    g.add(intake);
    box(0.06, 0.06, 2.0, carbon, s * (W / 2 - 0.02), sill + 0.03, -0.04, g);
    box(0.012, 0.01, 1.7, gold, s * (W / 2 + 0.012), 0.64, -0.1, g);
    const mirror = group(s * 0.78, 0.86, 0.72, 0, g);
    box(0.14, 0.025, 0.04, black, s * 0.05, 0, 0, mirror);
    box(0.14, 0.07, 0.1, paint, s * 0.16, 0.02, -0.02, mirror);
  }

  // ---------------------------------------------------------------- front: blade headlights, intakes, splitter, plate
  for (const s of [-1, 1]) {
    const lamp = box(0.5, 0.035, 0.16, headMat, s * 0.6, 0.56, hx - 0.08, g);
    lamp.rotation.y = s * 0.28;
    lamp.rotation.x = 0.35;
    box(0.42, 0.13, 0.06, black, s * 0.58, 0.25, hx - 0.05, g);
  }
  box(0.6, 0.08, 0.06, black, 0, 0.24, hx - 0.04, g);
  box(W - 0.2, 0.03, 0.22, carbon, 0, 0.15, hx - 0.06, g);
  const plateText = o.plate ?? "AB 1";
  const plateTex = textTex([plateText], { w: 512, h: 112, bg: "#111", color: "#f2f2f2", weight: 700, pad: 0.12, spacing: 6 });
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 });
  const plateF = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.1), plateMat);
  plateF.position.set(0, 0.33, hx - 0.005);
  plateF.rotation.x = -0.25;
  g.add(plateF);

  // ---------------------------------------------------------------- rear: full-width light bar, diffuser, exhausts, ducktail
  box(W - 0.25, 0.05, 0.05, tailMat, 0, 0.72, -hx - 0.11, g);
  box(W - 0.2, 0.22, 0.06, black, 0, 0.3, -hx + 0.02, g);
  for (let i = -3; i <= 3; i++) box(0.015, 0.2, 0.22, carbon, i * 0.18, 0.24, -hx + 0.08, g);
  for (const s of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 18), gold);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(s * 0.14, 0.44, -hx - 0.01);
    g.add(tip);
  }
  box(W - 0.3, 0.04, 0.2, paint, 0, 0.86, -hx + 0.12, g).rotation.x = -0.18;
  const plateR = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.1), plateMat);
  plateR.position.set(0, 0.52, -hx - 0.02);
  plateR.rotation.y = Math.PI;
  g.add(plateR);

  // ---------------------------------------------------------------- wheels (brushed gold)
  const rimMat = mat("#c9a24b", { roughness: 0.28, metalness: 0.92 });
  for (const s of [-1, 1]) {
    wheel(g, s * (W / 2 - 0.17), FRONT_AXLE, s, rimMat, 0.12);
    wheel(g, s * (W / 2 - 0.15), REAR_AXLE, s, rimMat);
  }

  // Soft contact shadow under the car
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.2, L + 0.2),
    new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.35, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  g.add(shadow);

  return {
    group: g,
    setNight(on: boolean) {
      headMat.emissiveIntensity = on ? 2.4 : 0.6;
      tailMat.emissiveIntensity = on ? 1.8 : 0.35;
    },
  };
}
