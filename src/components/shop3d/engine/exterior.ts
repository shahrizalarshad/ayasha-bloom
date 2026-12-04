import type * as THREE_NS from "three";
import type { ShopAtmospherePreset } from "@/lib/shop3d";
import {
  THREE,
  ASSETS,
  FONT_SANS,
  brandSign,
  canvasTex,
  box,
  cyl,
  mat,
  group,
  PLUM,
  PLUM_DARK,
  CREAM,
  arch,
  env,
  props,
} from "./lib/index.js";

/** Front facade design of the Ayasha Blooms shoplot. "boutique" is the live design Shah chose (4 Dec); "classic" is the original plain white box. */
export type ShopExteriorStyle = "classic" | "boutique" | "garden";

export interface FrontWindowSpec {
  c: number;
  w: number;
  h: number;
  sill: number;
  cols?: number;
  rows?: number;
  frame?: string;
}

export interface ShopExteriorSpec {
  /** Plaster colour of the upper storey and parapet. */
  upperWall: string;
  frontWindows: FrontWindowSpec[];
  /** Options for the side-street brand sign. */
  sideSign: Record<string, unknown>;
}

export interface BuiltShopExterior {
  frontSignMat: THREE_NS.MeshStandardMaterial | null;
  setAtmosphere: (preset: ShopAtmospherePreset) => void;
}

const WHITE = "#f4efe6";
const IVORY = "#f6eedf";
const FZ = 2.6; // front face of the upper storey (it overhangs the five-foot way)
const UPPER_Y = 3.95;
const PI = Math.PI;

export function exteriorSpec(style: ShopExteriorStyle): ShopExteriorSpec {
  if (style === "boutique") {
    return {
      upperWall: PLUM,
      frontWindows: [-4, 0, 4].map((c) => ({ c, w: 1.6, h: 1.4, sill: 1.62, cols: 2, rows: 2, frame: IVORY })),
      sideSign: { bg: "#f8f1e4", variant: "dark", scale: 0.85, glow: 0.12 },
    };
  }
  if (style === "garden") {
    return {
      upperWall: "#f7f3ea",
      frontWindows: [{ c: 0, w: 10.4, h: 1.9, sill: 1.3, cols: 8, rows: 2, frame: "#26262a" }],
      sideSign: { variant: "light", scale: 0.85, glow: 0.15 },
    };
  }
  return {
    upperWall: WHITE,
    frontWindows: [-4.5, -1.5, 1.5, 4.5].map((c) => ({ c, w: 1.9, h: 1.4, sill: 1.8, cols: 2 })),
    sideSign: { variant: "light", scale: 0.85, glow: 0.15 },
  };
}

const goldMat = () => mat("#c9a24b", { metalness: 0.85, roughness: 0.28 });

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Thin bar between two points (tie rods, brackets). */
function rod(a: [number, number, number], b: [number, number, number], r: number, m: THREE_NS.Material, parent: THREE_NS.Object3D) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), m);
  me.position.copy(va).add(vb).multiplyScalar(0.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  me.castShadow = true;
  parent.add(me);
  return me;
}

function emissive(color: string, intensity: number) {
  return new THREE.MeshStandardMaterial({ color: "#fff6e6", emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.4 });
}

