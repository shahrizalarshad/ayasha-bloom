import type * as THREE_NS from "three";
import type { ShopAtmospherePreset } from "@/lib/shop3d";
import { THREE, box, cyl, mat, group, canvasTex, env, PLUM, CREAM } from "./lib/index.js";

export type BuiltBeachfront = {
  root: THREE_NS.Group;
  update: (time: number, dt: number) => void;
  setAtmosphere: (preset: ShopAtmospherePreset) => void;
};

const PI = Math.PI;

/** Procedural ocean gradient texture: shallow crystal aqua near shore -> turquoise -> deep tropical blue. */
function makeOceanTexture(): THREE_NS.CanvasTexture {
  const tex = canvasTex(512, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, "#7de1df"); // very shallow shoreline
    grad.addColorStop(0.08, "#45c9cf"); // crystal turquoise
    grad.addColorStop(0.22, "#1fa7be"); // tropical reef blue
    grad.addColorStop(0.48, "#157ca3"); // mid ocean
    grad.addColorStop(0.82, "#0f5680"); // deep blue
    grad.addColorStop(1.0, "#124970"); // horizon
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Subtle sunlit wave streaks parallel to the shore
    for (let i = 0; i < 240; i++) {
      const x = ((i * 73) % w);
      const y = ((i * 41) % h);
      const len = 28 + ((i * 19) % 64);
      const alpha = y < h * 0.25 ? 0.14 : 0.08;
      g.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      g.fillRect(x, y, len, 2);
      if (x + len > w) g.fillRect(x - w, y, len, 2);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/** Procedural soft sea-foam band texture for rolling shoreline waves. */
function makeFoamTexture(): THREE_NS.CanvasTexture {
  const tex = canvasTex(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // Soft white bubbly gradient strip with organic wavy edge
    for (let x = 0; x < w; x += 2) {
      const wave = Math.sin((x / w) * PI * 6) * 14 + Math.sin((x / w) * PI * 14) * 6;
      const yMid = h * 0.52 + wave;
      const grad = g.createLinearGradient(0, yMid - 34, 0, yMid + 34);
      grad.addColorStop(0.0, "rgba(255,255,255,0)");
      grad.addColorStop(0.35, "rgba(244,252,255,0.68)");
      grad.addColorStop(0.55, "rgba(255,255,255,0.92)");
      grad.addColorStop(0.82, "rgba(235,250,255,0.35)");
      grad.addColorStop(1.0, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(x, 0, 2, h);
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(14, 1);
  return tex;
}

/** Builds a wooden beach lounger with fabric cushion. */
function buildLounger(
  parent: THREE_NS.Object3D,
  x: number,
  z: number,
  ry: number,
  towelColor: string,
  woodMat: THREE_NS.Material,
) {
  const g = group(x, 0, z, ry, parent);
  const fabric = mat(towelColor, { roughness: 0.9 });
  // Frame & legs
  box(0.72, 0.06, 1.85, woodMat, 0, 0.24, 0, g);
  for (const sx of [-0.31, 0.31]) {
    for (const sz of [-0.75, 0.75]) {
      box(0.06, 0.24, 0.06, woodMat, sx, 0.12, sz, g);
    }
  }
  // Reclined backrest
  const back = box(0.68, 0.05, 0.72, woodMat, 0, 0.44, -0.68, g);
  back.rotation.x = 0.56;
  // Soft beach towel / mattress
  box(0.64, 0.05, 1.12, fabric, 0, 0.29, 0.28, g);
  const backPad = box(0.62, 0.05, 0.68, fabric, 0, 0.47, -0.66, g);
  backPad.rotation.x = 0.56;
  // Rolled pillow
  const pillow = cyl(0.075, 0.075, 0.5, mat("#fbf5ee", { roughness: 0.85 }), 0, 0.62, -0.84, g, 10);
  pillow.rotation.z = PI / 2;
  return g;
}

/** Builds a traditional Malaysian beachfront wooden wakaf (gazebo). */
function buildWakaf(
  parent: THREE_NS.Object3D,
  x: number,
  z: number,
  lanternMat: THREE_NS.MeshStandardMaterial,
) {
  const g = group(x, 0, z, 0, parent);
  const timber = mat("#7b5134", { roughness: 0.82 });
  const deck = mat("#9a6d48", { roughness: 0.85 });
  const roofMat = mat("#6b3828", { roughness: 0.86 });

  // Raised deck platform & front steps
  box(4.4, 0.34, 3.8, deck, 0, 0.17, 0, g);
  box(2.0, 0.16, 0.55, deck, 0, 0.08, -2.1, g);

  // 4 corner timber posts
  for (const sx of [-1.95, 1.95]) {
    for (const sz of [-1.65, 1.65]) {
      box(0.16, 2.65, 0.16, timber, sx, 1.5, sz, g);
    }
  }
  // Low side railings / built-in benches facing the sea
  box(3.8, 0.1, 0.55, deck, 0, 0.66, -1.35, g);
  box(0.55, 0.1, 3.1, deck, -1.65, 0.66, 0, g);
  box(0.55, 0.1, 3.1, deck, 1.65, 0.66, 0, g);
  box(3.8, 0.55, 0.08, timber, 0, 0.96, -1.65, g);

  // Eaves fascia + pyramid tropical roof
  box(4.9, 0.14, 4.3, timber, 0, 2.86, 0, g);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.55, 4), roofMat);
  roof.position.set(0, 3.68, 0);
  roof.rotation.y = PI / 4;
  roof.scale.set(1.06, 1, 0.94);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Hanging warm lantern inside wakaf
  cyl(0.015, 0.015, 0.48, mat("#2a2226", { metalness: 0.5, roughness: 0.5 }), 0, 2.62, 0, g, 6);
  const bulb = cyl(0.11, 0.09, 0.24, lanternMat, 0, 2.34, 0, g, 10);
  bulb.castShadow = false;

  return g;
}

/** Builds a colourful Malaysian wooden sampan / coastal fishing boat. */
function buildSampan(
  parent: THREE_NS.Object3D,
  x: number,
  y: number,
  z: number,
  ry: number,
  hullColor: string,
  trimColor: string,
) {
  const g = group(x, y, z, ry, parent);
  const hull = mat(hullColor, { roughness: 0.62 });
  const trim = mat(trimColor, { roughness: 0.55 });
  const wood = mat("#8b613f", { roughness: 0.82 });

  // Tapered boat body
  box(1.15, 0.42, 3.1, hull, 0, 0.14, 0, g);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.25, 4), hull);
  bow.rotation.x = PI / 2;
  bow.rotation.y = PI / 4;
  bow.scale.set(1.1, 1, 0.52);
  bow.position.set(0, 0.22, 2.1);
  bow.castShadow = true;
  g.add(bow);

  const stern = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.9, 4), hull);
  stern.rotation.x = -PI / 2;
  stern.rotation.y = PI / 4;
  stern.scale.set(1.1, 1, 0.48);
  stern.position.set(0, 0.2, -1.9);
  stern.castShadow = true;
  g.add(stern);

  // Gunwale trim & wooden cross seats
  box(1.22, 0.07, 3.18, trim, 0, 0.36, 0, g);
  box(1.06, 0.05, 0.28, wood, 0, 0.28, -0.7, g);
  box(1.06, 0.05, 0.28, wood, 0, 0.28, 0.45, g);
  // Small bamboo canopy arch
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.2, 12, 1, true, -PI * 0.42, PI * 0.84), mat(CREAM, { roughness: 0.85, side: THREE.DoubleSide }));
  canopy.rotation.z = PI / 2;
  canopy.rotation.y = PI / 2;
  canopy.position.set(0, 0.52, -0.2);
  g.add(canopy);
  return g;
}

