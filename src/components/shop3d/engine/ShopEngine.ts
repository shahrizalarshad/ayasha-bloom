import type * as THREE_NS from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type {
  ShopAtmospherePreset,
  ShopState,
  ShopStationId,
  ShopTimelineEvent,
} from "@/lib/shop3d";
import { malaysiaTimePreset } from "@/lib/shop3d";
import {
  THREE,
  preloadCoreAssets,
  preloadRealHeads,
  initCore,
  resizeCore,
  disposeCore,
  resetAllLibCaches,
  runBeforeHooks,
  renderFrame,
  fx,
  people,
} from "./lib/index.js";
import { ShopDirector, type DirectorSnapshot } from "./director";
import {
  computeArcControlPoint,
  computeFlyDuration,
  DEFAULT_ORBIT_TARGET_BOUNDS,
  easeCameraFly,
  evalQuadraticBezier,
  expDampFactor,
  normalizeWheelDelta,
} from "./cameraMath";
import { shopSound } from "./sound";
import type { CrowdDensityMode } from "./traffic";
import { ShopWeatherController } from "./weather";
import { buildShopWorld, STATION_ANCHORS, type BuiltShopWorld, type FollowableEntity } from "./world";

export type CameraPresetId = "overview" | "workshop" | "counter" | "exterior" | "top" | "parking" | "lounge" | "gepuk";
export type GraphicsQuality = "eco" | "high" | "ultra";
export type { CrowdDensityMode } from "./traffic";
export type { FollowableEntity } from "./world";

export type CameraPreset = {
  id: CameraPresetId;
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
  cutaway?: boolean;
};

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: "overview",
    pos: [-4.9, 2.15, -0.8],
    look: [1.6, 1.25, -10.8],
    fov: 58,
  },
  workshop: {
    id: "workshop",
    pos: [0.2, 2.15, -11.1],
    look: [0.2, 1.28, -14.5],
    fov: 64,
  },
  counter: {
    id: "counter",
    pos: [0.4, 2.0, -4.4],
    look: [3.2, 1.25, -8.8],
    fov: 54,
  },
  exterior: {
    id: "exterior",
    pos: [15.0, 2.3, 13.4],
    look: [1.2, 2.8, -5.0],
    fov: 54,
  },
  top: {
    id: "top",
    pos: [12.5, 22.0, 11.0],
    look: [0.4, 0, -7.8],
    fov: 38,
    cutaway: true,
  },
  parking: {
    id: "parking",
    pos: [10.8, 3.05, 14.8],
    look: [-0.8, 0.9, 6.2],
    fov: 50,
  },
  lounge: {
    id: "lounge",
    pos: [1.35, 1.72, -1.15],
    look: [4.65, 0.92, -3.7],
    fov: 54,
  },
  gepuk: {
    id: "gepuk",
    pos: [-10.2, 2.65, 14.2],
    look: [-12.4, 3.35, 0.2],
    fov: 50,
  },
};

const SHOP_TV_SEQUENCE: CameraPresetId[] = ["overview", "lounge", "workshop", "counter", "parking", "top", "exterior", "gepuk"];

// Walk-mode collision check: keeps eye-level stroll cleanly inside corridors & outside walls (with open front glass doorway |x| < 1.0)
function isWalkBlocked(x: number, z: number): boolean {
  const m = 0.34;
  // Exterior shop boundary walls (left x=-6.3, right x=6.3, back z=-16.0, front z=0.0 with doorway |x| < 0.98)
  if (z >= -16.2 - m && z <= 0.2 + m) {
    if (Math.abs(x - -6.3) < m) return true;
    if (Math.abs(x - 6.3) < m) return true;
  }
  if (x >= -6.3 - m && x <= 6.3 + m) {
    if (Math.abs(z - -16.0) < m) return true;
    if (Math.abs(z - 0.0) < m && Math.abs(x) >= 0.98) return true;
  }
  // Major interior counters / workbenches
  if (x > 1.0 && x < 4.2 && z > -10.2 && z < -7.65) return true; // Checkout counter + backdrop
  if (z > -14.1 && z < -13.05 && ((x > -5.1 && x < -0.15) || (x > 0.7 && x < 5.5))) return true; // Assembly & wrap benches
  return false;
}

export type EngineCallbacks = {
  onReady?: () => void;
  onError?: (msg: string) => void;
  onSelectStation?: (station: ShopStationId | "shah" | "aisyah" | null) => void;
  onHoverChange?: (station: ShopStationId | "shah" | "aisyah" | null) => void;
  onHoverEntityChange?: (label: string | null) => void;
  onFollowEntityChange?: (info: { entity: FollowableEntity; label: string } | null) => void;
  onFollowActiveChange?: (enabled: boolean) => void;
  onShopTvChange?: (enabled: boolean) => void;
  onWalkModeChange?: (enabled: boolean) => void;
  onDirectorUpdate?: (snap: DirectorSnapshot) => void;
  onFps?: (fps: number) => void;
  onPresetChange?: (preset: CameraPresetId) => void;
};