// ============================================================ Variation 1 — Plum Boutique ============================================================
function buildBoutique(upper: THREE_NS.Group): BuiltShopExterior {
  const { M } = arch;
  const ivory = mat(IVORY, { roughness: 0.8 });
  const gold = goldMat();
  const lampMat = emissive("#ffd9a0", 0.6);
  const fanMat = new THREE.MeshStandardMaterial({ color: "#8794a0", emissive: new THREE.Color("#ffd394"), emissiveIntensity: 0, roughness: 0.15, metalness: 0.35 });

  // Ivory fascia with the plum wordmark, framed by two brass lines
  const sign = brandSign(12.3, 1.2, 0, 4.62, FZ + 0.06, 0, upper, {
    bg: "#f8f1e4",
    variant: "dark",
    tagline: "BRICK BOUQUETS · BANGI",
    taglineColor: PLUM,
    scale: 0.94,
    glow: 0.12,
    edge: "#c9a24b",
  });
  box(12.66, 0.06, 0.18, gold, 0, 5.25, FZ + 0.06, upper);
  box(12.66, 0.06, 0.18, gold, 0, 3.99, FZ + 0.06, upper);

  // Three tall arched windows with ivory surrounds, fanlights and flower boxes
  const y0 = UPPER_Y + 1.62;
  const yTop = y0 + 1.4;
  for (const x of [-4, 0, 4]) {
    for (const s of [-1, 1]) box(0.17, 1.4, 0.12, ivory, x + s * 0.885, y0 + 0.7, FZ + 0.05, upper);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32, 0, PI), fanMat);
    fan.position.set(x, yTop, FZ + 0.012);
    upper.add(fan);
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(0.885, 0.085, 10, 32, PI), ivory);
    archRing.position.set(x, yTop, FZ + 0.05);
    archRing.castShadow = true;
    upper.add(archRing);
    box(1.7, 0.06, 0.1, ivory, x, yTop, FZ + 0.04, upper);
    for (const a of [PI / 4, PI / 2, (3 * PI) / 4]) {
      const spoke = box(0.035, 0.8, 0.04, ivory, x + Math.cos(a) * 0.4, yTop + Math.sin(a) * 0.4, FZ + 0.03, upper);
      spoke.rotation.z = a - PI / 2;
    }
    box(0.18, 0.26, 0.16, gold, x, yTop + 0.9, FZ + 0.07, upper);
    box(2.1, 0.1, 0.52, ivory, x, y0 - 0.05, FZ + 0.24, upper);
    for (const s of [-1, 1]) box(0.1, 0.24, 0.3, ivory, x + s * 0.8, y0 - 0.2, FZ + 0.15, upper);
    env.planterBox({ parent: upper, x, y: y0, z: FZ + 0.3, w: 1.8, d: 0.3, h: 0.24, material: "white", plants: "flowers", colors: ["#e8457a", "#f7c0d4", "#ffffff", "#f2a3bd"] });
    for (const dx of [-0.6, 0, 0.6]) env.shrub({ parent: upper, kind: "bougainvillea", x: x + dx, y: y0 + 0.1, z: FZ + 0.34, h: 0.36, w: 0.66 });
  }

  // Corner pilasters, cornice and belt course (wrapping onto the side street)
  for (const x of [-6.05, 6.05]) box(0.5, 2.94, 0.1, ivory, x, 6.75, FZ + 0.05, upper);
  box(0.1, 2.94, 0.5, ivory, 6.35, 6.75, FZ - 0.25, upper);
  box(13.1, 0.14, 0.5, ivory, 0, 8.46, FZ + 0.05, upper);
  box(12.84, 0.12, 0.3, ivory, 0, 8.28, FZ + 0.05, upper);
  box(12.84, 0.035, 0.32, gold, 0, 8.2, FZ + 0.05, upper);
  box(0.5, 0.14, 19.2, ivory, 6.35, 8.46, -6.8, upper);
  box(0.3, 0.12, 19.0, ivory, 6.35, 8.28, -6.8, upper);
  box(0.32, 0.035, 19.0, gold, 6.35, 8.2, -6.8, upper);
  box(0.1, 0.16, 18.8, ivory, 6.33, 4.02, -6.8, upper);

  // Brass carriage lanterns
  const lantern = (x: number, y: number, z: number, s: number, parent: THREE_NS.Object3D) => {
    const g = group(x, y, z, 0, parent);
    g.scale.setScalar(s);
    const dark = mat("#2a2226", { roughness: 0.45, metalness: 0.5 });
    box(0.07, 0.32, 0.02, dark, 0, 0, 0.01, g);
    box(0.025, 0.025, 0.22, dark, 0, 0.12, 0.12, g);
    box(0.025, 0.1, 0.025, dark, 0, 0.07, 0.22, g);
    box(0.15, 0.24, 0.15, lampMat, 0, -0.1, 0.22, g);
    box(0.19, 0.03, 0.19, gold, 0, 0.03, 0.22, g);
    box(0.19, 0.03, 0.19, gold, 0, -0.23, 0.22, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.018, 0.26, 0.018, dark, sx * 0.075, -0.1, 0.22 + sz * 0.075, g);
    return g;
  };
  lantern(-2, 6.7, FZ, 1.6, upper);
  lantern(2, 6.7, FZ, 1.6, upper);

  // Ivory columns on plum plinths with brass bands; lanterns on the two entrance columns
  for (const x of [-6.1, -2.1, 2.1, 6.1]) {
    arch.column({ x, z: 2.4, w: 0.42, h: 3.8, material: M.plaster(IVORY) });
    box(0.52, 0.8, 0.52, mat(PLUM_DARK, { roughness: 0.6 }), x, 0.42, 2.4);
    box(0.55, 0.05, 0.55, gold, x, 0.84, 2.4);
    box(0.46, 0.05, 0.46, gold, x, 3.12, 2.4);
  }
  lantern(-2.1, 2.3, 2.61, 1.5, upper);
  lantern(2.1, 2.3, 2.61, 1.5, upper);

  // Three striped awnings with scalloped valances
  const scallopPlum = mat(PLUM, { roughness: 0.85, side: THREE.DoubleSide });
  const scallopIvory = mat("#f6efe4", { roughness: 0.85, side: THREE.DoubleSide });
  for (const x of [-4.1, 0, 4.1]) {
    const w = 3.7;
    const depth = 1.5;
    const drop = 0.5;
    arch.awning({ parent: upper, x, y: 3.8, z: FZ + 0.01, w, depth, drop, style: "striped", color: PLUM, stripe: "#f6efe4", frame: "#8a6a2c" });
    const n = 14;
    const r = w / n / 2;
    for (let i = 0; i < n; i++) {
      const sc = new THREE.Mesh(new THREE.CircleGeometry(r, 14, PI, PI), i % 2 ? scallopIvory : scallopPlum);
      sc.position.set(x - w / 2 + r + i * 2 * r, 3.8 - drop - 0.19, FZ + 0.01 + depth + 0.004);
      upper.add(sc);
    }
  }

  // Round projecting blade sign with the flower mark at the corner
  const bladeTex = canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#f8f1e4";
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 4, 0, 7);
    g.fill();
    g.strokeStyle = "#c9a24b";
    g.lineWidth = 16;
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 28, 0, 7);
    g.stroke();
    if (ASSETS.logoMark) g.drawImage(ASSETS.logoMark, w * 0.2, h * 0.2, w * 0.6, h * 0.6);
  });
  const blade = group(5.95, 6.55, FZ + 0.78, 0, upper);
  const dark = mat("#2a2226", { roughness: 0.45, metalness: 0.5 });
  box(0.05, 0.05, 1.3, dark, 0, 0.72, -0.13, blade);
  rod([0, 0.72, 0.3], [0, 0.56, 0.3], 0.012, gold, blade);
  rod([0, 0.72, -0.3], [0, 0.56, -0.3], 0.012, gold, blade);
  rod([0, 0.3, -0.76], [0, 0.72, -0.2], 0.014, dark, blade);
  const rim = cyl(0.58, 0.58, 0.07, gold, 0, 0, 0, blade, 40);
  rim.rotation.z = PI / 2;
  const bladeMat = new THREE.MeshStandardMaterial({ map: bladeTex, roughness: 0.5, emissive: new THREE.Color("#fff"), emissiveMap: bladeTex, emissiveIntensity: 0.1 });
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.55, 40), bladeMat);
    face.position.x = s * 0.037;
    face.rotation.y = (s * PI) / 2;
    blade.add(face);
  }

  const frontSignMat = (sign.userData.faceMat as THREE_NS.MeshStandardMaterial) ?? null;
  return {
    frontSignMat,
    setAtmosphere(preset) {
      const night = preset === "night" || preset === "dusk";
      lampMat.emissiveIntensity = night ? 2.4 : preset === "golden" ? 1.2 : 0.6;
      fanMat.color.set(night ? "#ffdfaa" : "#8794a0");
      fanMat.emissiveIntensity = night ? 0.9 : 0;
      bladeMat.emissiveIntensity = night ? 0.9 : preset === "golden" ? 0.3 : 0.1;
    },
  };
}

