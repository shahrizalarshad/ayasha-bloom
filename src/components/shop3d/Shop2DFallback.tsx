"use client";

import { useState } from "react";
import Link from "next/link";
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from "@/components/StaffSidebarContext";
import { NEXT_STATUS, STATUS_COLORS, type OrderStatus } from "@/lib/orders";
import {
  filterOrdersForStation,
  type ShopOrderCard,
  type ShopState,
  type ShopStationId,
} from "@/lib/shop3d";
import { useT } from "@/lib/i18n/client";

type Props = {
  state: ShopState;
  onAdvanceOrder: (order: ShopOrderCard, nextStatus: OrderStatus) => Promise<void>;
  advancingId: string | null;
  onSwitch3D?: () => void;
  reason?: string | null;
  sidebarHidden?: boolean;
  onToggleSidebar?: () => void;
};

const STATION_IDS: ShopStationId[] = ["counter", "stock", "assembly", "wrapping", "ready", "board"];

export function Shop2DFallback({
  state,
  onAdvanceOrder,
  advancingId,
  onSwitch3D,
  reason,
  sidebarHidden = false,
  onToggleSidebar,
}: Props) {
  const { t } = useT();
  const s = t.shop3d;
  const [expanded, setExpanded] = useState<Partial<Record<ShopStationId, boolean>>>({});

  return (
    <div className="min-h-full bg-canvas px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-start gap-3">
            {onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                title={sidebarHidden ? t.nav.showSidebar : t.nav.hideSidebar}
                aria-label={sidebarHidden ? t.nav.showSidebar : t.nav.hideSidebar}
                aria-expanded={!sidebarHidden}
                className={`mt-1 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                  sidebarHidden
                    ? "border-brand/30 bg-brand text-white hover:bg-brand-dark"
                    : "border-line bg-surface text-muted hover:bg-canvas hover:text-brand"
                }`}
              >
                {sidebarHidden ? (
                  <>
                    <PanelLeftOpenIcon className="size-4" />
                    <span>{t.nav.sidebar}</span>
                  </>
                ) : (
                  <PanelLeftCloseIcon className="size-4" />
                )}
              </button>
            )}
            <div>
              <p className="eyebrow">{s.eyebrow}</p>
              <h1 className="font-serif text-3xl font-semibold text-brand">{s.title}</h1>
              {reason && <p className="mt-1 text-xs text-muted">{reason}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                state.isClosedToday
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-sage/30 bg-sage-soft text-sage"
              }`}
            >
              <span className={`size-2 rounded-full ${state.isClosedToday ? "bg-red-500" : "bg-sage"}`} />
              {state.isClosedToday ? s.closedToday : s.openToday}
            </span>
            {onSwitch3D && (
              <button type="button" onClick={onSwitch3D} className="btn-sm btn">
                {s.view3D}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {STATION_IDS.map((stId) => {
            const meta = s.stations[stId];
            const list = filterOrdersForStation(state.orders, stId);
            const isExpanded = !!expanded[stId];
            const shown = isExpanded ? list : list.slice(0, 6);
            const extraCount = list.length - shown.length;
            return (
              <section key={stId} className="card flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between border-b border-line-soft pb-2.5">
                  <div>
                    <h2 className="text-xs font-bold tracking-[0.14em] text-brand uppercase">{meta.title}</h2>
                    <p className="text-xs text-muted">{meta.badge}</p>
                  </div>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                    {list.length}
                  </span>
                </div>
                {list.length === 0 ? (
                  <p className="py-5 text-center text-xs text-faint">{s.stationEmpty}</p>
                ) : (
                  <>
                    <ul className="space-y-2">
                      {shown.map((ord) => {
                        const next = NEXT_STATUS[ord.status];
                        const tone = STATUS_COLORS[ord.status];
                        return (
                          <li
                            key={`${stId}-${ord.id}`}
                            className={`rounded-xl border p-3 text-xs ${
                              ord.urgency === "overdue"
                                ? "border-red-300 bg-red-50/70"
                                : "border-line-soft bg-canvas/70"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link href={`/orders/${ord.id}`} className="font-bold text-ink hover:text-brand">
                                {ord.orderNo} · {ord.firstName}
                              </Link>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${tone.pill}`}>
                                {t.statusShort[ord.status]}
                              </span>
                            </div>
                            <p className="mt-1 text-muted">{ord.design}</p>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-faint">
                                {ord.dueLabel} ·{" "}
                                {ord.fulfilment === "pickup"
                                  ? s.fulfilmentPickup
                                  : ord.fulfilment === "kurier"
                                    ? s.fulfilmentCourier
                                    : s.fulfilmentDelivery}
                              </span>
                              {next && (
                                <button
                                  type="button"
                                  disabled={advancingId === ord.id}
                                  onClick={() => onAdvanceOrder(ord, next)}
                                  className="cursor-pointer rounded-lg bg-brand px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-brand-dark disabled:opacity-50"
                                >
                                  {advancingId === ord.id ? t.common.saving : `→ ${t.statusShort[next]}`}
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    {list.length > 6 && (
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => ({ ...prev, [stId]: !prev[stId] }))}
                        className="cursor-pointer self-center rounded-lg px-2.5 py-1 text-xs font-medium text-brand transition hover:bg-brand-soft"
                      >
                        {isExpanded ? s.showLess : s.moreOrders(extraCount)}
                      </button>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
