import type * as THREE_NS from "three";
import type {
  ShopAtmospherePreset,
  ShopBouquetVariant,
  ShopOrderCard,
  ShopProductPoster,
  ShopStationId,
} from "@/lib/shop3d";
import type { CustomerEmoteKind, LoungeSeatAnchor, PooledCustomer } from "./customers";
import type { CarParkingBay, MotoParkingBay, PooledCustomerCar, PooledCustomerMoto, PooledRoadVehicle } from "./traffic";
import {
  THREE,
  scene,
  brandSign,
  panel,
  textTex,
  canvasTex,
  box,
  mat,
  group,
  toOverlay,
  PLUM,
  PLUM_DARK,
  CREAM,
  BLUSH,
  GOLD,
  fx,
  people,
  product,
  props,
  arch,
  town,
  env,
  vehicles,
} from "./lib/index.js";

const PI = Math.PI;
const RH = 3.8;
const CY = RH - 0.06;

export type FollowableEntity = {
  kind: "customer" | "car" | "moto";
  id: number;
};

export type StationAnchor = {
  id: ShopStationId;
  label: string;
  sub: string;
  center: [number, number, number];
  cameraPos: [number, number, number];
  cameraLook: [number, number, number];
  ringRadius: number;
};

export const STATION_ANCHORS: Record<ShopStationId, StationAnchor> = {
  stock: {
    id: "stock",
    label: "KIT STOCK",
    sub: "Brick kit boxes",
    center: [-5.5, 0.02, -9.4],
    cameraPos: [-1.4, 2.05, -7.8],
    cameraLook: [-5.6, 1.25, -9.5],
    ringRadius: 1.55,
  },
  assembly: {
    id: "assembly",
    label: "ASSEMBLY",
    sub: "Shah's build bench",
    center: [-2.6, 0.02, -13.6],
    cameraPos: [-2.4, 2.05, -9.8],
    cameraLook: [-2.5, 1.15, -13.7],
    ringRadius: 1.75,
  },
  wrapping: {
    id: "wrapping",
    label: "WRAPPING",
    sub: "Aisyah's wrap & ribbon",
    center: [3.0, 0.02, -13.6],
    cameraPos: [2.75, 2.05, -11.05],
    cameraLook: [2.95, 1.15, -13.7],
    ringRadius: 1.75,
  },
  ready: {
    id: "ready",
    label: "READY",
    sub: "Finished orders shelf",
    center: [5.5, 0.02, -9.05],
    cameraPos: [1.6, 1.95, -7.8],
    cameraLook: [5.7, 1.2, -9.1],
    ringRadius: 1.45,
  },
  counter: {
    id: "counter",
    label: "COUNTER",
    sub: "Orders, POS & pickup",
    center: [2.6, 0.02, -8.3],
    cameraPos: [1.9, 1.9, -4.5],
    cameraLook: [2.6, 1.25, -8.8],
    ringRadius: 1.6,
  },
  board: {
    id: "board",
    label: "ORDER BOARD",
    sub: "Live 5-stage Kanban",
    center: [0, 0.02, -15.4],
    cameraPos: [0.1, 2.25, -11.9],
    cameraLook: [0, 2.15, -15.9],
    ringRadius: 1.5,
  },
};

export type BuiltShopWorld = {
  shah: THREE_NS.Group;
  aisyah: THREE_NS.Group;
  shahCarry: THREE_NS.Group;
  aisyahCarry: THREE_NS.Group;
  pickupCustomer: THREE_NS.Group;
  pickupBag: THREE_NS.Group;
  riderScooter: THREE_NS.Group;
  riderPerson: THREE_NS.Group;
  pooledCustomers: PooledCustomer[];
  loungeSeats: LoungeSeatAnchor[];
  carBays: CarParkingBay[];
  motoBays: MotoParkingBay[];
  customerCars: PooledCustomerCar[];
  customerMotos: PooledCustomerMoto[];
  roadVehicles: PooledRoadVehicle[];
  orderBoard: THREE_NS.Group;
  orderScreen: THREE_NS.Group;
  aFrame: THREE_NS.Group;
  readyWall: THREE_NS.Group;
  readyItemsGroup: THREE_NS.Group;
  upperStorey: THREE_NS.Group;
  exteriorSigns: THREE_NS.Group;
  ceiling: THREE_NS.Object3D | null;
  hitMeshes: THREE_NS.Mesh[];
  entityHitMeshes: THREE_NS.Mesh[];
  hoverRing: THREE_NS.Mesh;
  sparklePoints: THREE_NS.Points;
  coveMat: THREE_NS.MeshStandardMaterial;
  frontSignMat: THREE_NS.MeshStandardMaterial | null;
  sideSignMat: THREE_NS.MeshStandardMaterial | null;
  toastGroup: THREE_NS.Group;
  setCutaway: (enabled: boolean) => void;
  setAtmosphere: (preset: ShopAtmospherePreset) => void;
  setDoorOpen: (open: number) => void;
  syncOrders: (orders: ShopOrderCard[], clockLabel: string) => void;
  syncOpenStatus: (isClosed: boolean, reason: string | null) => void;
  syncPosters: (products: ShopProductPoster[]) => void;
  setHoverStation: (station: ShopStationId | null) => void;
  showFloatingToast: (text: string, worldPos: [number, number, number], accentHex?: string) => void;
  updateVisualEffects: (time: number, dt: number, sparklePos: [number, number, number] | null) => void;
  setHeldItem: (who: "shah" | "aisyah", item: "none" | "kit" | "bouquet" | "bag", variant?: ShopBouquetVariant) => void;
};

type ReadySlotWorld = {
  bay: THREE_NS.Group;
  x: number;
  y: number;
  z: number;
  tagX: number;
  tagZ: number;
  clear: number;
  bs: number;
};

function attachStationHitbox(
  parent: THREE_NS.Object3D,
  id: ShopStationId | "shah" | "aisyah",
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  hitMeshes: THREE_NS.Mesh[],
) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  m.position.set(x, y, z);
  m.userData.pickTarget = id;
  parent.add(m);
  hitMeshes.push(m);
  return m;
}

function attachEntityHitbox(
  parent: THREE_NS.Object3D,
  entity: FollowableEntity,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  entityHitMeshes: THREE_NS.Mesh[],
) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  m.position.set(x, y, z);
  m.userData.pickEntity = entity;
  parent.add(m);
  entityHitMeshes.push(m);
  return m;
}

function buildBoutiqueUmbrella(color: string): THREE_NS.Group {
  const u = new THREE.Group();
  // Aligned so when attached to joints.wristL (arm raised forward in rain), shaft points straight up
  u.rotation.x = PI / 2;
  const poleMat = mat("#2a2a2e", { roughness: 0.4, metalness: 0.7 });
  const handleMat = mat("#5e3e28", { roughness: 0.65 });
  const canopyMat = mat(color, { roughness: 0.55, side: THREE.DoubleSide });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 8), handleMat);
  handle.position.y = 0.02;
  u.add(handle);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.82, 8), poleMat);
  shaft.position.y = 0.44;
  u.add(shaft);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.49, 10, 6, 0, PI * 2, 0, PI * 0.44), canopyMat);
  canopy.position.y = 0.39;
  canopy.castShadow = true;
  u.add(canopy);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 6), poleMat);
  tip.position.y = 0.9;
  u.add(tip);

  u.scale.setScalar(0.1);
  u.visible = false;
  return u;
}

