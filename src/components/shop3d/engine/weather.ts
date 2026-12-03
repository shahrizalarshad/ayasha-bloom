import type * as THREE_NS from "three";
import { THREE, env, fx, scene } from "./lib/index.js";

const RAIN_COUNT_FULL = 960;
const RAIN_COUNT_ECO = 420;
const SPLASH_COUNT = 44;

// Shop + five-foot way veranda roof shelter bounds so rain never falls through ceiling or walkway
const SHELTER_MIN_X = -6.45;
const SHELTER_MAX_X = 6.45;
const SHELTER_MIN_Z = -16.4;
const SHELTER_MAX_Z = 2.65;
const SHOP_ROOF_Y = 8.2; // Two-storey Ayasha Blooms + parapet

// Multi-storey building roof occlusion (Ayasha Blooms, neighboring 2-3 storey shoplots, opposite row)
function isInsideShelter(x: number, y: number, z: number): boolean {
  // Ayasha Blooms two-storey corner shoplot + covered five-foot way
  if (x >= SHELTER_MIN_X && x <= SHELTER_MAX_X && z >= SHELTER_MIN_Z && z <= SHELTER_MAX_Z) {
    return y <= SHOP_ROOF_Y;
  }
  // Attached neighboring 2-3 storey shoplots to the left + their five-foot way
  if (x >= -34 && x < SHELTER_MIN_X && z >= SHELTER_MIN_Z && z <= SHELTER_MAX_Z) {
    return y <= 11.4;
  }
  // Opposite shoplot row across the side street
  if (x >= 20.5 && x <= 36 && z >= -36 && z <= 4) {
    return y <= 8.2;
  }
  return false;
}

/**
 * Tropical Malaysian Rain & Wet Asphalt Controller:
 * - Pre-allocated 3D falling rain streak LineSegments (zero GC allocations per frame)
 * - Accurate multi-storey roof & five-foot way occlusion
 * - Overcast monsoon sky & softer lighting modulation via fx.setRainSky
 * - Subtle animated water splash ripples on exposed outdoor tarmac
 * - Realistic dark wet-road sheen (low metalness, lowered roughness — never chrome)
 */
export class ShopWeatherController {
  private rainLines: THREE_NS.LineSegments;
  private positions: Float32Array;
  private speeds: Float32Array;
  private activeCount = RAIN_COUNT_FULL;

  private splashMesh: THREE_NS.InstancedMesh;
  private splashData: Array<{ x: number; z: number; phase: number; speed: number }> = [];
  private splashDummy = new THREE.Object3D();

  private raining = false;
  private ecoMode = false;
  private wetness = 0;

  private wetTargets: Array<{
    mat: THREE_NS.MeshStandardMaterial;
    dryRoughness: number;
    wetRoughness: number;
    dryMetalness: number;
    wetMetalness: number;
  }> = [];

  private rngState = 551199;