/**
 * Builds a scenic Malaysian beachfront ("Pantai") across the main road in front of the shop (z >= 20.2):
 * coastal promenade seawall, golden sloping sand, turquoise ocean with animated rolling waves,
 * leaning coconut palms, striped beach umbrellas & loungers, wooden wakaf gazebo, wooden jetty,
 * bobbing sampan boats, and distant tropical island silhouettes.
 */
export function buildBeachfront(
  parent: THREE_NS.Object3D | null,
  initialPreset: ShopAtmospherePreset,
): BuiltBeachfront {
  const root = group(0, 0, 0, 0, parent ?? undefined);
  const isInitialNight = initialPreset === "dusk" || initialPreset === "night";

  // ------------------------------------------------------------------ 1. GOLDEN SANDY BEACH (z = 20.2 .. 52)
  // Gently sloped beach plane so water naturally laps over the wet shoreline without z-fighting
  const sandMat = env.groundMat("sand", "#f0d9a8") as THREE_NS.MeshStandardMaterial;
  const beachW = 300;
  const beachD = 34;
  const beachGeo = new THREE.PlaneGeometry(beachW, beachD, 1, 16);
  beachGeo.rotateX(-PI / 2);
  const posAttr = beachGeo.attributes.position as THREE_NS.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const localZ = posAttr.getZ(i); // -17 (at z=20.2) to +17 (at z=54.2)
    const t = (localZ + beachD / 2) / beachD; // 0 at promenade -> 1 into sea
    // Flat dry beach for first 52%, then gentle slope into the water
    const y = t < 0.52 ? 0.025 - t * 0.04 : 0.004 - Math.pow((t - 0.52) / 0.48, 1.25) * 0.52;
    posAttr.setY(i, y);
  }
  beachGeo.computeVertexNormals();
  const beachMesh = new THREE.Mesh(beachGeo, sandMat);
  beachMesh.position.set(-10, 0, 20.2 + beachD / 2);
  beachMesh.receiveShadow = true;
  root.add(beachMesh);

  // Subtle wet-sand shoreline shimmer strip where waves wash up
  const wetSandMat = new THREE.MeshStandardMaterial({
    color: "#c6a774",
    roughness: 0.34,
    metalness: 0.06,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const wetGeo = new THREE.PlaneGeometry(beachW, 7.5);
  wetGeo.rotateX(-PI / 2);
  const wetSand = new THREE.Mesh(wetGeo, wetSandMat);
  wetSand.position.set(-10, -0.045, 41.2);
  wetSand.rotation.x = 0.015;
  wetSand.receiveShadow = true;
  root.add(wetSand);

  // ------------------------------------------------------------------ 2. TURQUOISE SEA & ANIMATED WAVES (z = 41 .. 255)
  const oceanTex = makeOceanTexture();
  const oceanMat = new THREE.MeshStandardMaterial({
    map: oceanTex,
    color: new THREE.Color("#ffffff"),
    roughness: 0.18,
    metalness: 0.14,
    transparent: true,
    opacity: 0.94,
  });
  const oceanGeo = new THREE.PlaneGeometry(340, 220);
  oceanGeo.rotateX(-PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(-10, -0.14, 151);
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // 3 layered animated surf foam bands washing up and receding along the shore
  const foamTex = makeFoamTexture();
  const foamBands: Array<{
    mesh: THREE_NS.Mesh;
    mat: THREE_NS.MeshStandardMaterial;
    baseZ: number;
    phase: number;
    amp: number;
  }> = [];
  for (let i = 0; i < 3; i++) {
    const fMat = new THREE.MeshStandardMaterial({
      map: foamTex,
      color: "#ffffff",
      roughness: 0.55,
      metalness: 0,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const fGeo = new THREE.PlaneGeometry(300, 2.9 + i * 0.45);
    fGeo.rotateX(-PI / 2);
    const fm = new THREE.Mesh(fGeo, fMat);
    const baseZ = 42.6 + i * 2.35;
    fm.position.set(-10, -0.115 + (2 - i) * 0.008, baseZ);
    fm.renderOrder = 1;
    root.add(fm);
    foamBands.push({ mesh: fm, mat: fMat, baseZ, phase: i * 2.1, amp: 1.15 - i * 0.18 });
  }

  // ------------------------------------------------------------------ 3. COASTAL PROMENADE SEAWALL & STEPS (z = 20.3)
  const wallMat = mat("#e8dfd1", { roughness: 0.86 });
  const capMat = mat("#9e724d", { roughness: 0.8 });
  // Segmented low seawall leaving 3 wide beach-access stair openings at x = -18, x = 0, x = 22
  const wallSegments: Array<[number, number]> = [
    [-80, -20.2],
    [-15.8, -2.2],
    [2.2, 19.8],
    [24.2, 62],
  ];
  for (const [x0, x1] of wallSegments) {
    const len = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    box(len, 0.38, 0.34, wallMat, cx, 0.19, 20.32, root);
    box(len + 0.06, 0.06, 0.42, capMat, cx, 0.41, 20.32, root);
  }
  // Wooden beach access steps at the 3 openings
  for (const sx of [-18, 0, 22]) {
    box(4.2, 0.1, 0.85, capMat, sx, 0.06, 20.55, root);
    box(4.2, 0.06, 0.75, capMat, sx, 0.03, 21.35, root);
  }

  // Warm coastal bollard lanterns along the promenade & jetty
  const lanternMat = new THREE.MeshStandardMaterial({
    color: "#fff5df",
    emissive: new THREE.Color("#ffcf86"),
    emissiveIntensity: isInitialNight ? 2.1 : 0.25,
    roughness: 0.35,
  });
  const postMat = mat("#362c2b", { roughness: 0.55, metalness: 0.45 });
  const addBollardLantern = (x: number, y: number, z: number) => {
    cyl(0.055, 0.065, 0.72, postMat, x, y + 0.36, z, root, 8);
    const l = cyl(0.052, 0.052, 0.18, lanternMat, x, y + 0.78, z, root, 8);
    l.castShadow = false;
    cyl(0.075, 0.075, 0.04, postMat, x, y + 0.89, z, root, 8);
  };
  for (const bx of [-30, -20.2, -15.8, -2.2, 2.2, 19.8, 24.2, 36]) {
    addBollardLantern(bx, 0.08, 20.32);
  }

  // Ocean-facing promenade park benches
  for (const bx of [-25, -9, 10, 31]) {
    env.bench({ parent: root, style: "park", x: bx, y: 0.08, z: 19.65, ry: 0, w: 1.7 });
  }

  // ------------------------------------------------------------------ 4. LEANING COCONUT PALMS & COASTAL GREENERY
  const palmSpecs: Array<{ x: number; z: number; h: number; lean: number; ry: number }> = [
    { x: -52, z: 24.0, h: 9.8, lean: 0.22, ry: 1.4 },
    { x: -41, z: 22.8, h: 8.6, lean: 0.18, ry: 1.7 },
    { x: -34, z: 28.5, h: 10.4, lean: 0.24, ry: 1.3 },
    { x: -29, z: 23.2, h: 8.2, lean: 0.15, ry: 1.9 },
    { x: -13.5, z: 22.6, h: 9.4, lean: 0.2, ry: 1.55 },
    { x: -10.8, z: 25.2, h: 7.8, lean: 0.25, ry: 1.2 },
    { x: 5.5, z: 23.0, h: 9.6, lean: 0.21, ry: 1.65 },
    { x: 8.8, z: 26.8, h: 8.4, lean: 0.24, ry: 1.35 },
    { x: 14.5, z: 22.8, h: 10.2, lean: 0.17, ry: 1.8 },
    { x: 26.5, z: 23.6, h: 9.0, lean: 0.22, ry: 1.5 },
    { x: 32.5, z: 29.0, h: 10.6, lean: 0.25, ry: 1.25 },
    { x: 39.0, z: 24.2, h: 8.8, lean: 0.19, ry: 1.7 },
    { x: 48.0, z: 26.5, h: 9.5, lean: 0.22, ry: 1.45 },
  ];
  for (const p of palmSpecs) {
    env.palm({ parent: root, kind: "coconut", x: p.x, y: 0.01, z: p.z, h: p.h, lean: p.lean, ry: p.ry });
  }

  // Coastal hibiscus shrubs & decorative rocks along the seawall edge
  for (const [sx, sz, kind] of [
    [-22.5, 21.1, "hibiscus"],
    [-14.2, 21.1, "bougainvillea"],
    [4.2, 21.1, "hibiscus"],
    [17.5, 21.1, "bougainvillea"],
    [28.5, 21.1, "hibiscus"],
  ] as const) {
    env.shrub({ parent: root, kind, x: sx, y: 0.02, z: sz, h: 0.85, w: 1.3 });
  }
  env.rockery({ parent: root, x: -37, y: 0.0, z: 33, w: 3.4, d: 2.2, n: 7, plants: false });
  env.rockery({ parent: root, x: 36, y: 0.0, z: 34, w: 3.8, d: 2.4, n: 8, plants: false });

  // ------------------------------------------------------------------ 5. STRIPED BEACH UMBRELLAS, LOUNGERS & WAKAF
  const loungerWood = mat("#c69c6d", { roughness: 0.82 });
  const umbrellaSets: Array<{ x: number; z: number; color: string; stripe: string; towel: string; ry: number }> = [
    { x: -16.5, z: 30.5, color: PLUM, stripe: CREAM, towel: "#f2a3bd", ry: 0.08 },
    { x: -11.5, z: 32.0, color: "#2b9aa8", stripe: "#ffffff", towel: "#f6e7c8", ry: -0.06 },
    { x: 5.0, z: 31.2, color: "#e07a5f", stripe: CREAM, towel: "#f8d49d", ry: 0.05 },
    { x: 11.2, z: 32.6, color: "#d9a441", stripe: "#ffffff", towel: "#8fd3d8", ry: -0.08 },
    { x: 26.8, z: 31.4, color: PLUM, stripe: CREAM, towel: "#f6e7c8", ry: 0.1 },
    { x: -28.0, z: 31.8, color: "#2b9aa8", stripe: CREAM, towel: "#f4b49f", ry: -0.05 },
  ];
  for (const u of umbrellaSets) {
    env.parasol({
      parent: root,
      x: u.x,
      y: 0,
      z: u.z,
      color: u.color,
      stripe: u.stripe,
      r: 1.55,
      h: 2.35,
      tilt: 0.1,
      base: false,
    });
    buildLounger(root, u.x - 0.85, u.z + 0.35, u.ry, u.towel, loungerWood);
    buildLounger(root, u.x + 0.85, u.z + 0.42, u.ry - 0.08, CREAM, loungerWood);
  }

  // Wooden coastal wakaf (gazebo) & shaded picnic table
  buildWakaf(root, 19.5, 26.4, lanternMat);
  env.picnicTable({ parent: root, x: -24.5, y: 0.01, z: 25.6, w: 1.9 });

  // ------------------------------------------------------------------ 6. WOODEN JETTY / PIER & BOBBING SAMPAN BOATS
  const jettyWood = mat("#8b6343", { roughness: 0.86 });
  const pilingWood = mat("#5b412c", { roughness: 0.9 });
  const jettyX = -3.8;
  const jettyStartZ = 33.5;
  const jettyLen = 23.5;
  const jettyY = 0.56;

  // Main deck planks + side beams
  box(2.5, 0.12, jettyLen, jettyWood, jettyX, jettyY, jettyStartZ + jettyLen / 2, root);
  // T-head platform at the end of the jetty
  box(5.4, 0.12, 3.4, jettyWood, jettyX, jettyY, jettyStartZ + jettyLen + 1.5, root);
  // Ramp connecting beach sand onto jetty
  const ramp = box(2.3, 0.1, 3.2, jettyWood, jettyX, 0.28, jettyStartZ - 1.4, root);
  ramp.rotation.x = -0.17;

  // Pilings & mooring bollards along the jetty
  for (let z = jettyStartZ + 0.8; z <= jettyStartZ + jettyLen + 2.8; z += 3.8) {
    const halfW = z > jettyStartZ + jettyLen ? 2.45 : 1.1;
    for (const sx of [-halfW, halfW]) {
      cyl(0.11, 0.12, 1.9, pilingWood, jettyX + sx, 0.1, z, root, 8);
    }
  }
  // Warm lanterns at jetty entrance & pier end
  addBollardLantern(jettyX - 1.1, jettyY + 0.06, jettyStartZ + 0.6);
  addBollardLantern(jettyX + 1.1, jettyY + 0.06, jettyStartZ + 0.6);
  addBollardLantern(jettyX - 2.4, jettyY + 0.06, jettyStartZ + jettyLen + 2.9);
  addBollardLantern(jettyX + 2.4, jettyY + 0.06, jettyStartZ + jettyLen + 2.9);

  // Two colourful wooden Malaysian sampans gently bobbing in the turquoise shallows
  const boats = [
    {
      group: buildSampan(root, jettyX + 4.2, -0.16, jettyStartZ + jettyLen - 2.2, 0.35, "#2b6f9b", "#f0c24b"),
      baseY: -0.16,
      phase: 0.4,
    },
    {
      group: buildSampan(root, -22, -0.16, 53.5, -0.55, "#c94a3d", "#f5efe6"),
      baseY: -0.16,
      phase: 2.3,
    },
  ];

  // ------------------------------------------------------------------ 7. DISTANT TROPICAL ISLAND SILHOUETTES ON HORIZON
  const islandMat = new THREE.MeshStandardMaterial({
    color: "#527874",
    roughness: 1,
    metalness: 0,
  });
  const addIsland = (x: number, z: number, rx: number, h: number, rz: number) => {
    const geo = new THREE.SphereGeometry(1, 24, 12, 0, PI * 2, 0, PI * 0.5);
    const m = new THREE.Mesh(geo, islandMat);
    m.scale.set(rx, h, rz);
    m.position.set(x, -0.35, z);
    m.castShadow = false;
    m.receiveShadow = false;
    root.add(m);
  };
  addIsland(-68, 178, 34, 11.5, 16);
  addIsland(-42, 186, 22, 7.2, 12);
  addIsland(74, 184, 38, 13.0, 18);

  // ------------------------------------------------------------------ ATMOSPHERE & WAVE ANIMATION
  function setAtmosphere(preset: ShopAtmospherePreset) {
    const isNight = preset === "dusk" || preset === "night";
    lanternMat.emissiveIntensity = isNight ? 2.2 : preset === "golden" ? 1.15 : 0.2;

    if (preset === "night") {
      oceanMat.color.set("#446082");
      oceanMat.roughness = 0.14;
      wetSandMat.color.set("#6a645e");
      islandMat.color.set("#1c2b3b");
    } else if (preset === "dusk") {
      oceanMat.color.set("#6f7496");
      oceanMat.roughness = 0.16;
      wetSandMat.color.set("#8f7868");
      islandMat.color.set("#363a52");
    } else if (preset === "golden") {
      oceanMat.color.set("#f2c8a2");
      oceanMat.roughness = 0.14;
      wetSandMat.color.set("#d4a472");
      islandMat.color.set("#6c6b78");
    } else if (preset === "noon") {
      oceanMat.color.set("#ffffff");
      oceanMat.roughness = 0.18;
      wetSandMat.color.set("#cbb07e");
      islandMat.color.set("#59837e");
    } else {
      // morning
      oceanMat.color.set("#f6fcfd");
      oceanMat.roughness = 0.18;
      wetSandMat.color.set("#c6a774");
      islandMat.color.set("#527874");
    }
  }

  function update(time: number, dt: number) {
    // Gentle lateral ocean shimmer drift
    oceanTex.offset.x = (oceanTex.offset.x + dt * 0.012) % 1;

    // Rolling shoreline foam bands washing up and receding softly
    for (const band of foamBands) {
      const wave = Math.sin(time * 0.95 + band.phase);
      band.mesh.position.z = band.baseZ - wave * band.amp;
      band.mat.opacity = 0.34 + (wave * 0.5 + 0.5) * 0.46;
    }

    // Gentle bobbing & roll on moored sampan boats
    for (const b of boats) {
      b.group.position.y = b.baseY + Math.sin(time * 1.45 + b.phase) * 0.045;
      b.group.rotation.z = Math.sin(time * 1.1 + b.phase) * 0.04;
      b.group.rotation.x = Math.cos(time * 0.9 + b.phase) * 0.025;
    }
  }

  setAtmosphere(initialPreset);

  return { root, update, setAtmosphere };
}
