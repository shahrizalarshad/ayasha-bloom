"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { advanceOrderStatus } from "@/app/(staff)/orders/actions";
import { getShopState } from "@/app/(staff)/shop/actions";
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
    ],
    [s.camParking, s.camLounge],
  );

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShopEngine | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set(initialState.todayEvents.map((e) => e.id)));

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
  const [quality, setQuality] = useState<GraphicsQuality>("high");
  const [atmoMode, setAtmoMode] = useState<ShopAtmospherePreset | "auto">("auto");
  const [raining, setRaining] = useState(false);
  const [crowdMode, setCrowdMode] = useState<CrowdDensityMode>("normal");
  const [emotesOn, setEmotesOn] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const [fps, setFps] = useState<number | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [myClock, setMyClock] = useState(() => malaysiaTimePreset().clockLabel);

  const [selectedTarget, setSelectedTarget] = useState<ShopStationId | "shah" | "aisyah" | null>(null);
  const [hoveredTarget, setHoveredTarget] = useState<ShopStationId | "shah" | "aisyah" | null>(null);
  const [hoveredEntityLabel, setHoveredEntityLabel] = useState<string | null>(null);
  const [directorSnap, setDirectorSnap] = useState<DirectorSnapshot | null>(null);
  const [showDemoMenu, setShowDemoMenu] = useState(false);

  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ ok?: string; error?: string } | null>(null);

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
      const freshEvents: ShopTimelineEvent[] = [];
      for (const ev of next.todayEvents) {
        if (!seenEventIdsRef.current.has(ev.id)) {
          seenEventIdsRef.current.add(ev.id);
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
      onReady: () => setLoading(false),
      onError: (msg) => {
        setLoading(false);
        setWebglError(msg);
      },
      onSelectStation: (target) => {
        setSelectedTarget(target);
        setActionFeedback(null);
      },
      onHoverChange: (target) => setHoveredTarget(target),
      onHoverEntityChange: (label) => setHoveredEntityLabel(label),
      onFollowEntityChange: (info) => {
        setFollowedEntity(info);
        if (info) setFollowActive(false);
      },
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

  const handleToggleShopTv = useCallback(async () => {
    const next = !shopTv;
    setShopTv(next);
    setFollowActive(false);
    setFollowedEntity(null);
    setWalkMode(false);
    if (next) setSelectedTarget(null);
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

  // Laptop keyboard shortcuts (1-7 camera presets, F follow, T Shop TV, R replay, Esc close/stop)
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
      else if (e.key === "f" || e.key === "F") handleToggleFollow();
      else if (e.key === "t" || e.key === "T") void handleToggleShopTv();
      else if (e.key === "r" || e.key === "R") handleReplayToday();
      else if (e.key === "Escape") {
        setSelectedTarget(null);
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
  }, [view2D, handleSelectPreset, handleToggleFollow, handleToggleShopTv, handleReplayToday, handleStopEntityFollow, walkMode, shopTv]);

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
          // Immediately play the matching 3D choreography while DB syncs!
          const liveEv = buildEventForStatus(nextStatus, order, {
            id: `local-${order.id}-${nextStatus}-${Date.now()}`,
            createdAt: new Date().toISOString(),
          });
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

  const handleToggleRain = () => {
    const next = !raining;
    setRaining(next);
    engineRef.current?.setRaining(next);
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
    shopSound.setEnabled(next);
    if (next) shopSound.playClick();
  };

  if (view2D || webglError) {
    return (
      <div className="fixed inset-0 top-14 bottom-14 z-10 overflow-y-auto bg-canvas lg:top-0 lg:bottom-0 lg:left-60">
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
      className="fixed inset-0 top-14 bottom-14 z-10 overflow-hidden bg-[#1e1419] select-none lg:top-0 lg:bottom-0 lg:left-60"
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
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
        {/* TOP BAR */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          {/* Top-Left: Brand + Live Telemetry */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-white/45 bg-[#fbf8f4]/88 px-3.5 py-2 shadow-lg backdrop-blur-md">
            <div className="flex items-center gap-2 pr-2">
              <BrandEmblem className="size-6 shrink-0" />
              <div>
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-serif text-base font-semibold text-brand">Ayasha Blooms</span>
                  <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-brand uppercase">
                    3D
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-muted">
                  <span
                    className={`inline-block size-1.5 rounded-full ${realtimeLive ? "bg-emerald-500" : "bg-amber-500"}`}
                  />
                  <span>{realtimeLive ? s.realtime : s.liveSync}</span>
                  <span>·</span>
                  <span>{myClock} MYT</span>
                </div>
              </div>
            </div>

            <div className="hidden h-7 w-px bg-line sm:block" />

            {/* Live KPI pills */}
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setSelectedTarget("board");
                  engineRef.current?.focusStation("board");
                }}
                className="cursor-pointer rounded-xl bg-brand-soft/80 px-2.5 py-1 text-brand transition hover:bg-brand-soft"
              >
                {kpis.active} {s.kpiActive}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedTarget("ready");
                  engineRef.current?.focusStation("ready");
                }}
                className="cursor-pointer rounded-xl bg-sage-soft px-2.5 py-1 text-sage transition hover:brightness-95"
              >
                {kpis.ready} {s.kpiReady}
              </button>
              {kpis.overdue > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTarget("board");
                    engineRef.current?.focusStation("board");
                  }}
                  className="cursor-pointer animate-pulse rounded-xl bg-red-600 px-2.5 py-1 text-white"
                >
                  {kpis.overdue} {s.kpiLate}
                </button>
              )}
              {shopState.isClosedToday && (
                <span className="rounded-xl bg-ink px-2.5 py-1 text-white">{s.closedToday}</span>
              )}
              {directorSnap?.crowdStats && (
                <span
                  className="hidden items-center gap-1.5 rounded-xl bg-canvas/90 px-2.5 py-1 text-[10px] font-semibold text-muted md:inline-flex"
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

          {/* Top-Right: Atmosphere, Rain, Crowd, Emotes, Quality, Sound, Fullscreen / Shop TV */}
          {!shopTv ? (
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/45 bg-[#fbf8f4]/88 p-1.5 shadow-lg backdrop-blur-md">
              {/* Time of Day */}
              <div className="flex items-center rounded-xl bg-canvas/80 p-0.5">
                {ATMO_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleAtmoChange(m.id)}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                      atmoMode === m.id
                        ? "bg-brand text-white shadow-xs"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Tropical Rain Toggle */}
              <button
                type="button"
                onClick={handleToggleRain}
                className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-medium transition ${
                  raining
                    ? "bg-[#2c5e8a] text-white shadow-xs"
                    : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                🌧 {s.rain}
              </button>

              {/* Crowd Density (Quiet / Normal / Rush Hour) */}
              <select
                aria-label={s.crowdLabel}
                value={crowdMode}
                onChange={(e) => handleCrowdChange(e.target.value as CrowdDensityMode)}
                className="cursor-pointer rounded-xl border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink"
              >
                <option value="quiet">{s.crowdQuiet}</option>
                <option value="normal">{s.crowdNormal}</option>
                <option value="busy">{s.crowdBusy}</option>
              </select>

              {/* Emotes toggle */}
              <button
                type="button"
                onClick={handleToggleEmotes}
                title={s.emotes}
                className={`cursor-pointer rounded-xl px-2 py-1 text-[11px] font-medium transition ${
                  emotesOn ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                ✦ {s.emotes}
              </button>

              {/* Quality */}
              <select
                aria-label={s.quality}
                value={quality}
                onChange={(e) => handleQualityChange(e.target.value as GraphicsQuality)}
                className="cursor-pointer rounded-xl border border-line bg-surface px-2 py-1 text-[11px] font-medium text-ink"
              >
                <option value="high">High</option>
                <option value="ultra">Ultra AO</option>
                <option value="eco">Eco</option>
              </select>

              {fps !== null && (
                <span className="hidden rounded-lg bg-canvas px-2 py-1 font-mono text-[10px] font-semibold text-muted xl:inline">
                  {fps} fps
                </span>
              )}

              {/* Sound toggle */}
              <button
                type="button"
                onClick={handleToggleSound}
                title={soundOn ? s.soundOn : s.soundOff}
                className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-medium transition ${
                  soundOn ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                {soundOn ? "♪ On" : "♪ Off"}
              </button>

              {/* 2D fallback */}
              <button
                type="button"
                onClick={() => setView2D(true)}
                className="cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-medium text-muted transition hover:bg-canvas hover:text-ink"
              >
                2D
              </button>

              {/* Shop TV / Fullscreen */}
              <button
                type="button"
                onClick={() => void handleToggleShopTv()}
                className="cursor-pointer rounded-xl bg-ink px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-brand"
                title="Shortcut: T"
              >
                {isFullscreen ? s.exitTv : s.shopTv}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleToggleShopTv()}
              className="pointer-events-auto cursor-pointer rounded-full border border-white/40 bg-[#1f161b]/80 px-4 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-brand"
            >
              {s.exitTv} (Esc)
            </button>
          )}
        </div>

        {/* CENTER-TOP LIVE STORY TICKER (when an order event or Replay/Demo is playing) */}
        {directorSnap?.activeEvent && (
          <div className="pointer-events-auto mx-auto mt-2 flex max-w-2xl flex-col items-center gap-1.5 rounded-2xl border border-white/30 bg-[#1f1419]/88 px-4 py-2.5 text-center text-white shadow-2xl backdrop-blur-md">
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
        <div className="flex flex-1 items-center justify-end py-3">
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
          <div className="mx-auto mb-1 rounded-full bg-[#1f1419]/80 px-3.5 py-1 text-[11px] font-medium text-[#fbf5ee] backdrop-blur-md">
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

        {/* BOTTOM FLOATING CINEMATIC DOCK */}
        {!shopTv && (
          <div className="flex flex-wrap items-end justify-between gap-3">
            {/* Camera Preset Dock */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-2xl border border-white/45 bg-[#fbf8f4]/90 p-1.5 shadow-xl backdrop-blur-md">
              {cameraKeys.map((c) => {
                const isActive = activePreset === c.id && !followActive && !followedEntity && !walkMode;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectPreset(c.id)}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? "bg-brand text-white shadow-xs"
                        : "text-ink/80 hover:bg-canvas hover:text-brand"
                    }`}
                  >
                    <span
                      className={`grid size-4 place-items-center rounded text-[10px] font-bold ${
                        isActive ? "bg-white/20 text-white" : "bg-line-soft text-muted"
                      }`}
                    >
                      {c.key}
                    </span>
                    {c.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  followActive ? "bg-[#2b5944] text-white shadow-xs" : "text-ink/80 hover:bg-canvas hover:text-brand"
                }`}
              >
                <span
                  className={`grid size-4 place-items-center rounded text-[10px] font-bold ${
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
                className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                  walkMode ? "bg-[#5a3b6e] text-white shadow-xs" : "text-ink/80 hover:bg-canvas hover:text-brand"
                }`}
              >
                <span
                  className={`rounded px-1 text-[9px] font-bold ${
                    walkMode ? "bg-white/20 text-white" : "bg-line-soft text-muted"
                  }`}
                >
                  WASD
                </span>
                {s.walkMode}
              </button>
            </div>

            {/* Replay Today & Interactive Live Choreography Triggers */}
            <div className="pointer-events-auto relative flex items-center gap-2">
              {showDemoMenu && (
                <div className="absolute right-0 bottom-12 z-30 w-60 rounded-2xl border border-white/50 bg-[#fbf8f4]/95 p-2 shadow-2xl backdrop-blur-xl">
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
                </div>
              )}

              <button
                type="button"
                onClick={handleReplayToday}
                className="flex cursor-pointer items-center gap-2 rounded-2xl border border-brand/30 bg-brand px-4 py-2 text-xs font-semibold text-white shadow-xl transition hover:bg-brand-dark active:scale-[0.98]"
                title="Shortcut: R"
              >
                <span>▶ {s.replayToday}</span>
                {shopState.todayEvents.length > 0 && (
                  <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                    {shopState.todayEvents.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowDemoMenu((v) => !v)}
                className="cursor-pointer rounded-2xl border border-white/45 bg-[#fbf8f4]/90 px-3.5 py-2 text-xs font-semibold text-ink shadow-xl backdrop-blur-md transition hover:border-brand/40 hover:text-brand"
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
