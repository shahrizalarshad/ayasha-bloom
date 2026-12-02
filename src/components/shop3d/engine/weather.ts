import type * as THREE_NS from "three";
import { THREE, env, scene } from "./lib/index.js";

const RAIN_COUNT_FULL = 900;
const RAIN_COUNT_ECO = 420;

// Shop + five-foot way veranda roof shelter bounds so rain never falls through ceiling or walkway
const SHELTER_MIN_X = -6.45;
const SHELTER_MAX_X = 6.45;
const SHELTER_MIN_Z = -16.4;
const SHELTER_MAX_Z = 2.65;
const SHELTER_ROOF_Y = 3.85;

// Neighbor shoplots left & right also shelter rain beneath their roofs
function isInsideShelter(x: number, y: number, z: number): boolean {
  if (y > SHELTER_ROOF_Y) return false;
  // Ayasha Blooms + attached row to the left
  if (x >= -34 && x <= SHELTER_MAX_X && z >= SHELTER_MIN_Z && z <= SHELTER_MAX_Z) return true;
  // Opposite shoplot row across side street
  if (x >= 20.5 && x <= 36 && z >= -36 && z <= 4 && y < 7.5) return true;
  return false;
}

/**
 * Tropical Malaysian Rain & Wet Asphalt Controller:
 * - Pre-allocated 3D falling rain streak LineSegments (zero GC allocations per frame)
 * - Roof & five-foot way occlusion so raindrops never pass through the boutique ceiling
 * - Smoothly transitions road/apron/concrete roughness & sheen for wet-road reflections
 */
export class ShopWeatherController {
  private rainLines: THREE_NS.LineSegments;
  private positions: Float32Array;
  private speeds: Float32Array;
  private activeCount = RAIN_COUNT_FULL;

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
      opacity: 0.42,
      depthWrite: false,
    });

    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;

    const host = parent ?? scene;
    host?.add(this.rainLines);

    // Grab shared exterior ground materials so we can gloss them up seamlessly during rain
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
    registerMat("asphalt", 0.22, 0.24);
    registerMat("paving", 0.28, 0.16);
    registerMat("concrete", 0.34, 0.12);
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  private respawnDrop(i: number, randomY: boolean) {
    const x = -28 + this.rand() * 56;
    let z = -22 + this.rand() * 44;
    let y = randomY ? this.rand() * 17 : 14.5 + this.rand() * 4.5;

    // If initial spawn lands directly inside sheltered interior, nudge up onto roof height
    if (isInsideShelter(x, y, z)) {
      y = SHELTER_ROOF_Y + 0.6 + this.rand() * 12;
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
  }
}
