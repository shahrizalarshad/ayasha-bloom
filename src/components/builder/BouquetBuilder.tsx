"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { BrandEmblem } from "@/components/BrandMark";
import {
  BOUQUET_PRESETS,
  BOUQUET_STYLES,
  DEFAULT_BOUQUET_CONFIG,
  FLOWERS,
  RIBBON_COLORS,
  RIBBON_MATERIALS,
  RIBBON_STYLES,
  WRAPPER_COLORS,
  WRAPPER_PATTERNS,
  calculateBouquetPrice,
  clampFlowersToStyle,
  getFlowerSpec,
  getRibbonColor,
  getRibbonMaterial,
  getStyleSpec,
  getWrapperColor,
  getWrapperPattern,
  totalStems,
  type BouquetConfig,
  type BouquetStyleId,
  type FlowerId,
} from "@/lib/bouquet";
import { useT } from "@/lib/i18n/client";
import { formatRM } from "@/lib/orders";
import type { BouquetCanvasHandle } from "./BouquetCanvas";

const BouquetCanvas = dynamic(
  () => import("./BouquetCanvas").then((mod) => mod.BouquetCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="grid size-full place-items-center bg-gradient-to-b from-canvas to-line-soft/60">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <BrandEmblem className="size-10 animate-pulse opacity-60" />
          <span className="text-xs font-medium text-muted">Loading 3D Studio…</span>
        </div>
      </div>
    ),
  },
);

type BuilderTab = "style" | "flowers" | "wrapper" | "ribbon";

