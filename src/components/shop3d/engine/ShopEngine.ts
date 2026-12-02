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
import { shopSound } from "./sound";
import { buildShopWorld, STATION_ANCHORS, type BuiltShopWorld } from "./world";

export type CameraPresetId = "overview" | "workshop" | "counter" | "exterior" | "top";
export type GraphicsQuality = "eco" | "high" | "ultra";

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
    pos: [0.3, 1.95, -9.8],
    look: [0.3, 1.35, -14.8],
    fov: 52,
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
};

const SHOP_TV_SEQUENCE: CameraPresetId[] = ["overview", "workshop", "counter", "top", "exterior"];

export type EngineCallbacks = {
  onReady?: () => void;
  onError?: (msg: string) => void;
  onSelectStation?: (station: ShopStationId | "shah" | "aisyah" | null) => void;
  onHoverChange?: (station: ShopStationId | "shah" | "aisyah" | null) => void;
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
  private camera: THREE_NS.PerspectiveCamera | null = null;
  private renderer: THREE_NS.WebGLRenderer | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private rafId = 0;
  private disposed = false;
  private paused = false;
  private lastTime = 0;

  // Smooth camera transition
  private fly: {
    fromPos: THREE_NS.Vector3;
    toPos: THREE_NS.Vector3;
    fromLook: THREE_NS.Vector3;
    toLook: THREE_NS.Vector3;
    fromFov: number;
    toFov: number;
    t: number;
    duration: number;
  } | null = null;

  private currentPreset: CameraPresetId = "overview";
  private quality: GraphicsQuality = "high";
  private shopTvMode = false;
  private followActive = false;
  private tvTimer = 0;
  private tvIdx = 0;
  private atmosphereOverride: ShopAtmospherePreset | "auto" = "auto";
  private lastAppliedAtmosphere: ShopAtmospherePreset = "morning";
  private clockSyncTimer = 0;
  private latestState: ShopState | null = null;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private hoveredPick: ShopStationId | "shah" | "aisyah" | null = null;

  // FPS sampling
  private fpsFrames = 0;
  private fpsAccum = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
  }

  async init(initialState: ShopState, quality: GraphicsQuality = "high") {
    this.quality = quality;
    try {
      await Promise.all([preloadCoreAssets(), preloadRealHeads()]);
      if (this.disposed) return;

      const { renderer, camera } = initCore(this.container, { maxDpr: quality === "eco" ? 1.25 : 1.75 });
      this.renderer = renderer;
      this.camera = camera;

      const my = malaysiaTimePreset();
      this.lastAppliedAtmosphere = my.preset;

      const world = buildShopWorld(my.preset);
      this.world = world;
      this.latestState = initialState;

      world.syncOrders(initialState.orders, my.clockLabel);
      world.syncOpenStatus(initialState.isClosedToday, initialState.closedReason);
      world.syncPosters(initialState.products);

      this.director = new ShopDirector(world, (snap) => {
        this.callbacks.onDirectorUpdate?.(snap);
      });
      this.director.setHasOverdue(initialState.orders.some((o) => o.urgency === "overdue"));
      this.director.setShopClosed(initialState.isClosedToday);
      this.director.setNightMode(my.preset === "night" || my.preset === "dusk");
      this.director.setEcoMode(quality === "eco");

      fx.post(quality);

      // Smooth, bounded laptop OrbitControls (no uncanny closeups, no going under floor)
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.rotateSpeed = 0.72;
      controls.zoomSpeed = 0.9;
      controls.panSpeed = 0.7;
      controls.minDistance = 2.3;
      controls.maxDistance = 42;
      controls.maxPolarAngle = Math.PI * 0.485;
      controls.minPolarAngle = 0.14;
      controls.addEventListener("start", () => {
        this.fly = null;
        this.followActive = false;
        fx.setPostInteracting(true);
      });
      controls.addEventListener("end", () => {
        fx.setPostInteracting(false);
      });
      this.controls = controls;

      // Apply initial hero preset immediately
      this.applyPresetInstant("overview");

      // Attach listeners
      this.attachEvents();
      this.callbacks.onReady?.();

      this.lastTime = performance.now();
      this.loop(this.lastTime);
    } catch (e) {
      console.error("ShopEngine init failed:", e);
      this.callbacks.onError?.((e as Error)?.message || "WebGL initialization failed");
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
      if (this.camera) people.fitTagsNow(this.camera);
    });
    this.resizeObserver.observe(this.container);

    dom.addEventListener("pointermove", this.handlePointerMove);
    dom.addEventListener("pointerdown", this.handlePointerDown);
    dom.addEventListener("pointerup", this.handlePointerUp);
    dom.addEventListener("webglcontextlost", this.handleContextLost);
    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.paused = true;
    this.callbacks.onError?.("WebGL context was lost. Please reload or switch to 2D view.");
  };

  private handleVisibility = () => {
    this.paused = document.hidden;
    if (!this.paused) {
      this.lastTime = performance.now();
    }
  };

  private pickAtClient(clientX: number, clientY: number): ShopStationId | "shah" | "aisyah" | null {
    if (!this.renderer || !this.camera || !this.world) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.hitMeshes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.pickTarget as ShopStationId | "shah" | "aisyah") ?? null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.world || !this.renderer) return;
    const hit = this.pickAtClient(e.clientX, e.clientY);
    if (hit !== this.hoveredPick) {
      this.hoveredPick = hit;
      this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      const stationHover = hit === "shah" ? "assembly" : hit === "aisyah" ? "wrapping" : hit;
      this.world.setHoverStation(stationHover);
      this.callbacks.onHoverChange?.(hit);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moved > 6) return; // Was an orbit drag, not a click
    const hit = this.pickAtClient(e.clientX, e.clientY);
    if (hit) {
      shopSound.playClick();
      if (hit !== "shah" && hit !== "aisyah") {
        this.focusStation(hit);
      }
      this.callbacks.onSelectStation?.(hit);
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
    this.controls.update();
    people.fitTagsNow(this.camera);
  }

  flyToPreset(id: CameraPresetId, duration = 0.95) {
    if (!this.camera || !this.controls || !this.world) return;
    const p = CAMERA_PRESETS[id];
    this.currentPreset = id;
    this.followActive = false;
    this.world.setCutaway(!!p.cutaway);
    this.fly = {
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(...p.pos),
      fromLook: this.controls.target.clone(),
      toLook: new THREE.Vector3(...p.look),
      fromFov: this.camera.fov,
      toFov: p.fov,
      t: 0,
      duration,
    };
    this.callbacks.onPresetChange?.(id);
  }

  focusStation(station: ShopStationId) {
    if (!this.camera || !this.controls || !this.world) return;
    const anchor = STATION_ANCHORS[station];
    this.world.setCutaway(false);
    this.followActive = false;
    this.fly = {
      fromPos: this.camera.position.clone(),
      toPos: new THREE.Vector3(...anchor.cameraPos),
      fromLook: this.controls.target.clone(),
      toLook: new THREE.Vector3(...anchor.cameraLook),
      fromFov: this.camera.fov,
      toFov: 52,
      t: 0,
      duration: 0.85,
    };
  }

  setFollowActive(enabled: boolean) {
    this.followActive = enabled;
    if (enabled && this.world) {
      this.world.setCutaway(false);
      this.fly = null;
    }
  }

  setShopTvMode(enabled: boolean) {
    this.shopTvMode = enabled;
    this.tvTimer = 0;
    if (enabled) {
      this.tvIdx = 0;
      this.flyToPreset(SHOP_TV_SEQUENCE[0], 1.2);
    }
  }

  setQuality(q: GraphicsQuality) {
    this.quality = q;
    this.director?.setEcoMode(q === "eco");
    if (!this.renderer) return;
    const rect = this.container.getBoundingClientRect();
    resizeCore(rect.width, rect.height, q === "eco" ? 1.25 : 1.75);
    fx.post(q);
  }

  setAtmosphereMode(mode: ShopAtmospherePreset | "auto") {
    this.atmosphereOverride = mode;
    if (!this.world) return;
    const target = mode === "auto" ? malaysiaTimePreset().preset : mode;
    if (target !== this.lastAppliedAtmosphere) {
      this.lastAppliedAtmosphere = target;
      this.world.setAtmosphere(target);
      this.director?.setNightMode(target === "night" || target === "dusk");
    }
  }

  updateState(next: ShopState, newEvents: ShopTimelineEvent[] = []) {
    this.latestState = next;
    if (!this.world || !this.director) return;
    const my = malaysiaTimePreset();
    this.world.syncOrders(next.orders, my.clockLabel);
    this.world.syncOpenStatus(next.isClosedToday, next.closedReason);
    this.director.setHasOverdue(next.orders.some((o) => o.urgency === "overdue"));
    this.director.setShopClosed(next.isClosedToday);
    if (newEvents.length > 0) {
      this.director.enqueueEvents(newEvents, { isReplay: false });
    }
  }

  playEvents(events: ShopTimelineEvent[], { isReplay = true } = {}) {
    this.director?.enqueueEvents(events, { isReplay });
  }

  stopPlayback() {
    this.director?.stopReplay();
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (this.paused || !this.camera || !this.controls || !this.world || !this.director) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    // 1. Update living shop characters & choreography
    this.director.update(dt);

    // 2. Smooth cubic camera fly-to
    if (this.fly) {
      this.fly.t += dt / this.fly.duration;
      const u = Math.min(1, this.fly.t);
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      this.camera.position.lerpVectors(this.fly.fromPos, this.fly.toPos, ease);
      this.controls.target.lerpVectors(this.fly.fromLook, this.fly.toLook, ease);
      this.camera.fov = this.fly.fromFov + (this.fly.toFov - this.fly.fromFov) * ease;
      this.camera.updateProjectionMatrix();
      if (u >= 1) this.fly = null;
    } else if (this.followActive) {
      const snap = this.director.getSnapshot();
      if (snap.activeActorPos) {
        const tgt = new THREE.Vector3(...snap.activeActorPos);
        this.controls.target.lerp(tgt, Math.min(1, dt * 3.2));
        const desiredPos = new THREE.Vector3(
          Math.max(-5.2, Math.min(5.2, tgt.x * 0.7 + 1.2)),
          2.25,
          Math.max(-11.5, Math.min(-1.2, tgt.z + 3.8)),
        );
        this.camera.position.lerp(desiredPos, Math.min(1, dt * 1.8));
      }
    } else if (this.shopTvMode) {
      // Gentle cinematic camera drift + periodic scene cuts
      this.tvTimer += dt;
      const angle = dt * 0.095;
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      this.camera.position.copy(this.controls.target).add(offset);
      if (this.tvTimer >= 14) {
        this.tvTimer = 0;
        this.tvIdx = (this.tvIdx + 1) % SHOP_TV_SEQUENCE.length;
        this.flyToPreset(SHOP_TV_SEQUENCE[this.tvIdx], 1.6);
      }
    }

    this.controls.update();
    fx.followSkyCamera(this.camera);
    runBeforeHooks(this.camera);

    // 3. Refresh live Malaysian clock & auto-atmosphere every 30s
    this.clockSyncTimer += dt;
    if (this.clockSyncTimer >= 30) {
      this.clockSyncTimer = 0;
      const my = malaysiaTimePreset();
      if (this.latestState) {
        this.world.syncOrders(this.latestState.orders, my.clockLabel);
      }
      if (this.atmosphereOverride === "auto" && my.preset !== this.lastAppliedAtmosphere) {
        this.lastAppliedAtmosphere = my.preset;
        this.world.setAtmosphere(my.preset);
        this.director.setNightMode(my.preset === "night" || my.preset === "dusk");
      }
    }

    // 4. Render frame + overlay pass
    renderFrame();

    // 5. FPS telemetry (updated twice per second)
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
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener("pointermove", this.handlePointerMove);
      dom.removeEventListener("pointerdown", this.handlePointerDown);
      dom.removeEventListener("pointerup", this.handlePointerUp);
      dom.removeEventListener("webglcontextlost", this.handleContextLost);
    }
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.controls?.dispose();
    resetAllLibCaches();
    disposeCore();
    this.world = null;
    this.director = null;
    this.controls = null;
    this.camera = null;
    this.renderer = null;
  }
}