export class ShopEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private controls: OrbitControls | null = null;
  private world: BuiltShopWorld | null = null;
  private director: ShopDirector | null = null;
  private weather: ShopWeatherController | null = null;
  private camera: THREE_NS.PerspectiveCamera | null = null;
  private renderer: THREE_NS.WebGLRenderer | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private rafId = 0;
  private disposed = false;
  private paused = false;
  private lastTime = 0;

  // Smooth camera transition (C2 quintic easing + subtle quadratic Bezier arc)
  private fly: {
    fromPos: [number, number, number];
    controlPos: [number, number, number];
    toPos: [number, number, number];
    fromLook: THREE_NS.Vector3;
    toLook: THREE_NS.Vector3;
    fromFov: number;
    toFov: number;
    t: number;
    duration: number;
    targetCutaway: boolean;
    cutawayApplied: boolean;
  } | null = null;

  private currentPreset: CameraPresetId = "overview";
  private quality: GraphicsQuality = "high";
  private shopTvMode = false;
  private followActive = false;
  private followedEntity: FollowableEntity | null = null;
  private followedLabel = "";
  private orbitDragging = false;
  private walkMode = false;
  private keysDown = new Set<string>();
  private walkVelX = 0;
  private walkVelZ = 0;
  private zoomVelocity = 0;
  private tvTimer = 0;
  private tvIdx = 0;
  private tvBasePos = new THREE.Vector3();
  private tvBaseLook = new THREE.Vector3();
  private tvBaseCaptured = false;
  private atmosphereOverride: ShopAtmospherePreset | "auto" = "auto";
  private lastAppliedAtmosphere: ShopAtmospherePreset = "morning";
  private clockSyncTimer = 0;
  private latestState: ShopState | null = null;
  private pendingEvents: ShopTimelineEvent[] = [];
  private lastPosterKey = "";

  // Raycasting (coalesced in rAF with cached rect so mouse orbiting never stutters)
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private pointerClientX = 0;
  private pointerClientY = 0;
  private pointerDirty = false;
  private hoverPickCooldown = 0;
  private canvasRect: DOMRect | null = null;
  private hoveredPick: ShopStationId | "shah" | "aisyah" | null = null;
  private hoveredEntityLabel: string | null = null;

  // Reusable scratch vectors to avoid per-frame allocations in the animation loop
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);

  // FPS sampling
  private fpsFrames = 0;
  private fpsAccum = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
  }

  private setFollowActiveInternal(enabled: boolean) {
    if (this.followActive === enabled) return;
    this.followActive = enabled;
    this.callbacks.onFollowActiveChange?.(enabled);
  }

  private setShopTvInternal(enabled: boolean) {
    if (this.shopTvMode === enabled) return;
    this.shopTvMode = enabled;
    this.tvBaseCaptured = false;
    this.callbacks.onShopTvChange?.(enabled);
  }

  private updateCanvasCursor() {
    const dom = this.renderer?.domElement;
    if (!dom) return;
    if (this.orbitDragging) {
      dom.style.cursor = "grabbing";
    } else if (this.hoveredPick || this.hoveredEntityLabel) {
      dom.style.cursor = "pointer";
    } else {
      dom.style.cursor = "grab";
    }
  }

  private flushControlsDamping() {
    if (!this.controls) return;
    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = prevDamping;
  }

  async init(initialState: ShopState, quality: GraphicsQuality = "high") {
    this.quality = quality;
    this.latestState = initialState;
    try {
      await Promise.all([preloadCoreAssets(), preloadRealHeads()]);
      if (this.disposed) return;

      const { renderer, camera } = initCore(this.container, { maxDpr: quality === "eco" ? 1.25 : 1.75 });
      this.renderer = renderer;
      this.camera = camera;
      this.canvasRect = renderer.domElement.getBoundingClientRect();
      renderer.domElement.style.cursor = "grab";
      renderer.domElement.style.touchAction = "none";

      const my = malaysiaTimePreset();
      this.lastAppliedAtmosphere = my.preset;

      const world = buildShopWorld(my.preset);
      this.world = world;

      const state = this.latestState ?? initialState;
      world.syncOrders(state.orders, my.clockLabel);
      world.syncClock(my.hour, my.minute);
      world.syncOpenStatus(state.isClosedToday, state.closedReason);
      this.lastPosterKey = state.products.map((p) => p.imageUrl ?? "").join("|");
      world.syncPosters(state.products);

      this.weather = new ShopWeatherController();
      this.weather.setEcoMode(quality === "eco");

      this.director = new ShopDirector(world, (snap) => {
        this.callbacks.onDirectorUpdate?.(snap);
      });
      this.director.setHasOverdue(state.orders.some((o) => o.urgency === "overdue"));
      this.director.setShopClosed(state.isClosedToday);
      this.director.setNightMode(my.preset === "night" || my.preset === "dusk");
      this.director.setEcoMode(quality === "eco");

      if (this.pendingEvents.length > 0) {
        this.director.enqueueEvents(this.pendingEvents, { isReplay: false });
        this.pendingEvents = [];
      }

      fx.post(quality);

      // Smooth, bounded OrbitControls (frame-rate independent damping updated in loop; horizontal floor panning)
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.rotateSpeed = 0.68;
      controls.zoomSpeed = 0.9;
      controls.panSpeed = 0.78;
      controls.screenSpacePanning = false;
      controls.minDistance = 2.3;
      controls.maxDistance = 42;
      controls.maxPolarAngle = Math.PI * 0.485;
      controls.minPolarAngle = 0.14;
      controls.addEventListener("start", () => {
        if (this.fly) {
          this.fly = null;
          this.flushControlsDamping();
        }
        this.setFollowActiveInternal(false);
        this.setShopTvInternal(false);
        this.orbitDragging = true;
        this.updateCanvasCursor();
        fx.setPostInteracting(true);
      });
      controls.addEventListener("end", () => {
        this.orbitDragging = false;
        this.updateCanvasCursor();
        if (!this.fly) fx.setPostInteracting(false);
      });
      this.controls = controls;

      // Apply initial hero preset immediately
      this.applyPresetInstant("overview");

      // Attach listeners
      this.attachEvents();
      this.callbacks.onReady?.();

      this.lastTime = performance.now();
      this.startLoop();
    } catch (e) {
      console.error("ShopEngine init failed:", e);
      this.callbacks.onError?.((e as Error)?.message || "WebGL initialization failed");
    }
  }

  private startLoop() {
    if (this.disposed || this.paused || this.rafId) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private attachEvents() {
    const dom = this.renderer?.domElement;
    if (!dom) return;

    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || this.disposed) return;
      const { width, height } = entry.contentRect;
      if (width < 50 || height < 50) return;
      resizeCore(width, height, this.quality === "eco" ? 1.25 : 1.75);
      fx.resizePost(width, height);
      this.canvasRect = dom.getBoundingClientRect();
      if (this.camera) people.fitTagsNow(this.camera);
    });
    this.resizeObserver.observe(this.container);

    // Intercept wheel in capture phase for smooth exponentially damped zoom (pinch-to-zoom remains native)
    dom.addEventListener("wheel", this.handleWheel, { passive: false, capture: true });
    dom.addEventListener("pointermove", this.handlePointerMove);
    dom.addEventListener("pointerleave", this.handlePointerLeave);
    dom.addEventListener("pointerdown", this.handlePointerDown);
    dom.addEventListener("pointerup", this.handlePointerUp);
    dom.addEventListener("webglcontextlost", this.handleContextLost);
    dom.addEventListener("webglcontextrestored", this.handleContextRestored);
    document.addEventListener("visibilitychange", this.handleVisibility);
    window.addEventListener("keydown", this.handleWalkKeyDown);
    window.addEventListener("keyup", this.handleWalkKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    window.addEventListener("resize", this.handleWindowResize);
  }

  private handleWindowResize = () => {
    if (this.renderer?.domElement) {
      this.canvasRect = this.renderer.domElement.getBoundingClientRect();
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (!this.controls || !this.camera || !this.controls.enabled || !this.controls.enableZoom) return;
    e.preventDefault();
    e.stopImmediatePropagation();

    if (this.fly) {
      this.fly = null;
      this.flushControlsDamping();
      if (!this.orbitDragging) fx.setPostInteracting(false);
    }
    this.setFollowActiveInternal(false);
    this.setShopTvInternal(false);

    const impulse = normalizeWheelDelta(e.deltaY, e.deltaMode);
    this.zoomVelocity = Math.max(-3.6, Math.min(3.6, this.zoomVelocity + impulse * 0.72));
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.paused = true;
    this.stopLoop();
    this.callbacks.onError?.("WebGL context was lost. Please reload or switch to 2D view.");
  };

  private handleContextRestored = () => {
    if (this.disposed) return;
    this.paused = document.hidden;
    if (!this.paused) this.startLoop();
  };

  private handleVisibility = () => {
    this.paused = document.hidden;
    shopSound.setSuspended(this.paused);
    if (this.paused) {
      this.stopLoop();
    } else {
      this.startLoop();
    }
  };

  private handleWalkKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (
      code === "KeyW" ||
      code === "KeyA" ||
      code === "KeyS" ||
      code === "KeyD" ||
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight" ||
      code === "ShiftLeft" ||
      code === "ShiftRight"
    ) {
      if (code.startsWith("Arrow")) e.preventDefault();
      this.keysDown.add(code);
      if (code !== "ShiftLeft" && code !== "ShiftRight") {
        if (this.fly) {
          this.fly = null;
          this.flushControlsDamping();
          if (!this.orbitDragging) fx.setPostInteracting(false);
        }
        this.setFollowActiveInternal(false);
        this.clearFollowEntity();
        this.setShopTvInternal(false);
      }
    }
  };

  private handleWalkKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
  };

  private handleWindowBlur = () => {
    this.keysDown.clear();
    this.walkVelX = 0;
    this.walkVelZ = 0;
    this.zoomVelocity = 0;
  };

  private pickSceneAtClient(
    clientX: number,
    clientY: number,
  ): { station: ShopStationId | "shah" | "aisyah" | null; entity: FollowableEntity | null } {
    if (!this.renderer || !this.camera || !this.world) return { station: null, entity: null };
    const rect = this.canvasRect ?? this.renderer.domElement.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return { station: null, entity: null };
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const stationHits = this.raycaster.intersectObjects(this.world.hitMeshes, false);
    const visibleEntityMeshes = this.world.entityHitMeshes.filter((m) => m.parent?.visible);
    const entityHits = this.raycaster.intersectObjects(visibleEntityMeshes, false);

    const sHit = stationHits[0];
    const eHit = entityHits[0];

    if (eHit && (!sHit || eHit.distance <= sHit.distance + 0.35)) {
      const ent = (eHit.object.userData.pickEntity as FollowableEntity | undefined) ?? null;
      return { station: null, entity: ent };
    }
    if (sHit) {
      return {
        station: (sHit.object.userData.pickTarget as ShopStationId | "shah" | "aisyah") ?? null,
        entity: null,
      };
    }
    return { station: null, entity: null };
  }

  private applyHoverResult(station: ShopStationId | "shah" | "aisyah" | null, entityLabel: string | null) {
    if (station !== this.hoveredPick || entityLabel !== this.hoveredEntityLabel) {
      this.hoveredPick = station;
      this.hoveredEntityLabel = entityLabel;
      this.updateCanvasCursor();
      const stationHover = station === "shah" ? "assembly" : station === "aisyah" ? "wrapping" : station;
      this.world?.setHoverStation(stationHover);
      this.callbacks.onHoverChange?.(station);
      this.callbacks.onHoverEntityChange?.(entityLabel);
    }
  }

  private updateHoverPick(dt: number) {
    if (this.hoverPickCooldown > 0) this.hoverPickCooldown -= dt;
    if (!this.pointerDirty || this.hoverPickCooldown > 0) return;
    if (this.orbitDragging || this.fly || Math.abs(this.zoomVelocity) > 0.08) return;
    if (!this.world || !this.renderer) return;

    this.pointerDirty = false;
    this.hoverPickCooldown = 0.045;

    const { station, entity } = this.pickSceneAtClient(this.pointerClientX, this.pointerClientY);
    let entityLabel: string | null = null;
    if (entity && this.director) {
      entityLabel = this.director.resolveFollowEntity(entity)?.label ?? null;
    }
    this.applyHoverResult(station, entityLabel);
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    // Skip scheduling hover raycasts while dragging a mouse button
    if (e.buttons !== 0 || this.orbitDragging) return;
    this.pointerDirty = true;
  };

  private handlePointerLeave = () => {
    this.pointerDirty = false;
    this.applyHoverResult(null, null);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (this.renderer?.domElement) {
      this.canvasRect = this.renderer.domElement.getBoundingClientRect();
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 6) return; // Was an orbit drag, not a click
    const { station, entity } = this.pickSceneAtClient(e.clientX, e.clientY);
    if (entity) {
      shopSound.playClick();
      this.followEntity(entity);
      this.callbacks.onSelectStation?.(null);
      return;
    }
    if (station) {
      shopSound.playClick();
      this.clearFollowEntity();
      if (station !== "shah" && station !== "aisyah") {
        this.focusStation(station);
      }
      this.callbacks.onSelectStation?.(station);
    }
  };

  private applyPresetInstant(id: CameraPresetId) {
    if (!this.camera || !this.controls || !this.world) return;
    const p = CAMERA_PRESETS[id];
    this.currentPreset = id;
    this.world.setCutaway(!!p.cutaway);
    this.camera.fov = p.fov;
    this.camera.position.set(...p.pos);
    this.controls.target.set(...p.look);
    this.camera.updateProjectionMatrix();
    this.flushControlsDamping();
    this.world.updateTagVisibility(this.camera);
  }

  private startFly(
    toPos: [number, number, number],
    toLook: [number, number, number],
    toFov: number,
    baseDuration: number,
    targetCutaway: boolean,
  ) {
    if (!this.camera || !this.controls || !this.world) return;
    const fromPos: [number, number, number] = [
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
    ];
    const fromLookTuple: [number, number, number] = [
      this.controls.target.x,
      this.controls.target.y,
      this.controls.target.z,
    ];

    this.zoomVelocity = 0;
    this.walkVelX = 0;
    this.walkVelZ = 0;
    this.flushControlsDamping();

    const duration = computeFlyDuration(fromPos, toPos, fromLookTuple, toLook, baseDuration);
    const controlPos = computeArcControlPoint(fromPos, toPos, targetCutaway || fromPos[1] > 8 || toPos[1] > 8);

    // Enable cutaway immediately when lifting into top-down view; defer restoring roof until descending below ceiling
    let cutawayApplied = false;
    if (targetCutaway) {
      this.world.setCutaway(true);
      cutawayApplied = true;
    } else if (fromPos[1] < 4.5 && toPos[1] < 4.5) {
      this.world.setCutaway(false);
      cutawayApplied = true;
    }

    fx.setPostInteracting(true);
    this.fly = {
      fromPos,
      controlPos,
      toPos,
      fromLook: this.controls.target.clone(),
      toLook: new THREE.Vector3(...toLook),
      fromFov: this.camera.fov,
      toFov,
      t: 0,
      duration,
      targetCutaway,
      cutawayApplied,
    };
  }

  flyToPreset(id: CameraPresetId, duration = 0.95) {
    if (!this.camera || !this.controls || !this.world) return;
    const p = CAMERA_PRESETS[id];
    this.currentPreset = id;
    this.setFollowActiveInternal(false);
    this.clearFollowEntity();
    if (this.walkMode) this.setWalkMode(false);
    this.tvBaseCaptured = false;
    this.startFly(p.pos, p.look, p.fov, duration, !!p.cutaway);
    this.callbacks.onPresetChange?.(id);
  }

  focusStation(station: ShopStationId) {
    if (!this.camera || !this.controls || !this.world) return;
    const anchor = STATION_ANCHORS[station];
    this.setFollowActiveInternal(false);
    this.setShopTvInternal(false);
    this.clearFollowEntity();
    if (this.walkMode) this.setWalkMode(false);
    this.startFly(anchor.cameraPos, anchor.cameraLook, 52, 0.85, false);
  }

  followEntity(entity: FollowableEntity) {
    if (!this.director || !this.world) return;
    const resolved = this.director.resolveFollowEntity(entity);
    if (!resolved) return;
    this.world.setCutaway(false);
    if (this.fly) {
      this.fly = null;
      this.flushControlsDamping();
      if (!this.orbitDragging) fx.setPostInteracting(false);
    }
    this.zoomVelocity = 0;
    this.setFollowActiveInternal(false);
    this.setShopTvInternal(false);
    if (this.walkMode) this.setWalkMode(false);
    this.followedEntity = resolved.entity;
    this.followedLabel = resolved.label;
    this.callbacks.onFollowEntityChange?.({ entity: resolved.entity, label: resolved.label });
  }

  clearFollowEntity() {
    if (!this.followedEntity) return;
    this.followedEntity = null;
    this.followedLabel = "";
    this.callbacks.onFollowEntityChange?.(null);
  }

  setWalkMode(enabled: boolean) {
    if (this.walkMode === enabled) return;
    this.walkMode = enabled;
    if (this.controls) {
      this.controls.minDistance = enabled ? 0.45 : 2.3;
      this.controls.enablePan = !enabled;
    }
    if (enabled && this.camera && this.controls && this.world) {
      this.setFollowActiveInternal(false);
      this.clearFollowEntity();
      this.setShopTvInternal(false);
      // Bring camera down to cozy human eye-level with tight look pivot so rotating in narrow aisles never clips walls
      let cx = Math.max(-16, Math.min(16, this.camera.position.x));
      let cz = Math.max(-14.8, Math.min(18, this.camera.position.z));
      if (isWalkBlocked(cx, cz)) {
        cx = 0.65;
        cz = -2.2;
      }
      const fwd = this._v1;
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() < 0.01) fwd.set(0, 0, -1);
      fwd.normalize();
      this.startFly([cx, 1.62, cz], [cx + fwd.x * 0.65, 1.56, cz + fwd.z * 0.65], 60, 0.72, false);
    }
    this.callbacks.onWalkModeChange?.(enabled);
  }

  setFollowActive(enabled: boolean) {
    this.setFollowActiveInternal(enabled);
    if (enabled && this.world) {
      this.clearFollowEntity();
      this.setShopTvInternal(false);
      if (this.walkMode) this.setWalkMode(false);
      this.world.setCutaway(false);
      if (this.fly) {
        this.fly = null;
        this.flushControlsDamping();
        if (!this.orbitDragging) fx.setPostInteracting(false);
      }
      this.zoomVelocity = 0;
    }
  }

  setShopTvMode(enabled: boolean) {
    this.setShopTvInternal(enabled);
    this.tvTimer = 0;
    if (enabled) {
      this.clearFollowEntity();
      if (this.walkMode) this.setWalkMode(false);
      this.tvIdx = 0;
      this.flyToPreset(SHOP_TV_SEQUENCE[0], 1.25);
    }
  }

  setQuality(q: GraphicsQuality) {
    this.quality = q;
    this.director?.setEcoMode(q === "eco");
    this.weather?.setEcoMode(q === "eco");
    if (!this.renderer) return;
    const rect = this.container.getBoundingClientRect();
    resizeCore(rect.width, rect.height, q === "eco" ? 1.25 : 1.75);
    fx.post(q);
    this.canvasRect = this.renderer.domElement.getBoundingClientRect();
  }

  setAtmosphereMode(mode: ShopAtmospherePreset | "auto") {
    this.atmosphereOverride = mode;
    if (!this.world) return;
    const target = mode === "auto" ? malaysiaTimePreset().preset : mode;
    if (target !== this.lastAppliedAtmosphere) {
      this.lastAppliedAtmosphere = target;
      const isNight = target === "night" || target === "dusk";
      this.world.setAtmosphere(target);
      this.director?.setNightMode(isNight);
      shopSound.setNight(isNight);
    }
  }

  setRaining(on: boolean, opts?: { intensity?: number; thunder?: boolean }) {
    this.weather?.setRaining(on, opts);
    this.director?.setRaining(on);
  }

  triggerCozyActivity(kind: "tea" | "water" | "tidy") {
    this.director?.triggerCozyActivity(kind);
  }

  setCrowdMode(mode: CrowdDensityMode) {
    this.director?.setCrowdMode(mode);
  }

  setEmotesEnabled(enabled: boolean) {
    this.director?.setEmotesEnabled(enabled);
  }

  updateState(next: ShopState, newEvents: ShopTimelineEvent[] = []) {
    this.latestState = next;
    if (!this.world || !this.director) {
      if (newEvents.length > 0) this.pendingEvents.push(...newEvents);
      return;
    }
    const my = malaysiaTimePreset();
    this.world.syncOrders(next.orders, my.clockLabel);
    this.world.syncClock(my.hour, my.minute);
    this.world.syncOpenStatus(next.isClosedToday, next.closedReason);
    const posterKey = next.products.map((p) => p.imageUrl ?? "").join("|");
    if (posterKey !== this.lastPosterKey) {
      this.lastPosterKey = posterKey;
      this.world.syncPosters(next.products);
    }
    this.director.setHasOverdue(next.orders.some((o) => o.urgency === "overdue"));
    this.director.setShopClosed(next.isClosedToday);
    if (newEvents.length > 0) {
      this.director.enqueueEvents(newEvents, { isReplay: false });
    }
  }

  playEvents(events: ShopTimelineEvent[], { isReplay = true } = {}) {
    if (!this.director) {
      if (!isReplay && events.length > 0) this.pendingEvents.push(...events);
      return;
    }
    this.director.enqueueEvents(events, { isReplay });
  }

  stopPlayback() {
    this.director?.stopReplay();
  }

  private applyWalkMovement(dt: number) {
    if (!this.camera || !this.controls) return;
    let f = 0;
    let r = 0;
    if (this.keysDown.size > 0) {
      if (this.keysDown.has("KeyW") || this.keysDown.has("ArrowUp")) f += 1;
      if (this.keysDown.has("KeyS") || this.keysDown.has("ArrowDown")) f -= 1;
      if (this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight")) r += 1;
      if (this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft")) r -= 1;
    }

    let targetVx = 0;
    let targetVz = 0;
    if (f !== 0 || r !== 0) {
      const fwd = this._v1;
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() < 0.0001) fwd.set(0, 0, -1);
      fwd.normalize();
      const right = this._v2.set(-fwd.z, 0, fwd.x);
      const move = this._v3.set(0, 0, 0).addScaledVector(fwd, f).addScaledVector(right, r).normalize();
      const fast = this.keysDown.has("ShiftLeft") || this.keysDown.has("ShiftRight");
      const speed = fast ? 6.4 : 3.6;
      targetVx = move.x * speed;
      targetVz = move.z * speed;
    }

    // Smooth acceleration & glide-to-stop deceleration
    const accel = f !== 0 || r !== 0 ? expDampFactor(11, dt) : expDampFactor(9.5, dt);
    this.walkVelX += (targetVx - this.walkVelX) * accel;
    this.walkVelZ += (targetVz - this.walkVelZ) * accel;

    if (Math.abs(this.walkVelX) < 0.01 && Math.abs(this.walkVelZ) < 0.01) {
      this.walkVelX = 0;
      this.walkVelZ = 0;
      return;
    }

    const dx = this.walkVelX * dt;
    const dz = this.walkVelZ * dt;

    const curX = this.camera.position.x;
    const curZ = this.camera.position.z;
    const candX = Math.max(-24, Math.min(24, curX + dx));
    const candZ = Math.max(-15.2, Math.min(39, curZ + dz));

    // Slide smoothly along walls/counters instead of clipping through them in Walk Mode
    let nextX = candX;
    let nextZ = candZ;
    if (this.walkMode && isWalkBlocked(candX, candZ)) {
      const canX = !isWalkBlocked(candX, curZ);
      const canZ = !isWalkBlocked(curX, candZ);
      nextX = canX ? candX : curX;
      nextZ = canZ ? candZ : curZ;
      if (!canX) this.walkVelX = 0;
      if (!canZ) this.walkVelZ = 0;
    }

    const appliedDx = nextX - curX;
    const appliedDz = nextZ - curZ;

    this.camera.position.x = nextX;
    this.camera.position.z = nextZ;
    this.controls.target.x += appliedDx;
    this.controls.target.z += appliedDz;

    if (this.walkMode) {
      this.camera.position.y += (1.62 - this.camera.position.y) * expDampFactor(6.5, dt);
    }
  }

  private applySmoothWheelZoom(dt: number) {
    if (!this.camera || !this.controls || this.fly) return;
    if (Math.abs(this.zoomVelocity) < 0.0008) {
      this.zoomVelocity = 0;
      return;
    }
    const decay = Math.exp(-10.5 * dt);
    const step = this.zoomVelocity * (1 - decay);
    this.zoomVelocity *= decay;

    const offset = this._v1.copy(this.camera.position).sub(this.controls.target);
    const dist = offset.length();
    if (dist < 0.001) return;

    const nextDist = Math.max(
      this.controls.minDistance,
      Math.min(this.controls.maxDistance, dist * Math.exp(step * 0.24)),
    );
    offset.multiplyScalar(nextDist / dist);
    this.camera.position.copy(this.controls.target).add(offset);
  }

  private clampOrbitTargetInPlace() {
    if (!this.controls || !this.camera || this.walkMode) return;
    const t = this.controls.target;
    const b = DEFAULT_ORBIT_TARGET_BOUNDS;
    const nx = Math.max(b.minX, Math.min(b.maxX, t.x));
    const ny = Math.max(b.minY, Math.min(b.maxY, t.y));
    const nz = Math.max(b.minZ, Math.min(b.maxZ, t.z));
    const dx = nx - t.x;
    const dy = ny - t.y;
    const dz = nz - t.z;
    if (dx !== 0 || dy !== 0 || dz !== 0) {
      t.set(nx, ny, nz);
      this.camera.position.x += dx;
      this.camera.position.y += dy;
      this.camera.position.z += dz;
    }
  }

  private loop = (now: number) => {
    if (this.disposed || this.paused) {
      this.rafId = 0;
      return;
    }
    this.rafId = requestAnimationFrame(this.loop);
    if (!this.camera || !this.controls || !this.world || !this.director) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // 1. Update living shop characters, vehicles, doors & tropical weather
    this.director.update(dt);
    this.weather?.update(dt);

    // 2. Smooth WASD / Arrow walk-around movement + damped mouse-wheel zoom
    this.applyWalkMovement(dt);
    this.applySmoothWheelZoom(dt);

    // 3. Smooth C2 quintic Bezier camera fly-to / Entity Follow Cam / Staff Follow / Shop TV
    if (this.fly) {
      this.fly.t += dt / this.fly.duration;
      const u = Math.min(1, this.fly.t);
      const ease = easeCameraFly(u);
      const [px, py, pz] = evalQuadraticBezier(this.fly.fromPos, this.fly.controlPos, this.fly.toPos, ease);
      this.camera.position.set(px, py, pz);
      this.controls.target.lerpVectors(this.fly.fromLook, this.fly.toLook, ease);

      if (Math.abs(this.fly.toFov - this.fly.fromFov) > 0.001) {
        this.camera.fov = this.fly.fromFov + (this.fly.toFov - this.fly.fromFov) * ease;
        this.camera.updateProjectionMatrix();
      }

      if (!this.fly.cutawayApplied && !this.fly.targetCutaway && py < 4.5) {
        this.world.setCutaway(false);
        this.fly.cutawayApplied = true;
      }

      // Drive camera orientation directly during fly so OrbitControls never clamps or fights mid-flight
      this.camera.lookAt(this.controls.target);

      if (u >= 1) {
        if (!this.fly.cutawayApplied) this.world.setCutaway(this.fly.targetCutaway);
        this.camera.position.set(...this.fly.toPos);
        this.controls.target.copy(this.fly.toLook);
        if (Math.abs(this.camera.fov - this.fly.toFov) > 0.001) {
          this.camera.fov = this.fly.toFov;
          this.camera.updateProjectionMatrix();
        }
        this.fly = null;
        this.flushControlsDamping();
        if (!this.orbitDragging) fx.setPostInteracting(false);
      }
    } else {
      if (this.followedEntity) {
        const target = this.director.resolveFollowEntity(this.followedEntity);
        if (!target) {
          this.clearFollowEntity();
        } else {
          if (
            target.entity.kind !== this.followedEntity.kind ||
            target.entity.id !== this.followedEntity.id ||
            target.label !== this.followedLabel
          ) {
            this.followedEntity = target.entity;
            this.followedLabel = target.label;
            this.callbacks.onFollowEntityChange?.({ entity: target.entity, label: target.label });
          }
          const tgt = this._v1.set(...target.pos);
          this.controls.target.lerp(tgt, expDampFactor(5.2, dt));
          if (!this.orbitDragging) {
            const isInside = tgt.z < 0.2 && Math.abs(tgt.x) < 6.0;
            const backX = -Math.sin(target.yaw) * target.distance * 0.72 + Math.cos(target.yaw) * target.distance * 0.45;
            const backZ = -Math.cos(target.yaw) * target.distance * 0.72 - Math.sin(target.yaw) * target.distance * 0.45;
            let desiredX = tgt.x + backX;
            let desiredY = target.height;
            let desiredZ = tgt.z + backZ;
            if (isInside) {
              desiredX = Math.max(-5.2, Math.min(5.2, desiredX));
              desiredY = Math.min(2.35, desiredY);
              desiredZ = Math.max(-14.6, Math.min(-0.6, desiredZ));
            }
            this._v2.set(desiredX, desiredY, desiredZ);
            this.camera.position.lerp(this._v2, expDampFactor(2.8, dt));
          }
        }
      } else if (this.followActive) {
        const snap = this.director.getSnapshot();
        if (snap.activeActorPos) {
          const tgt = this._v1.set(...snap.activeActorPos);
          this.controls.target.lerp(tgt, expDampFactor(3.8, dt));
          const desiredPos = this._v2.set(
            Math.max(-5.2, Math.min(5.2, tgt.x * 0.7 + 1.2)),
            2.25,
            Math.max(-11.5, Math.min(-1.2, tgt.z + 3.8)),
          );
          this.camera.position.lerp(desiredPos, expDampFactor(2.4, dt));
        }
      } else if (this.shopTvMode) {
        // Gentle bounded sinusoidal camera sway with smooth ramp-in + periodic scene cuts
        if (!this.tvBaseCaptured) {
          this.tvBasePos.copy(this.camera.position);
          this.tvBaseLook.copy(this.controls.target);
          this.tvBaseCaptured = true;
        }
        this.tvTimer += dt;
        const ramp = Math.min(1, this.tvTimer / 1.8);
        const swayAngle = Math.sin(this.tvTimer * 0.34) * 0.14 * ramp;
        const offset = this._v1.copy(this.tvBasePos).sub(this.tvBaseLook);
        offset.applyAxisAngle(this._up, swayAngle);
        const nextPos = this._v2.copy(this.tvBaseLook).add(offset);
        const indoorPreset =
          this.currentPreset === "overview" ||
          this.currentPreset === "workshop" ||
          this.currentPreset === "counter" ||
          this.currentPreset === "lounge";
        if (indoorPreset) {
          nextPos.x = Math.max(-5.45, Math.min(5.45, nextPos.x));
          nextPos.z = Math.max(-15.1, Math.min(-0.55, nextPos.z));
        }
        this.camera.position.lerp(nextPos, expDampFactor(4.5, dt));
        if (this.tvTimer >= 14) {
          this.tvTimer = 0;
          this.tvIdx = (this.tvIdx + 1) % SHOP_TV_SEQUENCE.length;
          this.flyToPreset(SHOP_TV_SEQUENCE[this.tvIdx], 1.55);
        }
      }

      // Frame-rate independent OrbitControls damping (identical silky glide on 30/60/120/144Hz)
      const dampRate = this.walkMode ? 7.5 : 5.8;
      this.controls.dampingFactor = expDampFactor(dampRate, dt);
      this.controls.update(dt);
      this.clampOrbitTargetInPlace();
    }

    // Throttled hover picking (skipped while orbiting/flying/zooming so mouse view never drops frames)
    this.updateHoverPick(dt);

    fx.followSkyCamera(this.camera);
    this.world.updateTagVisibility(this.camera);
    runBeforeHooks(this.camera);

    // 4. Refresh live Malaysian clock & auto-atmosphere every 30s
    this.clockSyncTimer += dt;
    if (this.clockSyncTimer >= 30) {
      this.clockSyncTimer = 0;
      const my = malaysiaTimePreset();
      this.world.syncClock(my.hour, my.minute);
      if (this.latestState) {
        this.world.syncOrders(this.latestState.orders, my.clockLabel);
      }
      if (this.atmosphereOverride === "auto" && my.preset !== this.lastAppliedAtmosphere) {
        this.lastAppliedAtmosphere = my.preset;
        this.world.setAtmosphere(my.preset);
        this.director.setNightMode(my.preset === "night" || my.preset === "dusk");
      }
    }

    // 5. Render frame + overlay pass
    renderFrame();

    // 6. FPS telemetry (updated twice per second)
    this.fpsFrames += 1;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.callbacks.onFps?.(fps);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }
  };

  dispose() {
    this.disposed = true;
    this.stopLoop();
    this.resizeObserver?.disconnect();
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener("wheel", this.handleWheel, { capture: true });
      dom.removeEventListener("pointermove", this.handlePointerMove);
      dom.removeEventListener("pointerleave", this.handlePointerLeave);
      dom.removeEventListener("pointerdown", this.handlePointerDown);
      dom.removeEventListener("pointerup", this.handlePointerUp);
      dom.removeEventListener("webglcontextlost", this.handleContextLost);
      dom.removeEventListener("webglcontextrestored", this.handleContextRestored);
    }
    document.removeEventListener("visibilitychange", this.handleVisibility);
    window.removeEventListener("keydown", this.handleWalkKeyDown);
    window.removeEventListener("keyup", this.handleWalkKeyUp);
    window.removeEventListener("blur", this.handleWindowBlur);
    window.removeEventListener("resize", this.handleWindowResize);
    this.controls?.dispose();
    shopSound.dispose();
    this.world?.markDisposed();
    resetAllLibCaches();
    disposeCore();
    this.world = null;
    this.director = null;
    this.weather = null;
    this.controls = null;
    this.camera = null;
    this.renderer = null;
  }
}