export function BouquetBuilder({ whatsappPhone }: { whatsappPhone: string | null }) {
  const { lang, t } = useT();
  const b = t.builder;

  const [config, setConfig] = useState<BouquetConfig>(DEFAULT_BOUQUET_CONFIG);
  const [activeTab, setActiveTab] = useState<BuilderTab>("flowers");
  const [autoRotate, setAutoRotate] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Remember selected color per flower card in the picker
  const [activeFlowerColors, setActiveFlowerColors] = useState<Record<FlowerId, string>>(() => {
    const initial = {} as Record<FlowerId, string>;
    for (const f of FLOWERS) {
      const existing = DEFAULT_BOUQUET_CONFIG.flowers.find((sel) => sel.flowerId === f.id);
      initial[f.id] = existing?.colorId ?? f.defaultColorId;
    }
    return initial;
  });

  const canvasRef = useRef<BouquetCanvasHandle | null>(null);

  const styleSpec = getStyleSpec(config.styleId);
  const stemCount = useMemo(() => totalStems(config.flowers), [config.flowers]);
  const price = useMemo(() => calculateBouquetPrice(config), [config]);

  const isMs = lang === "ms";

  function handleStyleChange(styleId: BouquetStyleId) {
    setConfig((prev) => ({
      ...prev,
      styleId,
      flowers: clampFlowersToStyle(prev.flowers, styleId),
    }));
  }

  function handleAdjustFlower(flowerId: FlowerId, delta: 1 | -1) {
    const colorId = activeFlowerColors[flowerId] ?? getFlowerSpec(flowerId).defaultColorId;
    setConfig((prev) => {
      const currentTotal = totalStems(prev.flowers);
      const max = getStyleSpec(prev.styleId).maxStems;
      if (delta > 0 && currentTotal >= max) return prev;

      const idx = prev.flowers.findIndex((f) => f.flowerId === flowerId && f.colorId === colorId);
      const next = [...prev.flowers];
      if (idx === -1) {
        if (delta > 0) next.push({ flowerId, colorId, qty: 1 });
      } else {
        const updatedQty = next[idx].qty + delta;
        if (updatedQty <= 0) next.splice(idx, 1);
        else next[idx] = { ...next[idx], qty: updatedQty };
      }
      return { ...prev, flowers: next };
    });
  }

  function getQtyForFlower(flowerId: FlowerId, colorId: string): number {
    return config.flowers.find((f) => f.flowerId === flowerId && f.colorId === colorId)?.qty ?? 0;
  }

  function getTotalQtyForFlower(flowerId: FlowerId): number {
    return config.flowers
      .filter((f) => f.flowerId === flowerId)
      .reduce((sum, item) => sum + item.qty, 0);
  }

  function handleApplyPreset(presetConfig: BouquetConfig) {
    setConfig(presetConfig);
    setActiveFlowerColors((prev) => {
      const next = { ...prev };
      for (const sel of presetConfig.flowers) {
        next[sel.flowerId] = sel.colorId;
      }
      return next;
    });
  }

  function handleDownloadPreview() {
    const dataUrl = canvasRef.current?.capturePng();
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `ayasha-blooms-${config.styleId}.png`;
    link.click();
  }

  function buildOrderSummaryText(): string {
    const styleName = isMs ? styleSpec.nameMs : styleSpec.nameEn;
    const outerName = isMs
      ? getWrapperColor(config.wrapperOuterColor).nameMs
      : getWrapperColor(config.wrapperOuterColor).nameEn;
    const innerName = isMs
      ? getWrapperColor(config.wrapperInnerColor).nameMs
      : getWrapperColor(config.wrapperInnerColor).nameEn;
    const patName = isMs
      ? getWrapperPattern(config.wrapperPattern).nameMs
      : getWrapperPattern(config.wrapperPattern).nameEn;
    const ribColor = isMs
      ? getRibbonColor(config.ribbonColor).nameMs
      : getRibbonColor(config.ribbonColor).nameEn;
    const ribMat = isMs
      ? getRibbonMaterial(config.ribbonMaterial).nameMs
      : getRibbonMaterial(config.ribbonMaterial).nameEn;

    const flowerLines = config.flowers.map((sel) => {
      const f = getFlowerSpec(sel.flowerId);
      const c = f.colors.find((col) => col.id === sel.colorId) ?? f.colors[0];
      return `• ${sel.qty}× ${isMs ? f.nameMs : f.nameEn} (${isMs ? c.nameMs : c.nameEn})`;
    });

    return [
      b.whatsappHeader,
      `${b.tabStyle}: ${styleName}`,
      `${b.tabWrapper}: ${outerName} / ${innerName} (${patName})`,
      `${b.tabRibbon}: ${ribColor} (${ribMat})`,
      `${b.tabFlowers} (${stemCount}):`,
      ...flowerLines,
      `${b.estimatedTotal}: ${formatRM(price.total)}`,
    ].join("\n");
  }

  async function handleCopySummary() {
    const text = buildOrderSummaryText();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Fallback ignored silently
    }
  }

  const whatsappHref = useMemo(() => {
    if (!whatsappPhone) return null;
    const digits = whatsappPhone.replace(/\D/g, "");
    if (!digits) return null;
    const text = encodeURIComponent(buildOrderSummaryText());
    return `https://wa.me/${digits}?text=${text}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [whatsappPhone, config, lang]);

  const tabs: { id: BuilderTab; label: string; badge?: string }[] = [
    { id: "style", label: b.tabStyle },
    { id: "flowers", label: b.tabFlowers, badge: `${stemCount}/${styleSpec.maxStems}` },
    { id: "wrapper", label: b.tabWrapper },
    { id: "ribbon", label: b.tabRibbon },
  ];

  return (
    <div className="space-y-5 pb-24 lg:pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/catalog"
            className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-muted hover:text-brand"
          >
            <span aria-hidden="true">←</span>
            <span>{b.backToCatalog}</span>
          </Link>
          <p className="eyebrow mt-1">{b.eyebrow}</p>
          <h1 className="mt-1 font-serif text-3xl leading-tight font-semibold sm:text-4xl">{b.title}</h1>
        </div>

        {/* Quick Theme Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted">{b.presetsLabel}:</span>
          {BOUQUET_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.config)}
              className="h-9 cursor-pointer rounded-full border border-line bg-surface px-3.5 text-xs font-medium text-ink transition hover:border-brand/40 hover:bg-brand-soft/60"
            >
              {isMs ? preset.nameMs : preset.nameEn}
            </button>
          ))}
        </div>
      </div>

      {/* Main Responsive Workspace: Sticky 3D Stage + Customizer Controls */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left / Top: 3D Interactive Stage */}
        <section className="lg:sticky lg:top-20 lg:col-span-7">
          <div className="relative h-[44vh] min-h-[320px] w-full overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#fbf8f5] via-[#f6f0ea] to-[#efe7df] shadow-sm sm:h-[520px] lg:h-[600px]">
            <BouquetCanvas ref={canvasRef} config={config} autoRotate={autoRotate} />

            {/* Top-left hint badge */}
            <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-surface/85 px-3 py-1 text-[11px] font-medium text-muted shadow-xs backdrop-blur-xs">
              {b.dragHint}
            </div>

            {/* Top-right floating 3D controls */}
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium backdrop-blur-xs transition ${
                  autoRotate
                    ? "border-brand/30 bg-brand-soft/90 text-brand"
                    : "border-line bg-surface/85 text-muted hover:text-ink"
                }`}
              >
                <span aria-hidden="true">↻</span>
                <span>{b.autoRotate}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfig((prev) => ({ ...prev, shuffleSeed: prev.shuffleSeed + 1 }))}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-line bg-surface/85 px-3 text-xs font-medium text-ink backdrop-blur-xs transition hover:bg-surface"
                title={b.shuffle}
              >
                <span aria-hidden="true">✦</span>
                <span className="hidden sm:inline">{b.shuffle}</span>
              </button>
              <button
                type="button"
                onClick={() => canvasRef.current?.resetView()}
                className="inline-flex h-9 cursor-pointer items-center rounded-full border border-line bg-surface/85 px-3 text-xs font-medium text-muted backdrop-blur-xs transition hover:text-ink"
              >
                {b.resetView}
              </button>
            </div>

            {/* Bottom-left live stem & style pill */}
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-surface/90 px-3 py-1 text-xs font-medium text-ink shadow-xs backdrop-blur-xs">
                {isMs ? styleSpec.nameMs : styleSpec.nameEn} · {stemCount}/{styleSpec.maxStems} {b.stemsUnit}
              </span>
            </div>

            {/* Bottom-right snapshot download */}
            <button
              type="button"
              onClick={handleDownloadPreview}
              className="absolute right-3 bottom-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3.5 text-xs font-medium text-ink shadow-xs backdrop-blur-xs transition hover:border-brand/40 hover:text-brand"
            >
              <span aria-hidden="true">↓</span>
              <span>{b.downloadPng}</span>
            </button>
          </div>
        </section>

        {/* Right / Bottom: 4-Tab Customizer Panel */}
        <section className="space-y-4 lg:col-span-5">
          {/* Tab Strip */}
          <div
            role="tablist"
            aria-label={b.customizeTabs}
            className="grid grid-cols-4 gap-1.5 rounded-2xl border border-line bg-surface p-1.5"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-10 cursor-pointer flex-col items-center justify-center rounded-xl px-2 py-1.5 text-xs font-medium transition ${
                    active ? "bg-brand text-white shadow-xs" : "text-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className={`text-[10px] ${active ? "text-white/85" : "text-faint"}`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Panel Content */}
          <div className="card space-y-5">
            {/* TAB 1: BOUQUET STYLE */}
            {activeTab === "style" && (
              <div className="space-y-3">
                <h2 className="section-title mb-1">{b.chooseStyle}</h2>
                <div className="grid gap-2.5">
                  {BOUQUET_STYLES.map((style) => {
                    const selected = config.styleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => handleStyleChange(style.id)}
                        className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          selected
                            ? "border-brand bg-brand-soft/60 ring-2 ring-brand/15"
                            : "border-line bg-surface hover:border-brand/30 hover:bg-canvas"
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-ink">
                              {isMs ? style.nameMs : style.nameEn}
                            </span>
                            <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] text-muted">
                              {style.minStems}–{style.maxStems} {b.stemsUnit}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted">
                            {isMs ? style.descMs : style.descEn}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-brand">
                          {formatRM(style.basePrice)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: FLOWERS & FOLIAGE */}
            {activeTab === "flowers" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="section-title mb-0">{b.chooseFlowers}</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      stemCount >= styleSpec.maxStems
                        ? "bg-terracotta-soft text-terracotta"
                        : "bg-sage-soft text-sage"
                    }`}
                  >
                    {stemCount} / {styleSpec.maxStems} {b.stemsUnit}
                  </span>
                </div>

                {(["focal", "filler"] as const).map((cat) => (
                  <div key={cat} className="space-y-2.5">
                    <p className="eyebrow">
                      {cat === "focal" ? b.focalFlowers : b.fillerFoliage}
                    </p>
                    <div className="space-y-2">
                      {FLOWERS.filter((f) => f.category === cat).map((flower) => {
                        const activeColorId = activeFlowerColors[flower.id] ?? flower.defaultColorId;
                        const qtyThisColor = getQtyForFlower(flower.id, activeColorId);
                        const qtyAllColors = getTotalQtyForFlower(flower.id);
                        const atMax = stemCount >= styleSpec.maxStems;

                        return (
                          <div
                            key={flower.id}
                            className="rounded-2xl border border-line bg-canvas/50 p-3 transition hover:border-brand/25"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-ink">
                                    {isMs ? flower.nameMs : flower.nameEn}
                                  </span>
                                  {qtyAllColors > 0 && (
                                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand">
                                      ×{qtyAllColors}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-muted">
                                  +{formatRM(flower.price)} / {b.stemSingular}
                                </p>
                              </div>

                              {/* Stepper controls */}
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={qtyThisColor <= 0}
                                  onClick={() => handleAdjustFlower(flower.id, -1)}
                                  aria-label={`Remove ${flower.nameEn}`}
                                  className="grid size-9 cursor-pointer place-items-center rounded-xl border border-line bg-surface text-base font-medium text-ink transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  −
                                </button>
                                <span className="w-6 text-center text-sm font-semibold text-ink">
                                  {qtyThisColor}
                                </span>
                                <button
                                  type="button"
                                  disabled={atMax}
                                  onClick={() => handleAdjustFlower(flower.id, 1)}
                                  aria-label={`Add ${flower.nameEn}`}
                                  className="grid size-9 cursor-pointer place-items-center rounded-xl bg-brand text-base font-medium text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            {/* Color swatches for this flower */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              {flower.colors.map((c) => {
                                const isSelected = activeColorId === c.id;
                                const countOfColor = getQtyForFlower(flower.id, c.id);
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() =>
                                      setActiveFlowerColors((prev) => ({ ...prev, [flower.id]: c.id }))
                                    }
                                    title={isMs ? c.nameMs : c.nameEn}
                                    className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2 text-[11px] transition ${
                                      isSelected
                                        ? "border-brand bg-surface font-medium text-ink shadow-xs"
                                        : "border-transparent bg-surface/60 text-muted hover:border-line"
                                    }`}
                                  >
                                    <span
                                      className="size-3.5 rounded-full border border-black/15"
                                      style={{ backgroundColor: c.hex }}
                                      aria-hidden="true"
                                    />
                                    <span>{isMs ? c.nameMs : c.nameEn}</span>
                                    {countOfColor > 0 && (
                                      <span className="font-semibold text-brand">({countOfColor})</span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 3: WRAPPER COLOR & PATTERN */}
            {activeTab === "wrapper" && (
              <div className="space-y-5">
                {/* Outer Paper Color */}
                <div>
                  <h2 className="section-title mb-2">{b.outerPaperColor}</h2>
                  <div className="grid grid-cols-4 gap-2">
                    {WRAPPER_COLORS.map((c) => {
                      const active = config.wrapperOuterColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, wrapperOuterColor: c.id }))}
                          className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                            active
                              ? "border-brand bg-brand-soft/60 ring-2 ring-brand/15"
                              : "border-line bg-surface hover:bg-canvas"
                          }`}
                        >
                          <span
                            className="size-7 rounded-full border border-black/15 shadow-xs"
                            style={{ backgroundColor: c.hex }}
                            aria-hidden="true"
                          />
                          <span className="text-[11px] leading-tight font-medium text-ink">
                            {isMs ? c.nameMs : c.nameEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inner Tissue Color */}
                <div>
                  <h2 className="section-title mb-2">{b.innerTissueColor}</h2>
                  <div className="flex flex-wrap gap-2">
                    {WRAPPER_COLORS.map((c) => {
                      const active = config.wrapperInnerColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, wrapperInnerColor: c.id }))}
                          className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-xs transition ${
                            active
                              ? "border-brand bg-brand-soft/60 font-medium text-ink"
                              : "border-line bg-surface text-muted hover:bg-canvas"
                          }`}
                        >
                          <span
                            className="size-4 rounded-full border border-black/15"
                            style={{ backgroundColor: c.hex }}
                            aria-hidden="true"
                          />
                          <span>{isMs ? c.nameMs : c.nameEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Paper Pattern / Texture */}
                <div>
                  <h2 className="section-title mb-2">{b.wrapperPattern}</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {WRAPPER_PATTERNS.map((pat) => {
                      const active = config.wrapperPattern === pat.id;
                      return (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, wrapperPattern: pat.id }))}
                          className={`flex min-h-12 cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                            active
                              ? "border-brand bg-brand-soft/60 text-brand ring-2 ring-brand/15"
                              : "border-line bg-surface text-ink hover:bg-canvas"
                          }`}
                        >
                          <span>{isMs ? pat.nameMs : pat.nameEn}</span>
                          <span className="text-[11px] text-muted">
                            {pat.addOnPrice > 0 ? `+${formatRM(pat.addOnPrice)}` : b.included}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: RIBBON COLOR, MATERIAL & STYLE */}
            {activeTab === "ribbon" && (
              <div className="space-y-5">
                {/* Ribbon Color */}
                <div>
                  <h2 className="section-title mb-2">{b.ribbonColor}</h2>
                  <div className="grid grid-cols-4 gap-2">
                    {RIBBON_COLORS.map((c) => {
                      const active = config.ribbonColor === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, ribbonColor: c.id }))}
                          className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                            active
                              ? "border-brand bg-brand-soft/60 ring-2 ring-brand/15"
                              : "border-line bg-surface hover:bg-canvas"
                          }`}
                        >
                          <span
                            className="size-7 rounded-full border border-black/15 shadow-xs"
                            style={{ backgroundColor: c.hex }}
                            aria-hidden="true"
                          />
                          <span className="text-[11px] leading-tight font-medium text-ink">
                            {isMs ? c.nameMs : c.nameEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ribbon Material */}
                <div>
                  <h2 className="section-title mb-2">{b.ribbonMaterial}</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {RIBBON_MATERIALS.map((mat) => {
                      const active = config.ribbonMaterial === mat.id;
                      return (
                        <button
                          key={mat.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, ribbonMaterial: mat.id }))}
                          className={`flex min-h-12 cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                            active
                              ? "border-brand bg-brand-soft/60 text-brand ring-2 ring-brand/15"
                              : "border-line bg-surface text-ink hover:bg-canvas"
                          }`}
                        >
                          <span>{isMs ? mat.nameMs : mat.nameEn}</span>
                          <span className="text-[11px] text-muted">
                            {mat.addOnPrice > 0 ? `+${formatRM(mat.addOnPrice)}` : b.included}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ribbon Tie Style */}
                <div>
                  <h2 className="section-title mb-2">{b.ribbonStyle}</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {RIBBON_STYLES.map((rs) => {
                      const active = config.ribbonStyle === rs.id;
                      return (
                        <button
                          key={rs.id}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, ribbonStyle: rs.id }))}
                          className={`min-h-11 cursor-pointer rounded-xl border px-2.5 py-2 text-center text-xs font-medium transition ${
                            active
                              ? "border-brand bg-brand-soft/60 text-brand ring-2 ring-brand/15"
                              : "border-line bg-surface text-ink hover:bg-canvas"
                          }`}
                        >
                          {isMs ? rs.nameMs : rs.nameEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Price Breakdown & CTA Card */}
          <div className="card space-y-3 bg-surface">
            <div className="space-y-1.5 text-xs text-muted">
              <div className="flex justify-between">
                <span>{isMs ? styleSpec.nameMs : styleSpec.nameEn}</span>
                <span>{formatRM(price.basePrice)}</span>
              </div>
              <div className="flex justify-between">
                <span>
                  {b.tabFlowers} ({stemCount} {b.stemsUnit})
                </span>
                <span>{formatRM(price.flowersPrice)}</span>
              </div>
              {(price.wrapperAddOn > 0 || price.ribbonAddOn > 0) && (
                <div className="flex justify-between">
                  <span>{b.addonsLabel}</span>
                  <span>+{formatRM(price.wrapperAddOn + price.ribbonAddOn)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-line pt-2.5 text-ink">
                <span className="text-sm font-semibold">{b.estimatedTotal}</span>
                <span className="font-serif text-2xl font-semibold text-brand">
                  {formatRM(price.total)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1f8f4e] px-5 text-sm font-medium text-white shadow-sm transition hover:bg-[#187540] active:scale-[0.98]"
                >
                  <span>{b.sendWhatsapp}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadPreview}
                  className="btn flex-1 text-sm"
                >
                  {b.downloadPng}
                </button>
              )}
              <button
                type="button"
                onClick={handleCopySummary}
                className="btn-secondary text-sm"
              >
                {copiedSummary ? t.common.copied : b.copySpec}
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-faint">{b.prototypeNote}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
