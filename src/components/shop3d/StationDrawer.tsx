"use client";

import Link from "next/link";
import { NEXT_STATUS, STATUS_COLORS, type OrderStatus } from "@/lib/orders";
import { filterOrdersForStation, type ShopOrderCard, type ShopStationId } from "@/lib/shop3d";
import { useT } from "@/lib/i18n/client";

type Props = {
  target: ShopStationId | "shah" | "aisyah" | null;
  orders: ShopOrderCard[];
  advancingId: string | null;
  actionFeedback: { ok?: string; error?: string } | null;
  onAdvanceOrder: (order: ShopOrderCard, nextStatus: OrderStatus) => Promise<void>;
  onClose: () => void;
};

const STATION_META: Record<
  ShopStationId | "shah" | "aisyah",
  { title: string; subtitle: string; stationFilter: ShopStationId; badge: string }
> = {
  counter: {
    title: "COUNTER",
    subtitle: "Inquiries, quotations, payments & customer pickups",
    stationFilter: "counter",
    badge: "Aisyah",
  },
  stock: {
    title: "KIT STOCK",
    subtitle: "Confirmed orders waiting for brick kit picking",
    stationFilter: "stock",
    badge: "Shah",
  },
  assembly: {
    title: "ASSEMBLY",
    subtitle: "Brick flower construction station",
    stationFilter: "assembly",
    badge: "Shah",
  },
  wrapping: {
    title: "WRAPPING",
    subtitle: "Bouquet wrapping, ribbon & greeting cards",
    stationFilter: "wrapping",
    badge: "Aisyah",
  },
  ready: {
    title: "READY SHELF",
    subtitle: "Finished orders waiting for pickup or delivery rider",
    stationFilter: "ready",
    badge: "Aisyah & Shah",
  },
  board: {
    title: "ORDER BOARD",
    subtitle: "All active workshop orders synced live from Supabase",
    stationFilter: "board",
    badge: "Live",
  },
  shah: {
    title: "Shah",
    subtitle: "Kit Stock · Brick Assembly · Rider Handovers",
    stationFilter: "assembly",
    badge: "Maker",
  },
  aisyah: {
    title: "Aisyah",
    subtitle: "Counter · Payments · Wrapping & Pickup Handovers",
    stationFilter: "wrapping",
    badge: "Boutique",
  },
};

export function StationDrawer({
  target,
  orders,
  advancingId,
  actionFeedback,
  onAdvanceOrder,
  onClose,
}: Props) {
  const { t } = useT();
  if (!target) return null;

  const meta = STATION_META[target];
  const filtered = filterOrdersForStation(orders, meta.stationFilter);

  return (
    <aside
      aria-label={meta.title}
      className="pointer-events-auto flex max-h-[calc(100%-7.5rem)] w-[340px] max-w-[90vw] flex-col overflow-hidden rounded-2xl border border-white/50 bg-[#fbf8f4]/92 shadow-[0_24px_60px_-20px_rgba(31,18,26,0.45)] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-line/80 bg-gradient-to-r from-brand/8 to-transparent px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-xl font-semibold tracking-wide text-brand">{meta.title}</h2>
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold tracking-wider text-brand uppercase">
              {meta.badge}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">{meta.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.cancel}
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-line-soft hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Feedback Banner */}
      {actionFeedback?.error && (
        <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {actionFeedback.error}
        </div>
      )}
      {actionFeedback?.ok && (
        <div
          role="status"
          aria-live="polite"
          className="mx-4 mt-3 rounded-xl border border-sage/30 bg-sage-soft px-3 py-2 text-xs font-medium text-sage"
        >
          {actionFeedback.ok}
        </div>
      )}

      {/* Order list */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-surface/60 px-4 py-8 text-center">
            <p className="text-sm font-medium text-ink">{t.shop3d.stationEmpty}</p>
            <p className="mt-1 text-xs text-faint">{t.shop3d.stationEmptyHint}</p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {filtered.map((ord) => {
              const nextStatus = NEXT_STATUS[ord.status];
              const tone = STATUS_COLORS[ord.status];
              const busy = advancingId === ord.id;
              return (
                <li
                  key={ord.id}
                  className={`rounded-xl border p-3 transition ${
                    ord.urgency === "overdue"
                      ? "border-red-300 bg-red-50/80"
                      : ord.urgency === "today" || ord.urgency === "tomorrow"
                        ? "border-amber-300/80 bg-amber-50/50"
                        : "border-line bg-surface/90"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-ink">{ord.orderNo}</span>
                      <span className="text-xs font-medium text-muted">· {ord.firstName}</span>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone.pill}`}>
                      {t.statusShort[ord.status]}
                    </span>
                  </div>

                  <p className="mt-1 text-xs font-medium text-ink/90">{ord.design}</p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        ord.urgency === "overdue"
                          ? "bg-red-600 text-white"
                          : ord.urgency === "today"
                            ? "bg-amber-500/20 text-amber-900"
                            : "bg-line-soft text-muted"
                      }`}
                    >
                      {ord.dueLabel}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        ord.fulfilment === "pickup"
                          ? "bg-brand-soft text-brand"
                          : ord.fulfilment === "kurier"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {ord.fulfilment === "pickup"
                        ? "PICKUP"
                        : ord.fulfilment === "kurier"
                          ? "COURIER"
                          : "DELIVERY"}
                    </span>
                    {ord.isPaid ? (
                      <span className="rounded-full bg-sage-soft px-2 py-0.5 text-sage">PAID</span>
                    ) : ord.hasDeposit ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">DEPOSIT</span>
                    ) : null}
                  </div>

                  {ord.cardPreview && (
                    <p className="mt-2 rounded-lg border border-brand/15 bg-brand-soft/30 px-2.5 py-1.5 font-serif text-xs italic text-ink/80">
                      “{ord.cardPreview}”
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line-soft pt-2">
                    <Link
                      href={`/orders/${ord.id}`}
                      className="text-[11px] font-medium text-muted transition hover:text-brand"
                    >
                      {t.shop3d.openOrder} ↗
                    </Link>
                    {nextStatus && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAdvanceOrder(ord, nextStatus)}
                        className="cursor-pointer rounded-lg bg-brand px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-brand-dark active:scale-[0.98] disabled:opacity-50"
                      >
                        {busy ? t.common.saving : `${t.shop3d.advanceTo} ${t.statusShort[nextStatus]}`}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer note */}
      <div className="border-t border-line-soft bg-canvas/70 px-4 py-2 text-[11px] text-faint">
        {t.shop3d.privacyNote}
      </div>
    </aside>
  );
}