function createEmoteTextures(): Record<CustomerEmoteKind, THREE_NS.CanvasTexture> {
  const makeBadge = (accent: string, drawIcon: (c: CanvasRenderingContext2D) => void) =>
    canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.save();
      c.shadowColor = "rgba(42, 16, 30, 0.25)";
      c.shadowBlur = 10;
      c.shadowOffsetY = 4;
      c.fillStyle = "rgba(253, 248, 245, 0.96)";
      c.beginPath();
      c.arc(w / 2, h / 2 - 4, 44, 0, PI * 2);
      c.fill();
      c.restore();

      c.fillStyle = "rgba(253, 248, 245, 0.96)";
      c.beginPath();
      c.moveTo(w / 2 - 11, h / 2 + 34);
      c.lineTo(w / 2 + 11, h / 2 + 34);
      c.lineTo(w / 2, h / 2 + 52);
      c.closePath();
      c.fill();

      c.strokeStyle = accent;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(w / 2, h / 2 - 4, 42, 0, PI * 2);
      c.stroke();

      c.save();
      c.translate(w / 2, h / 2 - 4);
      drawIcon(c);
      c.restore();
    });

  return {
    heart: makeBadge("#d94c7a", (c) => {
      c.fillStyle = "#e0487a";
      c.beginPath();
      c.moveTo(0, 18);
      c.bezierCurveTo(-24, 2, -26, -20, -10, -20);
      c.bezierCurveTo(-2, -20, 0, -11, 0, -8);
      c.bezierCurveTo(0, -11, 2, -20, 10, -20);
      c.bezierCurveTo(26, -20, 24, 2, 0, 18);
      c.fill();
    }),
    camera: makeBadge(GOLD, (c) => {
      c.fillStyle = "#4b2238";
      c.beginPath();
      c.roundRect(-22, -12, 44, 28, 6);
      c.fill();
      c.fillRect(-10, -19, 16, 8);
      c.fillStyle = "#f9f3eb";
      c.beginPath();
      c.arc(0, 2, 10, 0, PI * 2);
      c.fill();
      c.fillStyle = GOLD;
      c.beginPath();
      c.arc(0, 2, 5.5, 0, PI * 2);
      c.fill();
    }),
    chat: makeBadge("#5b7fa6", (c) => {
      c.fillStyle = "#4b2238";
      for (const x of [-14, 0, 14]) {
        c.beginPath();
        c.arc(x, 0, 5.5, 0, PI * 2);
        c.fill();
      }
    }),
    bag: makeBadge(PLUM, (c) => {
      c.strokeStyle = GOLD;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, -10, 10, PI, 0);
      c.stroke();
      c.fillStyle = PLUM;
      c.beginPath();
      c.roundRect(-17, -10, 34, 30, 5);
      c.fill();
      c.fillStyle = GOLD;
      c.beginPath();
      c.arc(0, 4, 5, 0, PI * 2);
      c.fill();
    }),
  };
}

function createNeonSignTex(isClosed: boolean): THREE_NS.CanvasTexture {
  return canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = "#180d14";
    c.fillRect(0, 0, w, h);
    const stroke = isClosed ? "#ff4d5a" : "#ff85b8";
    const glow = isClosed ? "#ff2a3c" : "#ffd27d";
    c.strokeStyle = stroke;
    c.lineWidth = 7;
    c.shadowColor = glow;
    c.shadowBlur = 16;
    c.beginPath();
    c.roundRect(10, 10, w - 20, h - 20, 18);
    c.stroke();
    c.fillStyle = isClosed ? "#ffd5d9" : "#fff4e6";
    c.font = "800 50px ui-sans-serif, system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(isClosed ? "CLOSED" : "OPEN", w / 2, h / 2 + 2);
  });
}

function disposeGroupChildren(g: THREE_NS.Group) {
  while (g.children.length > 0) {
    const child = g.children[0];
    g.remove(child);
    // Note: product.js shares cached geometries/materials in module Maps, so we remove cleanly from scene graph
    // without disposing shared geometries.
  }
}

