import type * as THREE_NS from "three";
import { THREE, env, fx, scene } from "./lib/index.js";
import { shopSound } from "./sound";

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
 * - Variable rainfall intensity (drizzle -> heavy monsoon) & subtle distant lightning flash
 * - Overcast monsoon sky & softer lighting modulation via fx.setRainSky
 * - Subtle animated water splash ripples on exposed outdoor tarmac
 * - Realistic dark wet-road sheen (low metalness, lowered roughness — never chrome)
 */
export class ShopWeatherController {
  private rainLines: THREE_NS.LineSegments;
  private rainMat: THREE_NS.LineBasicMaterial;
  private positions: Float32Array;
  private speeds: Float32Array;
  private activeCount = RAIN_COUNT_FULL;

  private splashMesh: THREE_NS.InstancedMesh;
  private splashData: Array<{ x: number; z: number; phase: number; speed: number }> = [];
  private splashDummy = new THREE.Object3D();

  private lightningLight: THREE_NS.DirectionalLight;
  private thunderEnabled = false;
  private lightningCooldown = 9.0;
  private lightningFlash = 0;

  private raining = false;
  private rainIntensity = 0.85;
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
    this.rainMat = mat;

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

    // Subtle soft cool sky-flash light for live tropical thunderstorms (never shadows, disabled in Eco)
    this.lightningLight = new THREE.DirectionalLight("#c8dcff", 0);
    this.lightningLight.position.set(18, 36, 12);
    this.lightningLight.castShadow = false;

    const host = parent ?? scene;
    host?.add(this.rainLines);
    host?.add(this.splashMesh);
    host?.add(this.lightningLight);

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

  private syncDrawRange() {
    const base = this.ecoMode ? RAIN_COUNT_ECO : RAIN_COUNT_FULL;
    const scaled = Math.max(180, Math.round(base * (0.45 + 0.55 * this.rainIntensity)));
    this.activeCount = Math.min(base, scaled);
    this.rainLines.geometry.setDrawRange(0, this.activeCount * 2);
    this.rainMat.opacity = 0.28 + this.rainIntensity * 0.22;
  }

  setRaining(on: boolean, opts?: { intensity?: number; thunder?: boolean }) {
    this.raining = on;
    if (typeof opts?.intensity === "number") {
      this.rainIntensity = Math.max(0.35, Math.min(1.0, opts.intensity));
    } else if (on && this.rainIntensity < 0.4) {
      this.rainIntensity = 0.85;
    }
    this.thunderEnabled = Boolean(on && opts?.thunder);
    if (!this.thunderEnabled) {
      this.lightningFlash = 0;
      this.lightningLight.intensity = 0;
    }
    this.syncDrawRange();
    this.rainLines.visible = on;
    this.splashMesh.visible = on && !this.ecoMode;
    fx.setRainSky?.(on);
    shopSound.setRaining(on, this.rainIntensity);
  }

  isRaining(): boolean {
    return this.raining;
  }

  getWetness(): number {
    return this.wetness;
  }

  setEcoMode(eco: boolean) {
    this.ecoMode = eco;
    this.syncDrawRange();
    this.splashMesh.visible = this.raining && !eco;
    if (eco) {
      this.lightningFlash = 0;
      this.lightningLight.intensity = 0;
    }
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

    if (!this.raining) {
      if (this.lightningLight.intensity > 0) this.lightningLight.intensity = 0;
      return;
    }

    // Subtle distant lightning sky pulse during live Bangi thunderstorms
    if (this.thunderEnabled && !this.ecoMode) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 1.0;
        this.lightningCooldown = 14 + this.rand() * 11;
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
        const flicker = this.lightningFlash > 0.45 && this.lightningFlash < 0.62 ? 0.35 : 1.0;
        this.lightningLight.intensity = this.lightningFlash * flicker * 1.45;
      } else if (this.lightningLight.intensity !== 0) {
        this.lightningLight.intensity = 0;
      }
    }

    const windVx = 1.35 + this.rainIntensity * 0.6;
    const windVz = 0.55 + this.rainIntensity * 0.25;
    const streakLen = 0.46 + this.rainIntensity * 0.16;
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
        s.phase += dt * s.speed * (0.75 + this.rainIntensity * 0.4);
        if (s.phase >= 1) {
          s.phase -= 1;
          const pt = this.randomExposedGroundSpot();
          s.x = pt.x;
          s.z = pt.z;
        }
        const scale = 0.4 + s.phase * (1.8 + this.rainIntensity * 0.6);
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