  constructor(parent?: THREE_NS.Object3D | null) {
    this.positions = new Float32Array(RAIN_COUNT_FULL * 2 * 3);
    this.speeds = new Float32Array(RAIN_COUNT_FULL);

    for (let i = 0; i < RAIN_COUNT_FULL; i++) {
      this.speeds[i] = 13.5 + this.rand() * 5.5;
      this.respawnDrop(i, true);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    geo.setDrawRange(0, this.activeCount * 2);

    const mat = new THREE.LineBasicMaterial({
      color: "#d4e6f5",
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });

    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;

    const ringGeo = new THREE.RingGeometry(0.03, 0.055, 12);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: "#d4e6f5",
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.splashMesh = new THREE.InstancedMesh(ringGeo, ringMat, SPLASH_COUNT);
    this.splashMesh.frustumCulled = false;
    this.splashMesh.castShadow = false;
    this.splashMesh.receiveShadow = false;
    this.splashMesh.visible = false;
    this.splashMesh.userData.noAO = true;
    for (let i = 0; i < SPLASH_COUNT; i++) {
      const pt = this.randomExposedGroundSpot();
      this.splashData.push({
        x: pt.x,
        z: pt.z,
        phase: this.rand(),
        speed: 1.6 + this.rand() * 1.4,
      });
    }

    const host = parent ?? scene;
    host?.add(this.rainLines);
    host?.add(this.splashMesh);

    // Grab shared exterior ground materials for realistic dark wet-tarmac sheen (low metalness avoids metallic chrome look!)
    const registerMat = (kind: string, wetRoughness: number, wetMetalness: number) => {
      const m = env.groundMat(kind) as THREE_NS.MeshStandardMaterial | undefined;
      if (m && typeof m.roughness === "number") {
        this.wetTargets.push({
          mat: m,
          dryRoughness: m.roughness,
          wetRoughness,
          dryMetalness: m.metalness ?? 0,
          wetMetalness,
        });
      }
    };
    registerMat("asphalt", 0.24, 0.04);
    registerMat("paving", 0.30, 0.03);
    registerMat("concrete", 0.36, 0.02);
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private randomExposedGroundSpot(): { x: number; z: number } {
    for (let attempt = 0; attempt < 8; attempt++) {
      const x = -22 + this.rand() * 44;
      const z = -18 + this.rand() * 38;
      if (!isInsideShelter(x, 0.5, z)) return { x, z };
    }
    return { x: -10 + this.rand() * 24, z: 4.5 + this.rand() * 13 };
  }

  private respawnDrop(i: number, randomY: boolean) {
    const x = -34 + this.rand() * 68;
    let z = -26 + this.rand() * 52;
    let y = randomY ? this.rand() * 18 : 15.0 + this.rand() * 4.5;

    // If initial spawn lands inside a sheltered building volume, nudge above roof or out onto open street
    if (isInsideShelter(x, y, z)) {
      y = SHOP_ROOF_Y + 2.8 + this.rand() * 9;
      if (x > SHELTER_MIN_X && x < SHELTER_MAX_X && z > SHELTER_MIN_Z && z < SHELTER_MAX_Z && randomY) {
        z = 4 + this.rand() * 16;
      }
    }

    const idx = i * 6;
    const windX = 0.11;
    const len = 0.52;
    this.positions[idx] = x;
    this.positions[idx + 1] = y;
    this.positions[idx + 2] = z;
    this.positions[idx + 3] = x + windX;
    this.positions[idx + 4] = y - len;
    this.positions[idx + 5] = z + 0.05;
  }

  setRaining(on: boolean) {
    this.raining = on;
    this.rainLines.visible = on;
    this.splashMesh.visible = on && !this.ecoMode;
    fx.setRainSky?.(on);
  }

  isRaining(): boolean {
    return this.raining;
  }

  getWetness(): number {
    return this.wetness;
  }

  setEcoMode(eco: boolean) {
    this.ecoMode = eco;
    this.activeCount = eco ? RAIN_COUNT_ECO : RAIN_COUNT_FULL;
    this.rainLines.geometry.setDrawRange(0, this.activeCount * 2);
    this.splashMesh.visible = this.raining && !eco;
  }

  update(dt: number) {
    const targetWet = this.raining ? 1 : 0;
    if (Math.abs(targetWet - this.wetness) > 0.002) {
      const rate = this.raining ? 0.55 : 0.35;
      this.wetness += (targetWet - this.wetness) * Math.min(1, dt * rate);
      for (const t of this.wetTargets) {
        t.mat.roughness = t.dryRoughness + (t.wetRoughness - t.dryRoughness) * this.wetness;
        t.mat.metalness = t.dryMetalness + (t.wetMetalness - t.dryMetalness) * this.wetness;
      }
    }

    if (!this.raining) return;

    const windVx = 1.65;
    const windVz = 0.65;
    const streakLen = 0.54;
    const pos = this.positions;

    for (let i = 0; i < this.activeCount; i++) {
      const idx = i * 6;
      const spd = this.speeds[i];
      const x = pos[idx] + windVx * dt;
      const y = pos[idx + 1] - spd * dt;
      const z = pos[idx + 2] + windVz * dt;

      if (y <= 0.1 || isInsideShelter(x, y, z)) {
        this.respawnDrop(i, false);
        continue;
      }

      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x + (windVx / spd) * streakLen;
      pos[idx + 4] = y - streakLen;
      pos[idx + 5] = z + (windVz / spd) * streakLen;
    }

    const attr = this.rainLines.geometry.attributes.position as THREE_NS.BufferAttribute;
    attr.needsUpdate = true;

    if (!this.ecoMode) {
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const s = this.splashData[i];
        s.phase += dt * s.speed;
        if (s.phase >= 1) {
          s.phase -= 1;
          const pt = this.randomExposedGroundSpot();
          s.x = pt.x;
          s.z = pt.z;
        }
        const scale = 0.4 + s.phase * 2.2;
        const groundY = s.x >= 6.3 && s.x <= 8.85 && s.z <= 3.6 ? 0.092 : s.z >= 2.6 && s.z <= 5.0 && s.x <= 6.3 ? 0.026 : 0.016;
        this.splashDummy.position.set(s.x, groundY, s.z);
        this.splashDummy.scale.set(scale, 1, scale);
        this.splashDummy.updateMatrix();
        this.splashMesh.setMatrixAt(i, this.splashDummy.matrix);
      }
      this.splashMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