export function buildShopWorld(initialPreset: ShopAtmospherePreset): BuiltShopWorld {
  const { M } = arch;

  // Interior B — Luxe Boutique (approved by Shah: blush plaster, light marble floor, plum feature wall, brass frames)
  const T = {
    floor: M.marble("#f1ece4"),
    wall: M.plaster("#f3dfe0"),
    back: M.plaster(PLUM),
    ceiling: "plain",
    wood: "#efe6da",
    metal: "#c9a24b",
    wrapWood: "#f3ece2",
    wrapMetal: "#c9a24b",
    stockMetal: "#c9a24b",
    stockBoard: "#f3efe8",
    readyWood: "#f3efe8",
    readyBack: "#f3dfe3",
    ctFront: "#f3efe8",
    ctTop: "#efe9df",
    feat: "#f3dfe0",
    logo: "white",
    sofa: "#8c2f57",
    arm: "#e3b9c2",
    rug: ["plain", "#e9d3d6", PLUM] as const,
    pend: ["globe", "#c9a24b"] as const,
    pend2: ["globe", "#c9a24b"] as const,
    pend3: ["cone", "#c9a24b"] as const,
    pot: "#c9a24b",
    plinth: "#f3efe8",
    plinthBase: "#c9a24b",
    table: "#efe9df",
    signMetal: "#c9a24b",
    track: "#f3efe8",
    fill: 0.62,
    fillColor: "#fff3e6",
  };

  fx.atmosphere(initialPreset, { focus: [0.5, 0, -6], radius: 28 });

  // ------------------------------------------------------------------ SHELL (Shop 1 — Corner double shoplot 195 m²)
  const WHITE = "#f4efe6";
  const shop = arch.room({
    x: 0,
    z: -8,
    w: 12.6,
    d: 16.4,
    h: RH,
    outer: M.plaster(WHITE),
    inner: T.wall,
    floor: T.floor,
    ceiling: T.ceiling,
    walls: {
      front: {
        openings: [{ type: "shopfront", c: 0, w: 11.2, h: 3.2, door: "double", doorOpen: 0, doorW: 2.0, swing: "in" }],
      },
      right: {
        openings: [
          { type: "window", at: 4.0, w: 5.6, h: 2.1, sill: 0.8, style: "fixed", cols: 3, rows: 1 },
          { type: "door", at: 11.8, w: 1.2, h: 2.2, leaf: "glass", open: 1, swing: "out", hinge: "left" },
        ],
      },
      back: { inner: T.back, openings: [] },
    },
  });
  const P = shop.userData.parts;
  const entityHitMeshes: THREE_NS.Mesh[] = [];

  // Front double glass door leaves (animated automatically as staff/customers approach)
  const frontDoorLeaves = ((P.front?.userData?.openings?.[0]?.userData?.leaves ?? []) as THREE_NS.Group[]);

  // Hanging boutique glowing OPEN / CLOSED neon sign mounted inside front glass window
  const neonOpenTex = createNeonSignTex(false);
  const neonClosedTex = createNeonSignTex(true);
  const neonMat = new THREE.MeshStandardMaterial({
    map: neonOpenTex,
    emissiveMap: neonOpenTex,
    emissive: new THREE.Color("#ffffff"),
    emissiveIntensity: initialPreset === "night" || initialPreset === "dusk" ? 1.85 : 0.95,
    roughness: 0.25,
  });
  const neonSignGroup = group(-2.2, 2.04, 0.04, 0, scene!);
  box(0.56, 0.29, 0.032, mat("#1d161b", { roughness: 0.45, metalness: 0.5 }), 0, 0, -0.01, neonSignGroup);
  const neonFace = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.26), neonMat);
  neonFace.position.set(0, 0, 0.012);
  neonSignGroup.add(neonFace);
  // Two slim brass hanging cords up to transom bar
  for (const sx of [-0.2, 0.2]) {
    box(0.008, 0.36, 0.008, mat(GOLD, { metalness: 0.8, roughness: 0.3 }), sx, 0.32, -0.005, neonSignGroup);
  }

  // Two signature brushed-gold cylindrical columns
  const cols = [-5.33, -10.67].map((z) => {
    const g = group(0, 0, z, 0, scene!);
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, CY, 32),
      mat("#c9a24b", { metalness: 0.85, roughness: 0.28 }),
    );
    c.position.y = CY / 2;
    c.castShadow = true;
    g.add(c);
    return g;
  });

  // Closed staff door on back wall
  box(1.06, 2.2, 0.03, mat("#5e1337"), 4.05, 1.1, -15.99);
  box(0.9, 2.1, 0.04, mat("#7a1a47", { roughness: 0.5 }), 4.05, 1.05, -15.98);
  box(0.04, 0.12, 0.05, mat(GOLD, { metalness: 0.8, roughness: 0.3 }), 3.72, 1.05, -15.95);

  // Upper storey, flat roof, five-foot way slab & columns
  const upperStorey = group(0, 0, 0, 0, scene!);
  arch.room({
    parent: upperStorey,
    y: 3.95,
    z: -6.8,
    w: 12.6,
    d: 18.8,
    h: 3.6,
    outer: M.plaster(WHITE),
    floor: M.concrete(),
    ceiling: "plain",
    skirting: false,
    walls: {
      front: { openings: [-4.5, -1.5, 1.5, 4.5].map((c) => ({ type: "window", c, w: 1.9, h: 1.4, sill: 1.8, style: "fixed", cols: 2 })) },
      right: { openings: [2.6, 6.6, 10.6, 14.6].map((at) => ({ type: "window", at, w: 1.9, h: 1.4, sill: 1.8, style: "fixed", cols: 2 })) },
    },
  });
  arch.flatRoof({ parent: upperStorey, y: 7.55, z: -6.8, w: 12.6, d: 18.8, parapet: 0.6, wall: M.plaster(WHITE) });
  box(1.8, 1.3, 1.8, mat("#d9d9d6", { roughness: 0.5 }), -3, 8.45, -12, upperStorey);
  box(0.9, 0.5, 0.7, mat("#c9c9c9"), 3, 8.05, -3, upperStorey);
  box(12.6, 0.16, 2.4, mat("#ebe6dc"), 0, 3.87, 1.4, upperStorey);
  box(12.6, 0.5, 0.3, mat(WHITE), 0, 3.55, 2.45, upperStorey);
  [-6.1, 0, 6.1].forEach((x) => arch.column({ x, z: 2.4, w: 0.4, h: 3.8, material: M.plaster(WHITE) }));
  [-4.5, -1.5, 1.5, 4.5].forEach((x) => box(2.2, 0.08, 0.5, mat(WHITE), x, 7.25, 2.85, upperStorey));
  [2.6, 6.6, 10.6, 14.6].forEach((a) => box(0.5, 0.08, 2.2, mat(WHITE), 6.55, 7.25, 2.6 - 0.2 - a, upperStorey));

  // Illuminated exterior brand fascia signs
  const exteriorSigns = group(0, 0, 0, 0, scene!);
  const frontSign = brandSign(11.8, 1.35, 0, 4.72, 2.67, 0, exteriorSigns, {
    tagline: "BRICK BOUQUETS · BANGI",
    variant: "light",
    scale: 0.95,
    glow: 0.15,
  });
  const sideSign = brandSign(5.2, 1.2, 6.37, 4.75, -9, PI / 2, exteriorSigns, {
    variant: "light",
    scale: 0.85,
    glow: 0.15,
  });
  const frontSignMat = (frontSign.userData.faceMat as THREE_NS.MeshStandardMaterial) ?? null;
  const sideSignMat = (sideSign.userData.faceMat as THREE_NS.MeshStandardMaterial) ?? null;

  arch.floor({ x: 0, y: 0.02, z: 1.5, w: 12.6, d: 2.6, t: 0.1, material: M.floorTile("#ddd6c9", 0.4) });
  const blushMat = mat(BLUSH, { roughness: 0.8 });
  box(0.03, 0.78, 11.0, blushMat, 6.315, 0.39, -5.7);
  box(0.03, 0.78, 3.7, blushMat, 6.315, 0.39, -14.3);
  arch.awning({ x: 6.3, y: 3.3, z: -4.0, ry: PI / 2, w: 6.2, depth: 1.3, style: "striped", color: PLUM });
  arch.awning({ x: 6.3, y: 2.55, z: -11.8, ry: PI / 2, w: 1.9, depth: 1.0, style: "metal", color: PLUM_DARK });
  panel(textTex("RIDER", { w: 512, h: 160, bg: PLUM, color: CREAM }), 1.1, 0.34, { x: 6.33, y: 3.0, z: -11.8, ry: PI / 2 });
  arch.airconCompressor({ x: 6.3, y: 2.9, z: -14.6, ry: PI / 2 });
  arch.downpipe({ x: 6.3, z: -15.9, ry: PI / 2, h: 7.5 });

  // ------------------------------------------------------------------ MALAYSIAN TOWN & STREET
  env.ground({ kind: "asphalt", w: 260, d: 260 });
  town.shoplotRow({ z: -6.4, units: [{}, { storeys: 3 }, {}, {}], gapFor: { at: 4, w: 12.6 } });
  env.ground({ kind: "paving", w: 46, d: 2.3, x: -11, z: 3.8, y: 0.015 });
  const pk = env.parking({ bays: 10, x: -8.2, z: 7.6 });
  // Bays 0-4 belong to neighbouring shoplots (static parked cars); Bays 5-9 right in front of Ayasha Blooms are dynamic!
  const STATIC_NEIGHBOR_CARS: ([string, string] | null)[] = [
    ["sedan", "silver"],
    ["hatch", "red"],
    null,
    ["suv", "white"],
    ["mpv", "champagne"],
    null,
    null,
    null,
    null,
    null,
  ];
  const carBays: CarParkingBay[] = [];
  (pk.userData.anchors.bays as { x: number; z: number; ry: number }[]).forEach((b, i) => {
    const c = STATIC_NEIGHBOR_CARS[i];
    if (c) {
      vehicles.car({ parent: pk, ...b, style: c[0], color: c[1], steer: ((i % 3) - 1) * 0.2 });
    } else if (i >= 5) {
      const wx = -8.2 + b.x;
      const wz = 7.6 + b.z;
      carBays.push({
        id: `car_bay_${i}`,
        bayIndex: i,
        x: wx,
        z: wz,
        ry: b.ry,
        doorX: wx + 1.24,
        doorZ: wz - 0.05,
        walkwayX: wx + 1.15,
        walkwayZ: 4.15,
      });
    }
  });

  // Pre-allocated pool of 4 dynamic customer cars (arrive on LHT road, park nose-in, reverse & depart)
  const customerCarSpecs: { style: string; color: string; plate: string }[] = [
    { style: "hatch", color: "blue", plate: "VKG 4821" },
    { style: "sedan", color: "maroon", plate: "WXY 2904" },
    { style: "suv", color: "white", plate: "BQA 7718" },
    { style: "mpv", color: "silver", plate: "VLA 6153" },
  ];
  const customerCars: PooledCustomerCar[] = customerCarSpecs.map((spec, id) => {
    const g = vehicles.car({
      x: -46,
      z: 12.1,
      ry: PI / 2,
      style: spec.style,
      color: spec.color,
      plate: spec.plate,
      dynamic: true,
    }) as THREE_NS.Group;
    attachEntityHitbox(g, { kind: "car", id }, 2.0, 1.7, 4.4, 0, 0.85, 0, entityHitMeshes);
    g.visible = false;
    return { id, group: g, style: spec.style, color: spec.color, plate: spec.plate };
  });

  // 3 live kapcai parking spots on the open front-right apron (completely unobstructed driveway from main road!)
  const motoBays: MotoParkingBay[] = [
    { id: "moto_bay_0", x: 4.85, z: 4.25, ry: PI - 0.14, dismountX: 4.25, dismountZ: 3.85, walkwayX: 4.1, walkwayZ: 3.6 },
    { id: "moto_bay_1", x: 5.8, z: 4.25, ry: PI + 0.06, dismountX: 5.2, dismountZ: 3.85, walkwayX: 4.4, walkwayZ: 3.6 },
    { id: "moto_bay_2", x: 6.7, z: 4.25, ry: PI + 0.18, dismountX: 6.1, dismountZ: 3.85, walkwayX: 4.7, walkwayZ: 3.6 },
  ];

  // Pre-allocated pool of 3 dynamic customer kapcai motorcycles with outfit-matched helmeted riders
  const customerMotoSpecs: { color: string; plate: string; presetIndex: number; helmetColor: string }[] = [
    { color: "#b3202a", plate: "BPK 713", presetIndex: 3, helmetColor: "#222429" },
    { color: "#1f3f7a", plate: "VJM 482", presetIndex: 5, helmetColor: "#f0eee9" },
    { color: "#25272c", plate: "WTR 915", presetIndex: 9, helmetColor: "#8c1d4e" },
  ];
  const customerMotos: PooledCustomerMoto[] = customerMotoSpecs.map((spec, id) => {
    const g = vehicles.kapcai({
      x: -44,
      z: 11.25,
      ry: PI / 2,
      color: spec.color,
      plate: spec.plate,
      helmetColor: spec.helmetColor,
      stand: "side",
      dynamic: true,
    }) as THREE_NS.Group;
    const motoBody = (g.userData.moto?.body as THREE_NS.Group) ?? g;
    const riderGroup = people.customer(spec.presetIndex, {
      parent: motoBody,
      x: 0,
      y: 0,
      z: -0.25,
      pose: "ride",
      seatH: 0.765,
      gripH: 0.985,
      gripF: 0.55,
      gripHalf: 0.27,
      footH: 0.3,
      footF: 0.23,
      head: "helmet",
      headColor: spec.helmetColor,
      bag: "none",
    }) as THREE_NS.Group;
    attachEntityHitbox(g, { kind: "moto", id }, 1.1, 1.5, 2.2, 0, 0.75, 0, entityHitMeshes);
    g.visible = false;
    riderGroup.visible = false;
    return { id, group: g, riderGroup, presetIndex: spec.presetIndex, color: spec.color };
  });

  // Ambient passing road traffic (3 cars + 2 kapcai motorcycles cruising Malaysian LHT lanes with polite yielding)
  const roadVehicles: PooledRoadVehicle[] = [
    {
      id: 0,
      kind: "car",
      lane: "east",
      speed: 7.4,
      group: vehicles.car({ x: -34, z: 12.1, ry: PI / 2, style: "sedan", color: "charcoal", plate: "VHF 3321", dynamic: true }) as THREE_NS.Group,
    },
    {
      id: 1,
      kind: "car",
      lane: "west",
      speed: 7.9,
      group: vehicles.car({ x: 32, z: 15.7, ry: -PI / 2, style: "hatch", color: "red", plate: "WUB 8014", dynamic: true }) as THREE_NS.Group,
    },
    {
      id: 2,
      kind: "car",
      lane: "west",
      speed: 6.8,
      group: vehicles.car({ x: 6, z: 15.7, ry: -PI / 2, style: "suv", color: "sage", plate: "BPP 5190", dynamic: true }) as THREE_NS.Group,
    },
    ...([
      { id: 3, lane: "east" as const, z: 11.25, x: -16, ry: PI / 2, speed: 8.6, color: "#1f3f7a", preset: 1, helmet: "#f0eee9" },
      { id: 4, lane: "west" as const, z: 16.45, x: 22, ry: -PI / 2, speed: 8.9, color: "#b3202a", preset: 9, helmet: "#232327" },
    ]).map((ms) => {
      const mg = vehicles.kapcai({
        x: ms.x,
        z: ms.z,
        ry: ms.ry,
        color: ms.color,
        stand: "none",
        headlight: true,
        dynamic: true,
      }) as THREE_NS.Group;
      const mb = (mg.userData.moto?.body as THREE_NS.Group) ?? mg;
      people.customer(ms.preset, {
        parent: mb,
        x: 0,
        y: 0,
        z: -0.25,
        pose: "ride",
        seatH: 0.765,
        gripH: 0.985,
        gripF: 0.55,
        gripHalf: 0.27,
        footH: 0.3,
        footF: 0.23,
        head: "helmet",
        headColor: ms.helmet,
        bag: "none",
      });
      return { id: ms.id, kind: "moto" as const, lane: ms.lane, speed: ms.speed, group: mg };
    }),
  ];

  env.road({ length: 160, z: 13.9, x: -10 });
  env.road({ length: 60, along: "z", x: 12.6, z: -19.9 });
  env.sidewalk({ from: [7.55, 3.6], to: [7.55, -50], w: 2.5, h: 0.08, kerb: 1 });
  env.sidewalk({ from: [17.6, 10], to: [17.6, -50], w: 2.5, h: 0.08, kerb: -1 });
  env.sidewalk({ from: [-80, 18.9], to: [60, 18.9], w: 2.6, h: 0.08, kerb: -1 });
  env.ground({ kind: "paving", w: 140, d: 8, x: -10, z: 24.2, y: 0.015 });
  town.shoplotRow({ x: 28.2, z: -16, ry: -PI / 2, units: 4, signOffset: 5 });
  town.mosque({ x: 12.6, z: -78 });
  town.apartmentBlock({ x: -30, z: -95, floors: 14, haze: 0.35 });
  town.apartmentBlock({ x: -80, z: -70, floors: 10, ry: 0.5, haze: 0.4, color: "#e9ded6" });
  town.skyline({ radius: 210, arc: [-180, 180], count: 40, style: "suburb" });
  [
    [17.7, -9],
    [17.7, -22],
    [17.7, -36],
    [7.6, -24],
    [7.6, -38],
    [-36, 4.5],
    [-34, 19.4],
    [-12, 19.6],
    [42, 19.4],
  ].forEach(([x, z], i) => env.tree({ kind: i % 3 === 2 ? "ketapang" : "angsana", x, z, h: 9.5 + (i % 3) }));
  const isInitialNight = initialPreset === "dusk" || initialPreset === "night";
  const streetLamps = [
    env.lampPost({ style: "street", x: 17.3, z: 3.5, ry: -PI / 2, dynamic: true, on: isInitialNight }) as THREE_NS.Group,
    env.lampPost({ style: "street", x: -14, z: 18.3, ry: PI, dynamic: true, on: isInitialNight }) as THREE_NS.Group,
    env.lampPost({ style: "street", x: 17.3, z: -28, ry: -PI / 2, dynamic: true, on: isInitialNight }) as THREE_NS.Group,
    env.lampPost({ style: "street", x: 3.5, z: 18.3, ry: PI, dynamic: true, on: isInitialNight }) as THREE_NS.Group,
  ];
  // Warm upper-storey window glow backdrops (subtle cozy office/studio glow at Dusk/Night)
  const upperWindowGlowMat = new THREE.MeshBasicMaterial({
    color: "#ffdfaa",
    transparent: true,
    opacity: isInitialNight ? 0.46 : 0,
    depthWrite: false,
  });
  for (const wx of [-3.2, 3.2]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.5), upperWindowGlowMat);
    pane.position.set(wx, 5.7, 2.38);
    upperStorey.add(pane);
  }
  const sidePane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), upperWindowGlowMat);
  sidePane.rotation.y = PI / 2;
  sidePane.position.set(6.1, 5.7, -3.5);
  upperStorey.add(sidePane);
  env.powerLines({ points: [[-70, 20.3], [-40, 20.3], [-10, 20.3]] });
  vehicles.parkedRow({ x: -14, z: 24.5, n: 9, seed: 4, gaps: 0.3 });

  // Yellow RIDER bay outside the side door
  const yel = mat("#e9c22f", { roughness: 0.7 });
  [7.25, 8.75].forEach((x) => box(0.08, 0.012, 2.6, yel, x, 0.087, -13.6));
  box(1.58, 0.012, 0.08, yel, 8.0, 0.087, -12.3);
  box(1.58, 0.012, 0.08, yel, 8.0, 0.087, -14.9);
  env.bollard({ x: 8.65, y: 0.08, z: -10.9 });
  env.bollard({ x: 8.65, y: 0.08, z: -15.4 });

  // Dynamic delivery scooter + rider (parked off-stage until rider_handover event, or parked nicely at bay)
  const riderScooter = vehicles.deliveryScooter({ x: 8.0, y: 0.08, z: -13.6, ry: 0, steer: 0.25 }) as THREE_NS.Group;
  const riderPerson = people.rider(0, { x: 7.45, y: 0.08, z: -12.0, ry: -PI / 2 + 0.2, pose: "stand" }) as THREE_NS.Group;
  riderScooter.visible = false;
  riderPerson.visible = false;

  // Static kapcai parked outside neighbouring kopitiam/restaurant
  [-9.2, -8.2, -7.3].forEach((x, i) =>
    vehicles.kapcai({ x, z: 3.9, ry: PI + (i - 1) * 0.12, color: ["#b3202a", "#1f3f7a", "#222"][i] }),
  );
  const aFrame = props.aFrameSign({ x: 2.3, y: 0.02, z: 2.9, ry: 0.25 }) as THREE_NS.Group;
  env.pottedPlant({ kind: "ficus", pot: "white", x: -1.7, y: 0.02, z: 0.75 });
  env.pottedPlant({ kind: "ficus", pot: "white", x: 1.7, y: 0.02, z: 0.75 });
  env.pottedPlant({ kind: "bougainvillea", pot: "terracotta", x: 5.6, y: 0.02, z: 1.0 });
  env.bin({ style: "park", x: -5.4, y: 0.02, z: 2.0 });
  env.planterBox({ x: 6.75, y: 0.08, z: -4, ry: PI / 2, w: 4.6, plants: "flowers" });

  // ------------------------------------------------------------------ INTERIOR B (LUXE BOUTIQUE)
  const I = group(0, 0, 0, 0, scene!);
  const hitMeshes: THREE_NS.Mesh[] = [];

  // 4 Production Stations (clockwise flow)
  product.stockWall({ parent: I, bays: 6, x: -5.85, z: -9.4, ry: PI / 2, metal: T.stockMetal, board: T.stockBoard });
  product.assemblyBench({ parent: I, x: -3.9, z: -13.6, wood: T.wood, metal: T.metal });
  product.assemblyBench({ parent: I, x: -1.3, z: -13.6, wood: T.wood, metal: T.metal });
  product.wrapStation({ parent: I, x: 1.9, z: -13.6, variant: "pink", wood: T.wrapWood, metal: T.wrapMetal });
  product.wrapStation({ parent: I, x: 4.25, z: -13.6, variant: "wild", wood: T.wrapWood, metal: T.wrapMetal });

  // Ready wall built EMPTY (fill: 0) — dynamically populated from real Supabase `siap` orders!
  const readyWall = product.readyWall({
    parent: I,
    bays: 3,
    x: 5.87,
    z: -9.05,
    ry: -PI / 2,
    wood: T.readyWood,
    back: T.readyBack,
    fill: 0,
    tags: false,
  }) as THREE_NS.Group;
  const readyItemsGroup = group(0, 0, 0, 0, readyWall);

  // Single authoritative 5-column Order Board on the plum back wall
  const orderBoard = props.orderBoard({ parent: I, x: 0, y: 2.25, z: -15.98, w: 3.1, h: 1.65, orders: [] }) as THREE_NS.Group;

  props.trolley({ parent: I, x: -4.6, z: -11.6, ry: 0.4, load: 3 });
  props.cartonStack({ parent: I, x: -5.5, z: -15.3, n: 7 });
  props.cartonStack({ parent: I, x: 5.4, z: -15.4, n: 4 });
  props.wallClock({ parent: I, x: -3.2, y: 2.9, z: -15.98 });
  props.aircon({ parent: I, x: 3.0, y: 3.2, z: -15.98 });
  props.fireExtinguisher({ parent: I, x: 5.2, z: -15.98 });

  // Counter + feature wall + live Order Screen TV
  props.counter({ parent: I, x: 2.6, z: -8.3, w: 2.8, front: T.ctFront, top: T.ctTop });
  box(3.3, 2.7, 0.16, mat(T.feat, { roughness: 0.6 }), 2.6, 1.35, -10.0, I);
  props.logoWall({ parent: I, x: 2.0, y: 2.0, z: -9.915, w: 1.9, variant: T.logo, frame: false });
  const orderScreen = props.orderScreen({ parent: I, x: 3.65, y: 1.95, z: -9.915, w: 1.02, orders: [] }) as THREE_NS.Group;
  product.bouquet({ parent: I, variant: "rose", stand: true, x: 1.55, y: 1.05, z: -8.3 });
  product.kitBox({ parent: I, product: 3, x: 3.55, y: 1.05, z: -8.45, ry: 0.3 });

  // Front-left display zone & flower wall photo corner
  props.flowerWall({ parent: I, x: -6.08, z: -2.4, ry: PI / 2, w: 2.6, h: 2.6 });
  const pl = props.plinth({ parent: I, x: -2.7, z: -2.2, set: 3, color: T.plinth, base: T.plinthBase });
  (pl.userData.anchors.tops as [number, number, number][]).forEach(([x, y, z], i) =>
    product.bouquet({ parent: pl, x, y, z, stand: true, variant: ["thumb", "wild", "pink"][i], detail: 2 }),
  );
  const dt = props.displayTable({ parent: I, shape: "round", w: 1.2, x: -3.9, z: -4.7, top: T.table });
  (dt.userData.anchors.spots as [number, number, number][]).forEach(([x, y, z], i) =>
    i === 1
      ? product.flowerBox({ parent: dt, x, y, z })
      : product.bouquet({ parent: dt, x, y, z, stand: true, variant: ["flower", "rose", "rose"][i] }),
  );
  const pl2 = props.plinth({ parent: I, x: -1.3, z: -4.6, set: 2, color: T.plinth, base: T.plinthBase });
  (pl2.userData.anchors.tops as [number, number, number][]).forEach(([x, y, z], i) =>
    i
      ? product.flowerBox({ parent: pl2, x, y, z, variant: "petite" })
      : product.bouquet({ parent: pl2, x, y, z, stand: true, variant: "wild", detail: 2 }),
  );
  const gd = props.gondola({ parent: I, x: -4.3, z: -0.75, ry: 0, w: 1.6, h: 1.1 });
  product.kitStack({ parent: gd, n: 3, x: -0.4, y: gd.userData.anchors.levels[0], z: gd.userData.anchors.sides[1] });
  [0, 3, 4].forEach((p, i) =>
    product.kitBox({
      parent: gd,
      product: p,
      x: -0.45 + i * 0.45,
      y: gd.userData.anchors.levels[2] ?? 1.1,
      z: gd.userData.anchors.sides[1],
      ry: PI,
    }),
  );

  // Waiting lounge by side windows
  props.rug({ parent: I, x: 3.9, z: -3.7, w: 3.4, d: 2.6, pattern: T.rug[0], color: T.rug[1], accent: T.rug[2] });
  const sofa = props.sofa({ parent: I, x: 5.45, z: -3.7, ry: -PI / 2, seats: 3, color: T.sofa });
  props.armchair({ parent: I, x: 2.5, z: -2.8, ry: PI / 2 + 0.25, color: T.arm });
  props.armchair({ parent: I, x: 2.5, z: -4.6, ry: PI / 2 - 0.25, color: T.arm });
  const cf = props.coffeeTable({ parent: I, x: 3.95, z: -3.7 });
  props.vases({ parent: cf, y: cf.userData.anchors.top, n: 2 });
  props.plant({ parent: I, kind: "fiddle", x: 5.5, z: -0.8, pot: T.pot });
  props.plant({ parent: I, kind: "palm", x: 5.4, z: -6.3, pot: T.pot });
  props.plant({ parent: I, kind: "monstera", x: -5.3, z: -5.4, pot: T.pot });
  props.plant({ parent: I, kind: "snake", x: 1.0, z: -9.6, pot: "white" });
  props.planter({ parent: I, x: 1.3, z: -6.9, w: 1.4, ry: PI / 2 });
  props.doormat({ parent: I, x: 0, z: -0.75 });
  const posterGroup = props.posterRow({ parent: I, x: -6.09, y: 2.0, z: -4.9, ry: PI / 2, n: 2, w: 0.5 }) as THREE_NS.Group;

  // Hanging station signs & brass lighting
  const hs = (text: string, sub: string, x: number, z: number, ry = 0) =>
    props.hangingSign({ parent: I, text, sub, x, y: CY, z, ry, drop: CY - 2.55 - 0.42, metal: T.signMetal });
  hs("KIT STOCK", "Brick kit boxes", -4.5, -9.4, PI / 2);
  hs("ASSEMBLY", "Build station", -2.6, -12.4);
  hs("WRAPPING", "Wrap & ribbon", 2.75, -12.4);
  hs("READY", "Ready for pickup", 4.75, -9.05, PI / 2);
  hs("COUNTER", "Pay & collect", 2.6, -7.7);

  [
    [-3.9, -4.7],
    [-2.7, -2.4],
    [-1.3, -4.6],
  ].forEach(([x, z]) => props.pendant({ parent: I, x, y: CY, z, drop: 1.25, shade: T.pend[0], color: T.pend[1] }));
  [
    [3.3, -3.0],
    [4.5, -4.4],
  ].forEach(([x, z]) => props.pendant({ parent: I, x, y: CY, z, drop: 1.35, shade: T.pend2[0], color: T.pend2[1] }));
  [1.7, 2.6, 3.5].forEach((x) => props.pendant({ parent: I, x, y: CY, z: -8.3, drop: 1.55, shade: T.pend3[0], color: T.pend3[1] }));
  [-3.9, -1.3, 1.9, 4.25].forEach((x) =>
    props.pendant({ parent: I, x, y: CY, z: -13.5, drop: 1.3, shade: T.pend3[0], color: T.pend3[1] }),
  );
  props.trackLight({ parent: I, x: -4.2, y: CY, z: -9.4, ry: -PI / 2, len: 6, heads: 6, color: T.track });
  props.trackLight({ parent: I, x: 4.4, y: CY, z: -9.05, ry: PI / 2, len: 3.2, heads: 4, color: T.track });
  props.trackLight({ parent: I, x: -3, y: CY, z: -1.6, len: 4, heads: 5, aim: -0.5, color: T.track });

  // Interior B luxe signature touches: warm cove lighting, plum marble floor inlay, downlights, glass display cabinets, cluster globes
  const coveMat = new THREE.MeshStandardMaterial({
    color: "#fff4e2",
    emissive: "#ffe9c8",
    emissiveIntensity: 1.5,
  });
  box(11.6, 0.05, 0.14, coveMat, 0, CY - 0.03, -0.4, I);
  box(11.6, 0.05, 0.14, coveMat, 0, CY - 0.03, -15.8, I);
  box(0.14, 0.05, 15.2, coveMat, -5.9, CY - 0.03, -8, I);
  box(0.14, 0.05, 15.2, coveMat, 5.9, CY - 0.03, -8, I);
  const inlay = mat(PLUM, { roughness: 0.35 });
  box(11.2, 0.012, 0.12, inlay, 0, 0.017, -0.7, I);
  box(11.2, 0.012, 0.12, inlay, 0, 0.017, -15.4, I);
  box(0.12, 0.012, 14.7, inlay, -5.6, 0.017, -8.05, I);
  box(0.12, 0.012, 14.7, inlay, 5.6, 0.017, -8.05, I);
  for (let x = -4.5; x <= 4.5; x += 3) for (let z = -2; z >= -14.5; z -= 3.1) props.downlight({ parent: I, x, y: CY, z });
  props.glassCabinet({ parent: I, x: -1.2, z: -7.3 });
  props.glassCabinet({ parent: I, x: -2.4, z: -7.3 });
  [
    [-2.3, -2.5, 1.7],
    [-3.1, -2.0, 2.0],
    [-2.9, -2.9, 1.4],
  ].forEach(([x, z, d]) => props.pendant({ parent: I, x, y: CY, z, drop: d, shade: "globe", color: "#c9a24b" }));

  // ------------------------------------------------------------------ CAST (Shah, Aisyah, ambient shoppers, dynamic pickup guest)
  const shah = people.SHAH({
    outfit: "u1",
    x: -1.35,
    z: -14.42,
    ry: 0,
    pose: "stand",
  }) as THREE_NS.Group;
  const aisyah = people.AISYAH({
    outfit: "u1",
    x: 1.95,
    z: -14.42,
    ry: 0,
    pose: "stand",
  }) as THREE_NS.Group;

  // Dedicated carry slots attached to Shah & Aisyah's spine so carried kit boxes / bouquets sway naturally
  const shahCarry = group(0, 0.05, 0.36, 0, shah.userData.joints.spine);
  const aisyahCarry = group(0, 0.04, 0.35, 0, aisyah.userData.joints.spine);

  // Exact world-space seating anchors computed from the sofa (3 seats) and both armchairs
  const sofaSeatsLocal = (sofa.userData.anchors.seats as [number, number, number][]) ?? [[0, 0.43, 0.1]];
  const loungeSeats: LoungeSeatAnchor[] = [
    ...sofaSeatsLocal.map((s, idx) => {
      // Sofa sits at (5.45, 0, -3.7) with ry = -PI/2 -> local (lx, ly, lz) maps to (5.45 - lz, ly, -3.7 + lx)
      const wx = 5.45 - s[2];
      const wz = -3.7 + s[0];
      return {
        id: `sofa_${idx}`,
        x: wx,
        z: wz,
        seatH: s[1],
        face: -PI / 2,
        approachX: 4.72,
        approachZ: wz,
        gatewayNode: (wz > -3.7 ? "aisle_lounge_mid" : "aisle_lounge_back") as LoungeSeatAnchor["gatewayNode"],
      };
    }),
    ...[
      { id: "armchair_1", cx: 2.5, cz: -2.8, ry: PI / 2 + 0.25, gateway: "aisle_lounge_entry" as const },
      { id: "armchair_2", cx: 2.5, cz: -4.6, ry: PI / 2 - 0.25, gateway: "aisle_lounge_back" as const },
    ].map((ac) => ({
      id: ac.id,
      x: ac.cx + Math.sin(ac.ry) * 0.1,
      z: ac.cz + Math.cos(ac.ry) * 0.1,
      seatH: 0.43,
      face: ac.ry,
      approachX: ac.cx + Math.sin(ac.ry) * 0.68,
      approachZ: ac.cz + Math.cos(ac.ry) * 0.68,
      gatewayNode: ac.gateway,
    })),
  ];

  // Pre-allocated pool of 9 living Malaysian customers (presets 1-9; preset 0 stays reserved for live pickupCustomer)
  const emoteTextures = createEmoteTextures();
  const umbrellaColors = [PLUM, "#2f4e6d", "#c8a97e", "#3b5d47", "#8f3451", "#3e4652", "#b87a8c", "#4d3c5c", "#7c5244"];
  const pooledCustomers: PooledCustomer[] = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((presetIndex, id) => {
    const g = people.customer(presetIndex, {
      x: -17.5,
      z: 3.7,
      ry: PI / 2,
      pose: "stand",
      phone: "toggle",
    }) as THREE_NS.Group;
    const bagParent = (g.userData.joints?.wristR as THREE_NS.Object3D | undefined) ?? g.userData.joints.spine;
    const bag = product.paperBag({
      parent: bagParent,
      x: -0.02,
      y: -0.08,
      z: 0.01,
      ry: PI / 2,
      size: "S",
      stand: false,
    }) as THREE_NS.Group;
    bag.visible = false;

    const umbParent = (g.userData.joints?.wristL as THREE_NS.Object3D | undefined) ?? g.userData.joints.spine;
    const umbrella = buildBoutiqueUmbrella(umbrellaColors[id % umbrellaColors.length]);
    umbrella.position.set(0.01, -0.05, 0.02);
    umbParent.add(umbrella);

    const emoteMat = new THREE.SpriteMaterial({
      map: emoteTextures.heart,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    const emoteSprite = new THREE.Sprite(emoteMat);
    emoteSprite.position.set(0, 1.98, 0);
    emoteSprite.scale.set(0.34, 0.34, 1);
    emoteSprite.visible = false;
    g.add(emoteSprite);

    attachEntityHitbox(g, { kind: "customer", id }, 0.72, 1.8, 0.72, 0, 0.9, 0, entityHitMeshes);
    g.visible = false;
    const canSit = !(g.userData.person?.skirtLike as boolean);
    return {
      id,
      presetIndex,
      group: g,
      bag,
      canSit,
      label: `Customer #${id + 1}`,
      umbrella,
      emote: {
        sprite: emoteSprite,
        setKind: (kind: CustomerEmoteKind) => {
          emoteMat.map = emoteTextures[kind];
          emoteMat.needsUpdate = true;
        },
      },
    };
  });

  // Dynamic pickup customer (enters through front glass door during pickup_handover scenes!)
  const pickupCustomer = people.customer(0, { x: 0, z: 4.6, ry: PI, pose: "stand" }) as THREE_NS.Group;
  const pickupBag = product.paperBag({ parent: pickupCustomer.userData.joints.spine, x: 0.22, y: -0.1, z: 0.2, size: "M" }) as THREE_NS.Group;
  pickupBag.visible = false;
  pickupCustomer.visible = false;

  // Interactive station & character click hitboxes
  attachStationHitbox(I, "stock", 1.3, 2.3, 7.2, -5.6, 1.15, -9.4, hitMeshes);
  attachStationHitbox(I, "assembly", 5.2, 1.9, 2.0, -2.6, 0.95, -13.6, hitMeshes);
  attachStationHitbox(I, "wrapping", 4.8, 1.9, 2.0, 3.05, 0.95, -13.6, hitMeshes);
  attachStationHitbox(I, "ready", 1.2, 2.3, 3.8, 5.75, 1.15, -9.05, hitMeshes);
  attachStationHitbox(I, "counter", 3.3, 2.2, 2.2, 2.6, 1.1, -8.8, hitMeshes);
  attachStationHitbox(I, "board", 3.3, 1.9, 0.5, 0, 2.25, -15.85, hitMeshes);
  attachStationHitbox(shah, "shah", 0.7, 1.9, 0.7, 0, 0.95, 0, hitMeshes);
  attachStationHitbox(aisyah, "aisyah", 0.7, 1.8, 0.7, 0, 0.9, 0, hitMeshes);

  // Subtle brass hover highlight ring on the marble floor
  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.0, 48),
    new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
  );
  hoverRing.rotation.x = -PI / 2;
  hoverRing.position.set(0, 0.032, -8);
  hoverRing.visible = false;
  I.add(hoverRing);

  // Sparkle particles (golden brick dust / ribbon shimmer over active work station)
  const spCount = 32;
  const spPos = new Float32Array(spCount * 3);
  const spSeed = new Float32Array(spCount);
  for (let i = 0; i < spCount; i++) {
    spSeed[i] = Math.random() * 6.283;
    spPos[i * 3 + 1] = -10;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  const sparklePoints = new THREE.Points(
    spGeo,
    new THREE.PointsMaterial({
      color: "#ffd977",
      size: 0.075,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  sparklePoints.visible = false;
  I.add(sparklePoints);

  // Floating 3D event notification toast container (overlay layer)
  const toastGroup = group(0, 0, 0, 0, scene!);

  // Interior lighting
  fx.interiorFill({ x: 0, z: -8, w: 12.2, d: 16, h: CY, intensity: T.fill, color: T.fillColor });
  fx.indoors([I, P.floor, P.ceiling, ...cols], 0.5);
  fx.lamp({ x: -2.7, y: 2.4, z: -3.6, intensity: 9 });
  fx.lamp({ x: 3.9, y: 2.3, z: -3.7, intensity: 7 });
  fx.lamp({ x: 2.6, y: 2.1, z: -8.1, intensity: 7 });
  fx.lamp({ x: -2.6, y: 2.4, z: -13.2, intensity: 10 });
  fx.lamp({ x: 2.75, y: 2.4, z: -13.2, intensity: 10 });

  fx.finalize();

  // Collect exact ready bay slot coordinates from readyWall's 3 bays
  const readySlots: ReadySlotWorld[] = [];
  const bays = (readyWall.userData.bays ?? []) as THREE_NS.Group[];
  for (const bay of bays) {
    const slots = (bay.userData.slots ?? []) as { x: number; y: number; z: number; tagX: number; tagZ: number; clear: number; bs: number }[];
    for (const sl of slots) {
      readySlots.push({
        bay,
        x: bay.position.x + sl.x,
        y: sl.y,
        z: bay.position.z + sl.z,
        tagX: bay.position.x + sl.tagX,
        tagZ: bay.position.z + sl.tagZ,
        clear: sl.clear,
        bs: sl.bs,
      });
    }
  }
  // Prefer eye-level middle shelves first (level 1, then level 2, then level 0)
  readySlots.sort((a, b) => Math.abs(a.y - 1.05) - Math.abs(b.y - 1.05));

  // Track active floating toast animation
  let activeToast: { sprite: THREE_NS.Sprite; startY: number; age: number; maxAge: number } | null = null;
  let hoverTarget: ShopStationId | null = null;
  let lastReadyKey = "";
  const heldState = { shah: "", aisyah: "" };

  function setCutaway(enabled: boolean) {
    upperStorey.visible = !enabled;
    exteriorSigns.visible = !enabled;
    if (P.ceiling) P.ceiling.visible = !enabled;
  }

  function setDoorOpen(open: number) {
    const clamped = Math.max(0, Math.min(1, open));
    // Left leaf swings inward (+PI/2), right leaf swings inward (-PI/2)
    if (frontDoorLeaves[0]) frontDoorLeaves[0].rotation.y = clamped * (PI / 2);
    if (frontDoorLeaves[1]) frontDoorLeaves[1].rotation.y = -clamped * (PI / 2);
  }

  function setAtmosphere(preset: ShopAtmospherePreset) {
    fx.atmosphere(preset, { focus: [0.5, 0, -6], radius: 28 });
    const isNight = preset === "dusk" || preset === "night";
    coveMat.emissiveIntensity = isNight ? 2.4 : preset === "golden" ? 1.8 : 1.45;
    if (frontSignMat) frontSignMat.emissiveIntensity = isNight ? 0.95 : preset === "golden" ? 0.35 : 0.14;
    if (sideSignMat) sideSignMat.emissiveIntensity = isNight ? 0.9 : preset === "golden" ? 0.35 : 0.14;
    neonMat.emissiveIntensity = isNight ? 2.0 : preset === "golden" ? 1.35 : 0.95;
    upperWindowGlowMat.opacity = isNight ? 0.46 : preset === "golden" ? 0.16 : 0;
    for (const lamp of streetLamps) {
      (lamp.userData.lamp as { setNight?: (on: boolean) => void } | undefined)?.setNight?.(isNight);
    }
  }

  function syncOrders(orders: ShopOrderCard[], clockLabel: string) {
    props.updateOrderBoard(orderBoard, orders);
    props.updateOrderScreen(orderScreen, orders, clockLabel);

    // Populate READY shelf with real `siap` orders
    const readyOrders = orders.filter((o) => o.status === "siap");
    const readyKey = readyOrders.map((o) => `${o.id}:${o.variant}:${o.fulfilment}:${o.dueLabel}`).join("|");
    if (readyKey !== lastReadyKey) {
      lastReadyKey = readyKey;
      disposeGroupChildren(readyItemsGroup);
      readyOrders.slice(0, readySlots.length).forEach((ord, idx) => {
        const sl = readySlots[idx];
        if (!sl) return;
        const isBox = ord.variant.includes("box");
        if (isBox) {
          const fs = Math.min(1, (sl.clear - 0.01) / (ord.variant === "wild-flower-box" ? 0.48 : 0.44));
          product.flowerBox({
            parent: readyItemsGroup,
            x: sl.x,
            y: sl.y,
            z: sl.z,
            s: fs,
            variant: ord.variant,
            detail: 1,
            ry: ((idx % 3) - 1) * 0.12,
          });
        } else {
          product.bouquet({
            parent: readyItemsGroup,
            x: sl.x,
            y: sl.y,
            z: sl.z,
            s: sl.bs,
            variant: ord.variant,
            stand: true,
            detail: 1,
            ry: ((idx % 3) - 1) * 0.12,
          });
        }
        product.orderTag({
          parent: readyItemsGroup,
          x: sl.tagX,
          y: sl.y,
          z: sl.tagZ,
          lean: 0.22,
          no: ord.orderNo,
          name: ord.firstName,
          method: ord.fulfilment,
          time: ord.dueLabel,
        });
      });
    }
  }

  function syncOpenStatus(isClosed: boolean, reason: string | null) {
    props.updateAFrameSign(aFrame, isClosed, reason);
    const tex = isClosed ? neonClosedTex : neonOpenTex;
    if (neonMat.map !== tex) {
      neonMat.map = tex;
      neonMat.emissiveMap = tex;
      neonMat.needsUpdate = true;
    }
  }

  function syncPosters(products: ShopProductPoster[]) {
    const urls = products.map((p) => p.imageUrl).filter((u): u is string => !!u);
    if (urls.length === 0) return;
    // Find poster face materials created by props.posterFrame (via core.panel's userData.faceMat)
    const faceMats: THREE_NS.MeshStandardMaterial[] = [];
    posterGroup.traverse((ob) => {
      const faceMat = ob.userData?.faceMat as THREE_NS.MeshStandardMaterial | undefined;
      if (faceMat && "map" in faceMat) faceMats.push(faceMat);
    });
    faceMats.slice(0, urls.length).forEach((matRef, idx) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const tex = canvasTex(512, 728, (g: CanvasRenderingContext2D, w: number, h: number) => {
          g.fillStyle = "#fbf8f3";
          g.fillRect(0, 0, w, h);
          const mx = w * 0.11;
          const iw = w - 2 * mx;
          const ih = (iw * 5) / 4; // 4:5 catalog product aspect ratio
          const my = (h - ih) / 2;
          g.fillStyle = "rgba(0,0,0,.12)";
          g.fillRect(mx - 3, my - 3, iw + 6, ih + 6);
          const s = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
          const dw = img.naturalWidth * s;
          const dh = img.naturalHeight * s;
          g.save();
          g.beginPath();
          g.rect(mx, my, iw, ih);
          g.clip();
          g.drawImage(img, mx + (iw - dw) / 2, my + (ih - dh) / 2, dw, dh);
          g.restore();
        });
        matRef.map = tex;
        matRef.needsUpdate = true;
      };
      img.src = urls[idx];
    });
  }

  function setHoverStation(station: ShopStationId | null) {
    hoverTarget = station;
    if (!station) {
      hoverRing.visible = false;
      return;
    }
    const anchor = STATION_ANCHORS[station];
    hoverRing.position.set(anchor.center[0], 0.035, anchor.center[2]);
    hoverRing.scale.setScalar(anchor.ringRadius);
    hoverRing.visible = true;
  }

  function showFloatingToast(text: string, worldPos: [number, number, number], accentHex = PLUM) {
    if (activeToast) {
      toastGroup.remove(activeToast.sprite);
      activeToast.sprite.material.map?.dispose();
      activeToast.sprite.material.dispose();
      activeToast = null;
    }
    const padX = 36,
      h = 104,
      fs = 42;
    const probe = document.createElement("canvas").getContext("2d");
    const font = `600 ${fs}px "Jost", system-ui, sans-serif`;
    if (probe) probe.font = font;
    const tw = probe ? probe.measureText(text).width : text.length * 24;
    const w = Math.min(1024, Math.max(300, Math.ceil(tw + padX * 2 + 28)));
    const tex = canvasTex(w, h, (g: CanvasRenderingContext2D) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = "rgba(31, 22, 27, 0.92)";
      g.beginPath();
      g.roundRect(6, 6, w - 12, h - 12, (h - 12) / 2);
      g.fill();
      g.strokeStyle = accentHex;
      g.lineWidth = 6;
      g.stroke();
      g.fillStyle = GOLD;
      g.beginPath();
      g.arc(42, h / 2, 10, 0, PI * 2);
      g.fill();
      g.font = font;
      g.fillStyle = CREAM;
      g.textBaseline = "middle";
      g.textAlign = "left";
      g.fillText(text, 66, h / 2 + 2, w - 92);
    });
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
    );
    sp.position.set(worldPos[0], worldPos[1], worldPos[2]);
    const scaleH = 0.34;
    sp.scale.set((scaleH * w) / h, scaleH, 1);
    toOverlay(sp);
    toastGroup.add(sp);
    activeToast = { sprite: sp, startY: worldPos[1], age: 0, maxAge: 3.6 };
  }

  function setHeldItem(who: "shah" | "aisyah", item: "none" | "kit" | "bouquet" | "bag", variant: ShopBouquetVariant = "rose-bouquet") {
    const key = `${item}:${variant}`;
    if (heldState[who] === key) return;
    heldState[who] = key;
    const holder = who === "shah" ? shahCarry : aisyahCarry;
    disposeGroupChildren(holder);
    if (item === "kit") {
      product.kitBox({ parent: holder, product: variant, size: "S", flat: true, x: 0, y: -0.02, z: 0.02 });
    } else if (item === "bouquet") {
      if (variant.includes("box")) {
        product.flowerBox({ parent: holder, variant, s: 0.78, detail: 1, x: 0, y: -0.06, z: 0.04 });
      } else {
        product.bouquet({ parent: holder, variant, s: 0.85, detail: 1, x: 0, y: 0.02, z: 0.04 });
      }
    } else if (item === "bag") {
      product.paperBag({ parent: holder, size: "M", stand: true, x: 0, y: -0.14, z: 0.04 });
    }
  }

  function updateVisualEffects(time: number, dt: number, sparklePos: [number, number, number] | null) {
    // Gentle pulse on hovered station ring
    if (hoverTarget && hoverRing.visible) {
      const m = hoverRing.material as THREE_NS.MeshBasicMaterial;
      m.opacity = 0.45 + Math.sin(time * 4.5) * 0.18;
      const baseScale = STATION_ANCHORS[hoverTarget].ringRadius;
      hoverRing.scale.setScalar(baseScale * (1 + Math.sin(time * 3.5) * 0.025));
    }

    // Sparkle particles over active assembly / wrapping table
    if (sparklePos) {
      sparklePoints.visible = true;
      const attr = sparklePoints.geometry.attributes.position as THREE_NS.BufferAttribute;
      for (let i = 0; i < spCount; i++) {
        const phase = (time * 0.9 + spSeed[i]) % 1;
        const angle = spSeed[i] * 3.1 + time * 1.4;
        const r = 0.15 + Math.sin(spSeed[i] * 7) * 0.25;
        attr.setXYZ(
          i,
          sparklePos[0] + Math.cos(angle) * r,
          sparklePos[1] + phase * 0.65,
          sparklePos[2] + Math.sin(angle) * r,
        );
      }
      attr.needsUpdate = true;
    } else {
      sparklePoints.visible = false;
    }

    // Floating event toast drift + fade
    if (activeToast) {
      activeToast.age += dt;
      const p = activeToast.age / activeToast.maxAge;
      if (p >= 1) {
        toastGroup.remove(activeToast.sprite);
        activeToast.sprite.material.map?.dispose();
        activeToast.sprite.material.dispose();
        activeToast = null;
      } else {
        activeToast.sprite.position.y = activeToast.startY + p * 0.42;
        const alpha = p < 0.15 ? p / 0.15 : p > 0.72 ? (1 - p) / 0.28 : 1;
        activeToast.sprite.material.opacity = Math.max(0, Math.min(1, alpha));
      }
    }
  }

  return {
    shah,
    aisyah,
    shahCarry,
    aisyahCarry,
    pickupCustomer,
    pickupBag,
    riderScooter,
    riderPerson,
    pooledCustomers,
    loungeSeats,
    carBays,
    motoBays,
    customerCars,
    customerMotos,
    roadVehicles,
    orderBoard,
    orderScreen,
    aFrame,
    readyWall,
    readyItemsGroup,
    upperStorey,
    exteriorSigns,
    ceiling: P.ceiling ?? null,
    hitMeshes,
    entityHitMeshes,
    hoverRing,
    sparklePoints,
    coveMat,
    frontSignMat,
    sideSignMat,
    toastGroup,
    setCutaway,
    setAtmosphere,
    setDoorOpen,
    syncOrders,
    syncOpenStatus,
    syncPosters,
    setHoverStation,
    showFloatingToast,
    updateVisualEffects,
    setHeldItem,
  };
}
