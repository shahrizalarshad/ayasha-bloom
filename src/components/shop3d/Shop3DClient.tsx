"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { advanceOrderStatus } from "@/app/(staff)/orders/actions";
import { getBangiWeather, getShopState } from "@/app/(staff)/shop/actions";
import { BrandEmblem } from "@/components/BrandMark";
import { useT } from "@/lib/i18n/client";
import type { OrderStatus } from "@/lib/orders";
import {
  buildDemoShowcaseEvents,
  buildEventForStatus,
  malaysiaTimePreset,
  type ShopAtmospherePreset,
  type ShopOrderCard,
  type ShopState,
  type ShopStationId,
  type ShopTimelineEvent,
} from "@/lib/shop3d";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { weatherIconFor, type BangiWeather, type WeatherMode } from "@/lib/weather";
import type { DirectorSnapshot } from "./engine/director";
import {
  ShopEngine,
  type CameraPresetId,
  type CrowdDensityMode,
  type FollowableEntity,
  type GraphicsQuality,
} from "./engine/ShopEngine";
import { shopSound } from "./engine/sound";
import { Shop2DFallback } from "./Shop2DFallback";
import { StationDrawer } from "./StationDrawer";

type Props = {
  initialState: ShopState;
};

const ATMO_MODES: { id: ShopAtmospherePreset | "auto"; label: string }[] = [
  { id: "auto", label: "Auto MY" },
  { id: "morning", label: "Morning" },
  { id: "noon", label: "Noon" },
  { id: "golden", label: "Golden" },
  { id: "dusk", label: "Dusk" },
  { id: "night", label: "Night" },
];