// ============================================================ Variation 2 — Modern Garden ============================================================
function buildGarden(upper: THREE_NS.Group): BuiltShopExterior {
  const { M } = arch;
  const gold = goldMat();
  const plum = mat(PLUM, { roughness: 0.55 });
  const timber = M.timber("#b07c4f");
  const downMat = emissive("#ffe2b0", 0.8);

  // Deep flat plum canopy on brass tie rods, timber soffit with downlights
  const CD = 1.85; // canopy depth
  box(12.9, 0.3, CD, plum, 0.1, 3.72, FZ + CD / 2, upper);
  box(12.7, 0.02, CD - 0.1, timber, 0.1, 3.562, FZ + CD / 2 - 0.02, upper);
  box(12.94, 0.035, 0.03, gold, 0.1, 3.85, FZ + CD + 0.005, upper);
  box(12.94, 0.035, 0.03, gold, 0.1, 3.59, FZ + CD + 0.005, upper);
  for (const x of [-5.9, -2.3, 2.3, 5.9]) rod([x, 3.87, FZ + CD - 0.2], [x, 5.05, FZ + 0.02], 0.02, gold, upper);
  for (let x = -5.4; x <= 5.41; x += 1.8) cyl(0.07, 0.07, 0.012, downMat, x, 3.548, FZ + 1.25, upper, 16);
  for (const x of [-4.4, -1.3, 1.3, 4.4]) props.pendant({ parent: upper, x, y: 3.55, z: FZ + 0.75, shade: "globe", drop: 0.5, size: 0.26 });

  // Free-standing wordmark on the canopy (layered cut-out for thickness)
  const lw = 4.0;
  const lh = (lw * 344) / 1036;
  const logoTex = canvasTex(2072, 688, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const img = ASSETS.wordmark;
    if (img) {
      const k = (img.naturalWidth || img.width) / 1800;
      g.drawImage(img, 28 * k, 28 * k, 1036 * k, 344 * k, 0, 0, w, h);
    } else {
      g.fillStyle = PLUM;
      g.font = `600 ${h * 0.5}px Georgia, serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("Ayasha Blooms", w / 2, h / 2);
    }
  });
  const logoMat = new THREE.MeshStandardMaterial({
    map: logoTex,
    transparent: true,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.5,
    emissive: new THREE.Color("#fff"),
    emissiveMap: logoTex,
    emissiveIntensity: 0.12,
  });
  for (let i = 0; i < 5; i++) {
    const layer = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), logoMat);
    layer.position.set(0, 3.93 + lh / 2, FZ + CD - 0.42 - i * 0.012);
    layer.castShadow = i === 0;
    upper.add(layer);
  }
  box(lw + 0.3, 0.07, 0.16, gold, 0, 3.905, FZ + CD - 0.44, upper);

  // Planters with bougainvillea on the canopy and vines cascading over its edge
  for (const [x, w] of [
    [-4.35, 3.5],
    [3.95, 2.7],
  ] as const) {
    env.planterBox({ parent: upper, x, y: 3.87, z: FZ + CD - 0.42, w, d: 0.42, h: 0.3, material: "dark", plants: "bougainvillea" });
    env.vine({ parent: upper, x, y: 3.3, z: FZ + CD + 0.03, w: w - 0.2, h: 0.62, density: 1.4, flowers: "#e8457a" });
  }
  // Green wall strip climbing the left end of the facade
  env.vine({ parent: upper, x: -5.75, y: 4.0, z: FZ + 0.03, w: 0.95, h: 3.4, density: 1.3, flowers: "#f2a3bd" });

  // Warm timber band on the parapet (wraps the corner)
  const timberDark = mat("#7a5232", { roughness: 0.8 });
  box(12.66, 1.02, 0.04, timberDark, 0, 7.92, FZ + 0.02, upper);
  box(0.04, 1.02, 18.84, timberDark, 6.32, 7.92, -6.8, upper);
  const nFront = Math.round(12.6 / 0.15);
  const nSide = Math.round(18.8 / 0.15);
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.085, 1.02, 0.07), mat("#b9834f", { roughness: 0.7 }), nFront + nSide);
  const sd = new THREE.Object3D();
  for (let i = 0; i < nFront; i++) {
    sd.position.set(-6.3 + 0.075 + i * 0.15, 7.92, FZ + 0.07);
    sd.rotation.y = 0;
    sd.updateMatrix();
    slats.setMatrixAt(i, sd.matrix);
  }
  for (let i = 0; i < nSide; i++) {
    sd.position.set(6.37, 7.92, FZ - 0.075 - i * 0.15);
    sd.rotation.y = PI / 2;
    sd.updateMatrix();
    slats.setMatrixAt(nFront + i, sd.matrix);
  }
  slats.castShadow = true;
  upper.add(slats);
  box(12.72, 0.05, 0.1, gold, 0, 7.39, FZ + 0.04, upper);

  // Flower garland swag over the entrance, hung on the canopy edge
  const rnd = seeded(97);
  const palette = ["#e8457a", "#f7c0d4", "#fff6ee", "#f2a3bd", "#f7c0d4", "#fbe3ea", "#d6336c", "#f2a3bd", "#5c9440", "#3f7a2c"];
  const N = 1300;
  const blooms = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), N);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const t = rnd() * 2 - 1; // -1..1 along the swag
    const x = t * 2.75;
    const end = Math.pow(Math.abs(t), 3.2);
    const thick = 0.13 + end * 0.16;
    const yc = 3.66 - end * 0.95 + (1 - t * t) * 0.02;
    dummy.position.set(x + (rnd() - 0.5) * 0.12, yc + (rnd() - 0.5) * 2 * thick, FZ + CD + 0.06 + (rnd() - 0.3) * 0.16);
    dummy.scale.setScalar(0.03 + rnd() * 0.035);
    dummy.rotation.set(rnd() * 3, rnd() * 3, 0);
    dummy.updateMatrix();
    blooms.setMatrixAt(i, dummy.matrix);
    blooms.setColorAt(i, col.set(palette[Math.floor(rnd() * palette.length)]));
  }
  blooms.castShadow = true;
  upper.add(blooms);

  // Tall plum fin sign at the corner with vertical lettering
  const finTex = canvasTex(256, 1180, (g, w, h) => {
    g.fillStyle = PLUM;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a24b";
    g.lineWidth = 6;
    g.strokeRect(14, 14, w - 28, h - 28);
    if (ASSETS.logoMark) g.drawImage(ASSETS.logoMark, w * 0.2, 48, w * 0.6, w * 0.6);
    g.save();
    g.translate(w / 2, h * 0.6);
    g.rotate(PI / 2);
    g.fillStyle = CREAM;
    g.font = `500 82px ${FONT_SANS}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    try {
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "12px";
    } catch {
      // letterSpacing unsupported — fine
    }
    g.fillText("AYASHA BLOOMS", 0, 8);
    g.restore();
  });
  const finMat = new THREE.MeshStandardMaterial({ map: finTex, roughness: 0.5, emissive: new THREE.Color("#fff"), emissiveMap: finTex, emissiveIntensity: 0.14 });
  const finH = 4.7;
  const finD = 1.02;
  const finEdge = mat(PLUM_DARK, { roughness: 0.5 });
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, finH, finD), [finMat, finMat, finEdge, finEdge, gold, finEdge]);
  fin.position.set(6.0, 3.95 + finH / 2, FZ + finD / 2 + 0.03);
  fin.castShadow = true;
  upper.add(fin);

  // Slim round columns, with clipped boxwood in white pots by the entrance
  for (const x of [-6.1, -2.1, 2.1, 6.1]) {
    arch.column({ shape: "round", x, z: 2.4, w: 0.36, h: 3.8, material: M.plaster("#f7f3ea") });
  }
  for (const x of [-2.1, 2.1]) env.pottedPlant({ kind: "boxwood", pot: "white", x, y: 0.02, z: 3.0, potH: 0.5, potR: 0.28, h: 0.75 });

  return {
    frontSignMat: logoMat,
    setAtmosphere(preset) {
      const night = preset === "night" || preset === "dusk";
      downMat.emissiveIntensity = night ? 2.6 : preset === "golden" ? 1.3 : 0.8;
      finMat.emissiveIntensity = night ? 0.95 : preset === "golden" ? 0.35 : 0.14;
    },
  };
}

/** Builds the facade dressing for a non-classic style. Upper-storey pieces go into `upper` so the cutaway view hides them. */
export function buildShopExterior(style: ShopExteriorStyle, upper: THREE_NS.Group): BuiltShopExterior | null {
  if (style === "boutique") return buildBoutique(upper);
  if (style === "garden") return buildGarden(upper);
  return null;
}