export function Shop3DClient({ initialState }: Props) {
  const { t } = useT();
  const s = t.shop3d;

  const cameraKeys = useMemo<{ id: CameraPresetId; key: string; label: string }[]>(
    () => [
      { id: "overview", key: "1", label: "Overview" },
      { id: "workshop", key: "2", label: "Workshop" },
      { id: "counter", key: "3", label: "Counter" },
      { id: "exterior", key: "4", label: "Street" },
      { id: "top", key: "5", label: "Top" },
      { id: "parking", key: "6", label: s.camParking },
      { id: "lounge", key: "7", label: s.camLounge },
      { id: "gepuk", key: "8", label: "Gepuk Shah" },
    ],
    [s.camParking, s.camLounge],
  );

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controlsMenuRef = useRef<HTMLDivElement | null>(null);
  const demoMenuRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShopEngine | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set(initialState.todayEvents.map((e) => e.id)));
  const recentLocalAdvancesRef = useRef<Map<string, number>>(new Map());

  const [shopState, setShopState] = useState<ShopState>(initialState);
  const [loading, setLoading] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [view2D, setView2D] = useState(false);

  const [activePreset, setActivePreset] = useState<CameraPresetId>("overview");
  const [followActive, setFollowActive] = useState(false);
  const [followedEntity, setFollowedEntity] = useState<{ entity: FollowableEntity; label: string } | null>(null);
  const [walkMode, setWalkMode] = useState(false);
  const [shopTv, setShopTv] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Wide view: the shop covers the staff sidebar (desktop) and the top/bottom bars (mobile).
  const [navHidden, setNavHidden] = useState(false);
  const [quality, setQuality] = useState<GraphicsQuality>("high");
  const [atmoMode, setAtmoMode] = useState<ShopAtmospherePreset | "auto">("auto");
  const [weatherMode, setWeatherMode] = useState<WeatherMode>("live");
  const [bangiWeather, setBangiWeather] = useState<BangiWeather | null>(null);
  const [crowdMode, setCrowdMode] = useState<CrowdDensityMode>("normal");
  const [emotesOn, setEmotesOn] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [fps, setFps] = useState<number | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [myClock, setMyClock] = useState(() => malaysiaTimePreset().clockLabel);

  const raining = weatherMode === "rain" ? true : weatherMode === "clear" ? false : Boolean(bangiWeather?.isRaining);
  const rainIntensity = weatherMode === "live" && bangiWeather?.isRaining ? bangiWeather.rainIntensity : 0.85;
  const rainThunder = weatherMode === "live" && Boolean(bangiWeather?.isThunder);

  // Latest scene toggles ref so switching 2D -> 3D restores user's chosen toggles seamlessly
  const scenePrefsRef = useRef({ atmoMode, raining, rainIntensity, rainThunder, crowdMode, emotesOn });
  scenePrefsRef.current = { atmoMode, raining, rainIntensity, rainThunder, crowdMode, emotesOn };

  const [selectedTarget, setSelectedTarget] = useState<ShopStationId | "shah" | "aisyah" | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<ShopStationId | "shah" | "aisyah" | null>(null);
  const [hoveredEntityLabel, setHoveredEntityLabel] = useState<string | null>(null);
  const [directorSnap, setDirectorSnap] = useState<DirectorSnapshot | null>(null);
  const [showControlsMenu, setShowControlsMenu] = useState(false);
  const [showDemoMenu, setShowDemoMenu] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);

  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ ok?: string; error?: string } | null>(null);

  const activeAtmoLabel = useMemo(
    () => ATMO_MODES.find((m) => m.id === atmoMode)?.label ?? "Auto MY",
    [atmoMode],
  );

  // Derived KPI counts
  const kpis = useMemo(() => {
    const active = shopState.orders.filter(
      (o) => o.status !== "selesai" && o.status !== "batal" && o.status !== "dihantar",
    ).length;
    const ready = shopState.orders.filter((o) => o.status === "siap").length;
    const overdue = shopState.orders.filter((o) => o.urgency === "overdue").length;
    return { active, ready, overdue };
  }, [shopState.orders]);

  // Refresh state from Supabase Server Action and trigger animations for any brand-new events
  const syncFromServer = useCallback(async () => {
    try {
      const next = await getShopState();
      const now = Date.now();
      for (const [k, ts] of recentLocalAdvancesRef.current) {
        if (now - ts > 45_000) recentLocalAdvancesRef.current.delete(k);
      }
      const freshEvents: ShopTimelineEvent[] = [];
      for (const ev of next.todayEvents) {
        if (!seenEventIdsRef.current.has(ev.id)) {
          seenEventIdsRef.current.add(ev.id);
          // Skip replaying server event if this exact (orderId, kind) was just played optimistically by handleAdvanceOrder
          const localKey = `${ev.orderId}:${ev.kind}`;
          if (recentLocalAdvancesRef.current.has(localKey)) {
            recentLocalAdvancesRef.current.delete(localKey);
            continue;
          }
          freshEvents.push(ev);
        }
      }
      setShopState(next);
      engineRef.current?.updateState(next, freshEvents);
    } catch (err) {
      console.warn("Shop state refresh failed:", err);
    }
  }, []);

  // Initialize Three.js ShopEngine cleanly (StrictMode-safe unmount & disposal)
  useEffect(() => {
    if (view2D) return;
    const host = canvasHostRef.current;
    if (!host) return;

    setLoading(true);
    setWebglError(null);

    const engine = new ShopEngine(host, {
      onReady: () => {
        setLoading(false);
        const prefs = scenePrefsRef.current;
        if (prefs.atmoMode !== "auto") engine.setAtmosphereMode(prefs.atmoMode);
        if (prefs.raining) engine.setRaining(true, { intensity: prefs.rainIntensity, thunder: prefs.rainThunder });
        if (prefs.crowdMode !== "normal") engine.setCrowdMode(prefs.crowdMode);
        if (!prefs.emotesOn) engine.setEmotesEnabled(false);
        if (shopSound.isEnabled()) shopSound.setEnabled(true);
      },
      onError: (msg) => {
        setLoading(false);
        setWebglError(msg);
      },
      onSelectStation: (target) => {
        setSelectedTarget(target);
        setActionFeedback(null);
        setShowControlsMenu(false);
        setShowDemoMenu(false);
      },
      onHoverChange: (target) => setHoveredTarget(target),
      onHoverEntityChange: (label) => setHoveredEntityLabel(label),
      onFollowEntityChange: (info) => {
        setFollowedEntity(info);
        if (info) setFollowActive(false);
      },
      onFollowActiveChange: (enabled) => setFollowActive(enabled),
      onShopTvChange: (enabled) => setShopTv(enabled),
      onWalkModeChange: (enabled) => setWalkMode(enabled),
      onDirectorUpdate: (snap) => setDirectorSnap(snap),
      onFps: (v) => setFps(v),
      onPresetChange: (preset) => setActivePreset(preset),
    });
    engineRef.current = engine;
    void engine.init(shopState, quality);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount engine once when entering 3D view; live updates stream through engineRef methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view2D]);

  // Live Malaysia clock ticker (every 15s)
  useEffect(() => {
    const id = window.setInterval(() => {
      setMyClock(malaysiaTimePreset().clockLabel);
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Live Bangi weather sync (fetches immediately + refreshes every 15 minutes)
  useEffect(() => {
    let active = true;
    const pullWeather = async () => {
      try {
        const next = await getBangiWeather();
        if (active && next) setBangiWeather(next);
      } catch {}
    };
    void pullWeather();
    const id = window.setInterval(() => {
      if (!document.hidden) void pullWeather();
    }, 15 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  // Push effective rain & thunder state into the 3D engine whenever mode or live Bangi weather changes
  useEffect(() => {
    engineRef.current?.setRaining(raining, { intensity: rainIntensity, thunder: rainThunder });
  }, [raining, rainIntensity, rainThunder]);

  // Supabase Realtime subscription + 15s polling safety net
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createBrowserSupabase>["channel"]> | null = null;
    try {
      const supabase = createBrowserSupabase();
      channel = supabase
        .channel("ayasha-shop3d-live")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_events" }, () => {
          void syncFromServer();
        })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "payments" }, () => {
          void syncFromServer();
        })
        .subscribe((status) => {
          setRealtimeLive(status === "SUBSCRIBED");
        });
    } catch {
      setRealtimeLive(false);
    }

    const pollId = window.setInterval(() => {
      if (!document.hidden) void syncFromServer();
    }, 15_000);

    return () => {
      window.clearInterval(pollId);
      if (channel) {
        try {
          const supabase = createBrowserSupabase();
          void supabase.removeChannel(channel);
        } catch {}
      }
    };
  }, [syncFromServer]);

  // Remember the wide-view choice on this device
  useEffect(() => {
    try {
      if (window.localStorage.getItem("shop3d-nav-hidden") === "1") setNavHidden(true);
    } catch {}
  }, []);
  const handleToggleNav = useCallback(() => {
    setNavHidden((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("shop3d-nav-hidden", next ? "1" : "0");
      } catch {}
      return next;
    });
  }, []);
  const frameClass = navHidden
    ? "fixed inset-0 z-30"
    : "fixed inset-0 top-14 bottom-14 z-10 lg:top-0 lg:bottom-0 lg:left-60";

  // Track Fullscreen API state
  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const handleSelectPreset = useCallback((id: CameraPresetId) => {
    setActivePreset(id);
    setFollowActive(false);
    setFollowedEntity(null);
    setWalkMode(false);
    setShopTv(false);
    engineRef.current?.setShopTvMode(false);
    engineRef.current?.flyToPreset(id);
  }, []);

  const handleToggleFollow = useCallback(() => {
    setFollowActive((prev) => {
      const next = !prev;
      if (next) {
        setShopTv(false);
        setFollowedEntity(null);
        setWalkMode(false);
        engineRef.current?.setShopTvMode(false);
      }
      engineRef.current?.setFollowActive(next);
      return next;
    });
  }, []);

  const handleToggleWalk = useCallback(() => {
    setWalkMode((prev) => {
      const next = !prev;
      if (next) {
        setShopTv(false);
        setFollowActive(false);
        setFollowedEntity(null);
      }
      engineRef.current?.setWalkMode(next);
      return next;
    });
  }, []);

  const handleStopEntityFollow = useCallback(() => {
    setFollowedEntity(null);
    engineRef.current?.clearFollowEntity();
  }, []);

  const handleToggleHud = useCallback(() => {
    setHudHidden((prev) => {
      const next = !prev;
      if (next) {
        setShowControlsMenu(false);
        setShowDemoMenu(false);
      }
      return next;
    });
  }, []);

  const handleToggleShopTv = useCallback(async () => {
    const next = !shopTv;
    setShopTv(next);
    setFollowActive(false);
    setFollowedEntity(null);
    setWalkMode(false);
    if (next) {
      setSelectedTarget(null);
      setShowControlsMenu(false);
      setShowDemoMenu(false);
    }
    engineRef.current?.setShopTvMode(next);
    if (next && wrapperRef.current && !document.fullscreenElement) {
      try {
        await wrapperRef.current.requestFullscreen();
      } catch {}
    } else if (!next && document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {}
    }
  }, [shopTv]);

  const handleReplayToday = useCallback(() => {
    setShowControlsMenu(false);
    setShowDemoMenu(false);
    if (shopState.todayEvents.length > 0) {
      engineRef.current?.playEvents(shopState.todayEvents, { isReplay: true });
    } else {
      // Friendly fallback: if today has 0 events yet, run the full showcase demo
      engineRef.current?.playEvents(buildDemoShowcaseEvents(shopState.orders), { isReplay: true });
    }
  }, [shopState.todayEvents, shopState.orders]);

  const handleRunDemoAll = useCallback(() => {
    setShowDemoMenu(false);
    engineRef.current?.playEvents(buildDemoShowcaseEvents(shopState.orders), { isReplay: true });
  }, [shopState.orders]);

  const handleTriggerSingleDemo = useCallback(
    (status: OrderStatus, fulfilment: "pickup" | "hantar" = "pickup") => {
      setShowDemoMenu(false);
      const sample = shopState.orders[0] ?? {
        id: "demo-1",
        orderNo: "AB-1088",
        firstName: "Aina",
        design: "Rose Bouquet",
        variant: "rose-bouquet" as const,
        fulfilment,
        source: "whatsapp" as const,
      };
      const ev = buildEventForStatus(
        status,
        { ...sample, fulfilment },
        { id: `demo-single-${status}-${Date.now()}`, createdAt: new Date().toISOString() },
      );
      if (status === "dihantar" && fulfilment === "hantar") {
        engineRef.current?.flyToPreset("exterior", 0.9);
      } else if (status === "assembly" || status === "siap") {
        engineRef.current?.flyToPreset("workshop", 0.9);
      } else if (status === "dihantar" && fulfilment === "pickup") {
        engineRef.current?.flyToPreset("counter", 0.9);
      }
      engineRef.current?.playEvents([ev], { isReplay: false });
    },
    [shopState.orders],
  );

  // Dismiss floating popovers when clicking outside (including directly on the 3D canvas)
  useEffect(() => {
    if (!showControlsMenu && !showDemoMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (showControlsMenu && controlsMenuRef.current && target && !controlsMenuRef.current.contains(target)) {
        setShowControlsMenu(false);
      }
      if (showDemoMenu && demoMenuRef.current && target && !demoMenuRef.current.contains(target)) {
        setShowDemoMenu(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showControlsMenu, showDemoMenu]);

  // Laptop keyboard shortcuts (1-7 camera presets, F follow, T Shop TV, R replay, H hide HUD, Esc close/stop)
  useEffect(() => {
    if (view2D) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "1") handleSelectPreset("overview");
      else if (e.key === "2") handleSelectPreset("workshop");
      else if (e.key === "3") handleSelectPreset("counter");
      else if (e.key === "4") handleSelectPreset("exterior");
      else if (e.key === "5") handleSelectPreset("top");
      else if (e.key === "6") handleSelectPreset("parking");
      else if (e.key === "7") handleSelectPreset("lounge");
      else if (e.key === "8") handleSelectPreset("gepuk");
      else if (e.key === "f" || e.key === "F") handleToggleFollow();
      else if (e.key === "t" || e.key === "T") void handleToggleShopTv();
      else if (e.key === "r" || e.key === "R") handleReplayToday();
      else if (e.key === "h" || e.key === "H") handleToggleHud();
      else if (e.key === "m" || e.key === "M") handleToggleNav();
      else if (e.key === "Escape") {
        setSelectedTarget(null);
        setShowControlsMenu(false);
        setShowDemoMenu(false);
        handleStopEntityFollow();
        if (walkMode) {
          setWalkMode(false);
          engineRef.current?.setWalkMode(false);
        }
        if (shopTv) {
          setShopTv(false);
          engineRef.current?.setShopTvMode(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    view2D,
    handleSelectPreset,
    handleToggleFollow,
    handleToggleShopTv,
    handleReplayToday,
    handleToggleHud,
    handleToggleNav,
    handleStopEntityFollow,
    walkMode,
    shopTv,
  ]);

  // Fasa 3: Advance real order status from inside the 3D station inspector!
  const handleAdvanceOrder = useCallback(
    async (order: ShopOrderCard, nextStatus: OrderStatus) => {
      setAdvancingId(order.id);
      setActionFeedback(null);
      try {
        const fd = new FormData();
        fd.set("order_id", order.id);
        fd.set("status", nextStatus);
        const res = await advanceOrderStatus({}, fd);
        if (res.error) {
          setActionFeedback({ error: res.error });
        } else {
          setActionFeedback({ ok: `${order.orderNo} → ${t.statusShort[nextStatus]}` });
          // Immediately play the matching 3D choreography while DB syncs (and deduplicate against server row)
          const liveEv = buildEventForStatus(nextStatus, order, {
            id: `local-${order.id}-${nextStatus}-${Date.now()}`,
            createdAt: new Date().toISOString(),
          });
          recentLocalAdvancesRef.current.set(`${liveEv.orderId}:${liveEv.kind}`, Date.now());
          engineRef.current?.playEvents([liveEv], { isReplay: false });
          await syncFromServer();
        }
      } catch {
        setActionFeedback({ error: t.common.errorGeneric });
      } finally {
        setAdvancingId(null);
      }
    },
    [syncFromServer, t.common.errorGeneric, t.statusShort],
  );

  const handleQualityChange = (q: GraphicsQuality) => {
    setQuality(q);
    engineRef.current?.setQuality(q);
  };

  const handleAtmoChange = (mode: ShopAtmospherePreset | "auto") => {
    setAtmoMode(mode);
    engineRef.current?.setAtmosphereMode(mode);
  };

  const handleWeatherModeChange = (mode: WeatherMode) => {
    setWeatherMode(mode);
  };

  const handleToggleRain = () => {
    setWeatherMode(raining ? "clear" : "rain");
  };

  const handleCrowdChange = (mode: CrowdDensityMode) => {
    setCrowdMode(mode);
    engineRef.current?.setCrowdMode(mode);
  };

  const handleToggleEmotes = () => {
    const next = !emotesOn;
    setEmotesOn(next);
    engineRef.current?.setEmotesEnabled(next);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    shopSound.setMusicEnabled(musicOn);
    if (next) shopSound.setRaining(raining, rainIntensity);
    shopSound.setEnabled(next, { announce: next });
  };

  const handleToggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    shopSound.setMusicEnabled(next);
    if (next && !soundOn) {
      setSoundOn(true);
      shopSound.setRaining(raining, rainIntensity);
      shopSound.setEnabled(true, { announce: true });
    }
  };

  const handleTriggerCozy = (kind: "tea" | "water") => {
    setShowDemoMenu(false);
    setShowControlsMenu(false);
    engineRef.current?.flyToPreset(kind === "tea" ? "lounge" : "overview", 0.9);
    engineRef.current?.triggerCozyActivity(kind);
  };

  if (view2D || webglError) {
    return (
      <div className={`${frameClass} overflow-y-auto bg-canvas`}>
        <Shop2DFallback
          state={shopState}
          onAdvanceOrder={handleAdvanceOrder}
          advancingId={advancingId}
          reason={webglError}
          onSwitch3D={
            webglError
              ? undefined
              : () => {
                  setView2D(false);
                }
          }
        />
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`${frameClass} overflow-hidden bg-[#1e1419] select-none`}
    >
      {/* Full-bleed WebGL Canvas Host */}
      <div ref={canvasHostRef} className="absolute inset-0 size-full" />

      {/* Warm Boutique Loading Curtain */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#faf5f2]/95 backdrop-blur-sm">
          <BrandEmblem className="size-14 animate-pulse" />
          <p className="mt-4 font-serif text-2xl font-semibold text-brand">Ayasha Blooms · 3D Shop</p>
          <p className="mt-1 text-xs font-medium tracking-wider text-muted uppercase">{s.loadingScene}</p>
        </div>
      )}

      {/* HUD OVERLAY LAYER */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3">
        {/* TOP BAR */}
        {hudHidden && !shopTv ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleToggleHud}
              title={`${s.showHud} (H)`}
              className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/35 bg-[#1f1419]/70 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-lg backdrop-blur-md transition hover:bg-[#1f1419]/90"
            >
              <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span>{s.showHud}</span>
              <span className="rounded bg-white/15 px-1 py-0.5 font-mono text-[9px] text-white/80">H</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            {/* Top-Left: Slim Live Telemetry Pill */}
            <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-xl border border-white/45 bg-[#fbf8f4]/82 px-2.5 py-1 shadow-md backdrop-blur-md">
              <div
                className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-muted"
                title={`${realtimeLive ? s.realtime : s.liveSync} · ${myClock} MYT`}
              >
                <span
                  className={`inline-block size-1.5 rounded-full ${realtimeLive ? "bg-emerald-500" : "bg-amber-500"}`}
                />
                <span className="tabular-nums">{myClock}</span>
              </div>

              {bangiWeather && (
                <button
                  type="button"
                  onClick={() => handleWeatherModeChange("live")}
                  title={`${bangiWeather.location} · ${bangiWeather.tempC}°C · ${s.weatherConds[bangiWeather.category]} · ${bangiWeather.humidity}% RH`}
                  className={`hidden shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap transition sm:inline-flex ${
                    weatherMode === "live"
                      ? "bg-canvas text-ink"
                      : "bg-canvas/60 text-muted hover:text-ink"
                  }`}
                >
                  <span>{weatherIconFor(bangiWeather.category, atmoMode === "night")}</span>
                  <span className="tabular-nums">{bangiWeather.tempC}°C</span>
                  <span className="hidden text-muted xl:inline">{bangiWeather.location}</span>
                </button>
              )}

              <div className="h-3.5 w-px shrink-0 bg-line" />

              {/* Live KPI pills */}
              <div className="flex min-w-0 items-center gap-1 overflow-x-auto text-[11px] font-semibold [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsMenu(false);
                    setShowDemoMenu(false);
                    setSelectedTarget("board");
                    engineRef.current?.focusStation("board");
                  }}
                  className="shrink-0 cursor-pointer rounded-lg bg-brand-soft/85 px-2 py-0.5 whitespace-nowrap text-brand transition hover:bg-brand-soft"
                >
                  {kpis.active} {s.kpiActive}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsMenu(false);
                    setShowDemoMenu(false);
                    setSelectedTarget("ready");
                    engineRef.current?.focusStation("ready");
                  }}
                  className="shrink-0 cursor-pointer rounded-lg bg-sage-soft px-2 py-0.5 whitespace-nowrap text-sage transition hover:brightness-95"
                >
                  {kpis.ready} {s.kpiReady}
                </button>
                {kpis.overdue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowControlsMenu(false);
                      setShowDemoMenu(false);
                      setSelectedTarget("board");
                      engineRef.current?.focusStation("board");
                    }}
                    className="shrink-0 cursor-pointer animate-pulse rounded-lg bg-red-600 px-2 py-0.5 whitespace-nowrap text-white"
                  >
                    {kpis.overdue} {s.kpiLate}
                  </button>
                )}
                {shopState.isClosedToday && (
                  <span className="shrink-0 rounded-lg bg-ink px-2 py-0.5 whitespace-nowrap text-white">
                    {s.closedToday}
                  </span>
                )}
                {directorSnap?.crowdStats && (
                  <span
                    className="hidden shrink-0 items-center gap-1 rounded-lg bg-canvas/85 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-muted md:inline-flex"
                    title={s.crowdLabel}
                  >
                    <span>{directorSnap.crowdStats.inside} 👥</span>
                    <span>·</span>
                    <span>{directorSnap.crowdStats.parkedCars} 🚗</span>
                    <span>·</span>
                    <span>{directorSnap.crowdStats.parkedMotos} 🏍</span>
                  </span>
                )}
              </div>
            </div>

            {/* Top-Right: Compact Controls Popover Trigger, Quick Audio & Rain, Shop TV, Hide HUD */}
            {!shopTv ? (
              <div
                ref={controlsMenuRef}
                className="pointer-events-auto relative flex shrink-0 items-center gap-1 rounded-xl border border-white/45 bg-[#fbf8f4]/82 p-1 shadow-md backdrop-blur-md"
              >
                {/* Quick Audio Toggle */}
                <button
                  type="button"
                  onClick={handleToggleSound}
                  title={soundOn ? s.soundOn : s.soundOff}
                  aria-label={soundOn ? s.soundOn : s.soundOff}
                  aria-pressed={soundOn}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    soundOn
                      ? "bg-brand-soft text-brand shadow-xs"
                      : "text-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  {soundOn ? "♪" : "♪̸"}
                </button>

                {/* Quick Rain Toggle */}
                <button
                  type="button"
                  onClick={handleToggleRain}
                  title={s.rain}
                  aria-label={s.rain}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                    raining
                      ? "bg-[#2c5e8a] text-white shadow-xs"
                      : "text-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  🌧
                </button>

                {/* Collapsible Scene Controls Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    setShowControlsMenu((v) => !v);
                    setShowDemoMenu(false);
                  }}
                  aria-expanded={showControlsMenu}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    showControlsMenu
                      ? "bg-brand text-white shadow-xs"
                      : "text-ink hover:bg-canvas hover:text-brand"
                  }`}
                >
                  <svg className="size-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="4" y1="21" x2="4" y2="14" />
                    <line x1="4" y1="10" x2="4" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12" y2="3" />
                    <line x1="20" y1="21" x2="20" y2="16" />
                    <line x1="20" y1="12" x2="20" y2="3" />
                    <line x1="2" y1="14" x2="6" y2="14" />
                    <line x1="10" y1="8" x2="14" y2="8" />
                    <line x1="18" y1="16" x2="22" y2="16" />
                  </svg>
                  <span>{s.controls}</span>
                  <span
                    className={`hidden rounded-md px-1.5 py-0.5 text-[10px] font-medium sm:inline ${
                      showControlsMenu ? "bg-white/20 text-white" : "bg-canvas text-muted"
                    }`}
                  >
                    {activeAtmoLabel}
                  </span>
                  <svg
                    className={`size-3 shrink-0 transition-transform ${showControlsMenu ? "rotate-180" : ""}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>

                {/* Shop TV / Fullscreen */}
                <button
                  type="button"
                  onClick={() => void handleToggleShopTv()}
                  className="cursor-pointer rounded-lg bg-ink px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-white transition hover:bg-brand"
                  title="Shortcut: T"
                >
                  {isFullscreen ? s.exitTv : s.shopTv}
                </button>

                {/* Wide view: hide the app sidebar / bars */}
                <button
                  type="button"
                  onClick={handleToggleNav}
                  title={`${navHidden ? s.showSidebar : s.hideSidebar} (M)`}
                  aria-label={navHidden ? s.showSidebar : s.hideSidebar}
                  aria-pressed={navHidden}
                  className={`cursor-pointer rounded-lg p-1.5 transition hover:bg-canvas hover:text-ink ${navHidden ? "bg-brand-soft text-brand" : "text-muted"}`}
                >
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {navHidden ? (
                      <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                    ) : (
                      <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                    )}
                  </svg>
                </button>

                {/* Hide HUD Toggle */}
                <button
                  type="button"
                  onClick={handleToggleHud}
                  title={`${s.hideHud} (H)`}
                  aria-label={s.hideHud}
                  className="cursor-pointer rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-ink"
                >
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                    <line x1="2" y1="2" x2="22" y2="22" />
                  </svg>
                </button>

                {/* Floating Scene Controls Popover */}
                {showControlsMenu && (
                  <div className="absolute top-11 right-0 z-30 w-72 space-y-2.5 rounded-2xl border border-white/55 bg-[#fbf8f4]/95 p-3 shadow-2xl backdrop-blur-xl">
                    {/* Time of Day */}
                    <div>
                      <p className="mb-1.5 text-[10px] font-bold tracking-wider text-muted uppercase">
                        {s.timeOfDay}
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {ATMO_MODES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleAtmoChange(m.id)}
                            className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                              atmoMode === m.id
                                ? "bg-brand text-white shadow-xs"
                                : "bg-canvas/85 text-ink/80 hover:bg-canvas hover:text-brand"
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-line-soft" />

                    {/* Weather (Live Bangi / Clear / Rain) */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                          {s.weather}
                        </p>
                        {bangiWeather && (
                          <span className="text-[10px] font-medium text-muted">
                            {weatherIconFor(bangiWeather.category, atmoMode === "night")} {bangiWeather.tempC}°C ·{" "}
                            {s.weatherConds[bangiWeather.category]}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => handleWeatherModeChange("live")}
                          className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                            weatherMode === "live"
                              ? "bg-sage text-white shadow-xs"
                              : "bg-canvas/85 text-ink/80 hover:bg-canvas"
                          }`}
                        >
                          {s.weatherLive}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWeatherModeChange("clear")}
                          className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                            weatherMode === "clear"
                              ? "bg-brand text-white shadow-xs"
                              : "bg-canvas/85 text-ink/80 hover:bg-canvas"
                          }`}
                        >
                          ☀ {s.clearWeather}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWeatherModeChange("rain")}
                          className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                            weatherMode === "rain"
                              ? "bg-[#2c5e8a] text-white shadow-xs"
                              : "bg-canvas/85 text-ink/80 hover:bg-canvas"
                          }`}
                        >
                          🌧 {s.rain}
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-line-soft" />

                    {/* Crowd Density */}
                    <div>
                      <p className="mb-1.5 text-[10px] font-bold tracking-wider text-muted uppercase">
                        {s.crowdLabel}
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            { id: "quiet", label: s.crowdQuiet },
                            { id: "normal", label: s.crowdNormal },
                            { id: "busy", label: s.crowdBusy },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleCrowdChange(opt.id)}
                            className={`cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                              crowdMode === opt.id
                                ? "bg-brand text-white shadow-xs"
                                : "bg-canvas/85 text-ink/80 hover:bg-canvas hover:text-brand"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-line-soft" />

                    {/* Display & Audio */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold tracking-wider text-muted uppercase">
                          {s.display}
                        </p>
                        {fps !== null && (
                          <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
                            {fps} fps
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-1">
                        <button
                          type="button"
                          onClick={handleToggleEmotes}
                          title={s.emotes}
                          className={`cursor-pointer rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition ${
                            emotesOn
                              ? "bg-brand-soft text-brand"
                              : "bg-canvas/85 text-muted hover:text-ink"
                          }`}
                        >
                          ✦ {s.emotes}
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleSound}
                          title={soundOn ? s.soundOn : s.soundOff}
                          className={`cursor-pointer rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition ${
                            soundOn
                              ? "bg-brand-soft text-brand"
                              : "bg-canvas/85 text-muted hover:text-ink"
                          }`}
                        >
                          ♪ {s.sfxLabel}
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleMusic}
                          title={s.musicLabel}
                          className={`cursor-pointer rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition ${
                            soundOn && musicOn
                              ? "bg-brand-soft text-brand"
                              : "bg-canvas/85 text-muted hover:text-ink"
                          }`}
                        >
                          ♫ {s.musicLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowControlsMenu(false);
                            setView2D(true);
                          }}
                          className="cursor-pointer rounded-lg bg-canvas/85 px-1.5 py-1.5 text-[10px] font-semibold text-ink/80 transition hover:bg-canvas hover:text-brand"
                        >
                          2D
                        </button>
                      </div>

                      {/* Graphics Quality */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-muted">{s.quality}</span>
                        <div className="flex items-center gap-0.5 rounded-lg bg-canvas/90 p-0.5">
                          {(
                            [
                              { id: "high", label: "High" },
                              { id: "ultra", label: "Ultra AO" },
                              { id: "eco", label: "Eco" },
                            ] as const
                          ).map((q) => (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => handleQualityChange(q.id)}
                              className={`cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                                quality === q.id
                                  ? "bg-brand text-white shadow-xs"
                                  : "text-muted hover:text-ink"
                              }`}
                            >
                              {q.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleToggleShopTv()}
                className="pointer-events-auto cursor-pointer rounded-full border border-white/40 bg-[#1f161b]/80 px-3.5 py-1 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-brand"
              >
                {s.exitTv} (Esc)
              </button>
            )}
          </div>
        )}

        {/* CENTER-TOP LIVE STORY TICKER (when an order event or Replay/Demo is playing) */}
        {directorSnap?.activeEvent && (
          <div className="pointer-events-auto mx-auto mt-2 flex max-w-2xl flex-col items-center gap-1.5 rounded-2xl border border-white/30 bg-[#1f1419]/88 px-4 py-2 text-center text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-[#e5b74b] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#2a1520] uppercase">
                {directorSnap.replayActive
                  ? `REPLAY ${directorSnap.replayIndex}/${directorSnap.replayTotal}`
                  : directorSnap.activeEvent.timeLabel || "LIVE"}
              </span>
              <span className="font-medium text-[#fbf5ee]">{directorSnap.activeEvent.caption}</span>
              <button
                type="button"
                onClick={() => engineRef.current?.stopPlayback()}
                className="ml-1 cursor-pointer rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/25"
              >
                {s.stop}
              </button>
            </div>
            {directorSnap.replayActive && (
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#ea8fb0] to-[#e5b74b] transition-all duration-300"
                  style={{ width: `${Math.round(directorSnap.replayProgress * 100)}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* CENTER-TOP ENTITY FOLLOW CAM OR WALK MODE BANNER */}
        {!shopTv && followedEntity && (
          <div className="pointer-events-auto mx-auto mt-2 flex items-center gap-2 rounded-full border border-white/35 bg-[#1f1419]/86 px-4 py-1.5 text-xs text-white shadow-xl backdrop-blur-md">
            <span className="inline-block size-2 animate-pulse rounded-full bg-emerald-400" />
            <span className="text-white/75">{s.following}:</span>
            <span className="font-semibold text-[#f3d179]">{followedEntity.label}</span>
            <button
              type="button"
              onClick={handleStopEntityFollow}
              className="ml-1 cursor-pointer rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-white/25"
            >
              {s.stop} (Esc)
            </button>
          </div>
        )}
        {!shopTv && walkMode && !followedEntity && (
          <div className="pointer-events-auto mx-auto mt-2 flex items-center gap-2 rounded-full border border-white/35 bg-[#1f1419]/84 px-4 py-1.5 text-[11px] font-medium text-[#fbf5ee] shadow-xl backdrop-blur-md">
            <span>🚶</span>
            <span>{s.walkHint}</span>
            <button
              type="button"
              onClick={handleToggleWalk}
              className="ml-1 cursor-pointer rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/25"
            >
              Esc
            </button>
          </div>
        )}

        {/* MIDDLE RIGHT: Interactive Station Inspector Drawer */}
        <div className="flex flex-1 items-center justify-end py-2">
          {!shopTv && (
            <StationDrawer
              target={selectedTarget}
              orders={shopState.orders}
              advancingId={advancingId}
              actionFeedback={actionFeedback}
              onAdvanceOrder={handleAdvanceOrder}
              onClose={() => setSelectedTarget(null)}
            />
          )}
        </div>

        {/* HOVER HINT PILL */}
        {!selectedTarget && !shopTv && (hoveredEntityLabel || hoveredTarget) && (
          <div className="mx-auto mb-1 rounded-full bg-[#1f1419]/80 px-3 py-1 text-[11px] font-medium text-[#fbf5ee] backdrop-blur-md">
            {hoveredEntityLabel ? (
              <>
                {s.clickToFollow} <span className="font-bold text-[#e5b74b]">{hoveredEntityLabel}</span>
              </>
            ) : (
              <>
                {s.clickToInspect} <span className="font-bold text-[#e5b74b] uppercase">{hoveredTarget}</span>
              </>
            )}
          </div>
        )}

        {/* BOTTOM FLOATING CINEMATIC DOCK (always single row) */}
        {!shopTv && !hudHidden && (
          <div className="flex items-center justify-between gap-2">
            {/* Camera Preset Dock */}
            <div className="pointer-events-auto flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl border border-white/45 bg-[#fbf8f4]/82 p-1 shadow-lg backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {cameraKeys.map((c) => {
                const isActive = activePreset === c.id && !followActive && !followedEntity && !walkMode;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectPreset(c.id)}
                    className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                      isActive
                        ? "bg-brand text-white shadow-xs"
                        : "text-ink/80 hover:bg-canvas hover:text-brand"
                    }`}
                  >
                    <span
                      className={`grid size-3.5 shrink-0 place-items-center rounded text-[9px] font-bold ${
                        isActive ? "bg-white/20 text-white" : "bg-line-soft text-muted"
                      }`}
                    >
                      {c.key}
                    </span>
                    {c.label}
                  </button>
                );
              })}
              <div className="mx-0.5 h-4 w-px shrink-0 bg-line" />
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  followActive ? "bg-[#2b5944] text-white shadow-xs" : "text-ink/80 hover:bg-canvas hover:text-brand"
                }`}
              >
                <span
                  className={`grid size-3.5 shrink-0 place-items-center rounded text-[9px] font-bold ${
                    followActive ? "bg-white/20 text-white" : "bg-line-soft text-muted"
                  }`}
                >
                  F
                </span>
                {s.follow}
              </button>
              <button
                type="button"
                onClick={handleToggleWalk}
                title={s.walkHint}
                className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap transition ${
                  walkMode ? "bg-[#5a3b6e] text-white shadow-xs" : "text-ink/80 hover:bg-canvas hover:text-brand"
                }`}
              >
                <span
                  className={`rounded px-1 text-[8px] font-bold ${
                    walkMode ? "bg-white/20 text-white" : "bg-line-soft text-muted"
                  }`}
                >
                  WASD
                </span>
                {s.walkMode}
              </button>
            </div>

            {/* Replay Today & Interactive Live Choreography Triggers */}
            <div ref={demoMenuRef} className="pointer-events-auto relative flex shrink-0 items-center gap-1.5">
              {showDemoMenu && (
                <div className="absolute right-0 bottom-11 z-30 w-60 rounded-2xl border border-white/50 bg-[#fbf8f4]/95 p-2 shadow-2xl backdrop-blur-xl">
                  <p className="px-2.5 py-1 text-[10px] font-bold tracking-wider text-muted uppercase">
                    {s.testScenes}
                  </p>
                  <button
                    type="button"
                    onClick={handleRunDemoAll}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-brand hover:bg-brand-soft/60"
                  >
                    <span>▶ {s.demoFullDay}</span>
                    <span className="text-[10px] text-muted">7 scenes</span>
                  </button>
                  <div className="my-1 border-t border-line-soft" />
                  <button
                    type="button"
                    onClick={() => handleTriggerSingleDemo("inquiry")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs text-ink hover:bg-canvas"
                  >
                    1. New Order → Aisyah pins board
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerSingleDemo("confirmed")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs text-ink hover:bg-canvas"
                  >
                    2. Kit Stock → Shah fetches box
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerSingleDemo("assembly")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs text-ink hover:bg-canvas"
                  >
                    3. Assembly → Shah builds bricks
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerSingleDemo("siap")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs text-ink hover:bg-canvas"
                  >
                    4. Wrapping → Aisyah shelves Ready
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerSingleDemo("dihantar", "pickup")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs text-ink hover:bg-canvas"
                  >
                    5. Pickup → Customer walks in
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerSingleDemo("dihantar", "hantar")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs text-ink hover:bg-canvas"
                  >
                    6. Delivery → Rider scooter arrives
                  </button>
                  <div className="my-1 border-t border-line-soft" />
                  <button
                    type="button"
                    onClick={() => handleTriggerCozy("tea")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-brand-soft/45 hover:text-brand"
                  >
                    {s.demoTeaBreak}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTriggerCozy("water")}
                    className="block w-full cursor-pointer rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-sage-soft/60 hover:text-sage"
                  >
                    {s.demoWaterPlants}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleReplayToday}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-brand/30 bg-brand px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-white shadow-lg transition hover:bg-brand-dark active:scale-[0.98]"
                title="Shortcut: R"
              >
                <span>▶ {s.replayToday}</span>
                {shopState.todayEvents.length > 0 && (
                  <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] leading-none">
                    {shopState.todayEvents.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowDemoMenu((v) => !v);
                  setShowControlsMenu(false);
                }}
                aria-expanded={showDemoMenu}
                className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap shadow-lg backdrop-blur-md transition ${
                  showDemoMenu
                    ? "border-brand/50 bg-brand text-white"
                    : "border-white/45 bg-[#fbf8f4]/84 text-ink hover:border-brand/40 hover:text-brand"
                }`}
              >
                ✦ {s.testScenes}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
