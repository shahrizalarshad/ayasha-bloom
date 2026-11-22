"use client";

import Link from "next/link";
import { useState } from "react";
import { advanceOrderStatus } from "@/app/(staff)/orders/actions";
import { useT } from "@/lib/i18n/client";
import {
  NEXT_STATUS,
  STATUS_COLORS,
  defaultWhatsAppKind,
  formatDate,
  formatRM,
  smartWhatsAppMessage,
  whatsAppLink,
  type OrderStatus,
  type OrderSummary,
  type WhatsAppShopInfo,
} from "@/lib/orders";
import { InlineActionForm } from "./InlineActionForm";
import { SubmitButton } from "./SubmitButton";

type Props = {
  orders: OrderSummary[];
  boardOrders: OrderSummary[];
  empty: string;
  showDate: boolean;
  today: string;
  shop: WhatsAppShopInfo;
};

function owes(o: OrderSummary) {
  return Number(o.balance) > 0 && !["inquiry", "quotation", "batal"].includes(o.status);
}

function waButtonLabel(status: OrderStatus, tt: ReturnType<typeof useT>["t"]["today"]) {
  const kind = defaultWhatsAppKind(status);
  if (kind === "quote") return tt.waQuote;
  if (kind === "ready") return tt.waReady;
  if (kind === "tracking") return tt.waTracking;
  return tt.waUpdate;
}

/**
 * Kokpit Bengkel Staf:
 * - Paparan "Today queue": kad kerja pantas dengan spesifikasi custom/kad terus dipapar,
 *   butang WhatsApp kontekstual, dan butang 1-klik ke status seterusnya.
 * - Paparan "Production board" (Kanban 4 lajur): pandangan helikopter aliran bengkel.
 */
export function WorkshopCockpit({ orders, boardOrders, empty, showDate, today, shop }: Props) {
  const { lang, t } = useT();
  const tt = t.today;
  const [mode, setMode] = useState<"queue" | "board">("queue");
  const thisYear = today.slice(0, 4);
  const shortDate = (d: string) => formatDate(d, lang).replace(` ${thisYear}`, "");

  const columns = [
    {
      key: "inquiry",
      title: tt.boardColInquiry,
      items: boardOrders.filter((o) => o.status === "inquiry" || o.status === "quotation"),
    },
    {
      key: "build",
      title: tt.boardColBuild,
      items: boardOrders.filter((o) => o.status === "confirmed" || o.status === "assembly"),
    },
    {
      key: "ready",
      title: tt.boardColReady,
      items: boardOrders.filter((o) => o.status === "siap"),
    },
    {
      key: "out",
      title: tt.boardColOut,
      items: boardOrders.filter((o) => o.status === "dihantar"),
    },
  ];

  return (
    <div className="space-y-3">
      {/* View Mode Switcher */}
      <div className="flex justify-end">
        <div
          role="tablist"
          aria-label="Workshop view"
          className="inline-flex rounded-xl border border-line bg-surface p-0.5 text-xs font-semibold"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "queue"}
            onClick={() => setMode("queue")}
            className={`min-h-9 cursor-pointer rounded-lg px-3 transition ${
              mode === "queue" ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            {tt.viewQueue}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "board"}
            onClick={() => setMode("board")}
            className={`min-h-9 cursor-pointer rounded-lg px-3 transition ${
              mode === "board" ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            {tt.viewBoard}
          </button>
        </div>
      </div>

      {/* MODE A: ACTIONABLE QUEUE */}
      {mode === "queue" ? (
        orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
            {empty}
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((o) => {
              const next = NEXT_STATUS[o.status];
              const c = STATUS_COLORS[o.status];
              const isOverdue = o.due_date < today && !["dihantar", "selesai", "batal"].includes(o.status);
              const kind = defaultWhatsAppKind(o.status);
              const waHref = whatsAppLink(o.customer_phone, smartWhatsAppMessage(o, kind, lang, shop));
              const hasSpec = Boolean(o.details || o.card_message);

              return (
                <li key={o.id} className="rounded-2xl border border-line bg-surface p-4 transition hover:border-brand/30">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      {/* Header line */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-muted">{o.order_no}</span>
                        <Link
                          href={`/orders/${o.id}`}
                          className="text-[15px] font-semibold text-ink hover:text-brand hover:underline"
                        >
                          {o.customer_name}
                        </Link>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${c.pill}`}
                        >
                          <span className={`size-1.5 rounded-full ${c.dot}`} aria-hidden="true" />
                          {t.statusShort[o.status]}
                        </span>
                        {owes(o) ? (
                          <span className="text-xs font-semibold text-brand">{t.orders.owes(formatRM(o.balance))}</span>
                        ) : Number(o.balance) <= 0 && o.status !== "batal" ? (
                          <span className="text-xs font-semibold text-sage">{tt.paidFull}</span>
                        ) : null}
                      </div>

                      {/* Design + Date + Fulfilment + Total */}
                      <div className="text-sm text-muted">
                        <span className="font-medium text-ink">{o.design}</span>
                        {(showDate || isOverdue) && (
                          <>
                            {" · "}
                            <span className={isOverdue ? "font-semibold text-red-700" : ""}>{shortDate(o.due_date)}</span>
                          </>
                        )}
                        {" · "}
                        <span>{t.fulfilment[o.fulfilment]}</span>
                        {" · "}
                        <span className="font-semibold text-ink">{formatRM(o.total)}</span>
                      </div>

                      {/* Inline Workshop Spec Box */}
                      {hasSpec && (
                        <div className="space-y-1 rounded-xl border border-line-soft bg-canvas px-3 py-2 text-xs text-muted">
                          {o.details && <div className="whitespace-pre-line">{o.details}</div>}
                          {o.card_message && (
                            <div className="italic text-ink">
                              <span className="not-italic font-medium text-muted">{tt.cardMsgLabel}: </span>“{o.card_message}”
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Inline 1-Tap Actions */}
                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center justify-center rounded-xl border border-[#1f8f4e]/30 bg-[#eef8f2] px-3 text-xs font-semibold text-[#156d3a] transition hover:bg-[#dff2e7]"
                      >
                        {waButtonLabel(o.status, tt)}
                      </a>
                      {next && (
                        <InlineActionForm action={advanceOrderStatus} compact hideOk>
                          <input type="hidden" name="order_id" value={o.id} />
                          <input type="hidden" name="status" value={next} />
                          <SubmitButton className="btn btn-sm text-xs">
                            → {t.statusShort[next]}
                          </SubmitButton>
                        </InlineActionForm>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        /* MODE B: 4-COLUMN PRODUCTION BOARD (KANBAN) */
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((col) => (
            <div key={col.key} className="space-y-2.5 rounded-2xl border border-line bg-surface/75 p-3">
              <div className="flex items-center justify-between px-0.5 text-xs font-semibold text-ink">
                <span>{col.title}</span>
                <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] text-muted">
                  {col.items.length}
                </span>
              </div>
              {col.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-xs text-faint">
                  {tt.boardEmpty}
                </div>
              ) : (
                <ul className="space-y-2">
                  {col.items.map((o) => {
                    const next = NEXT_STATUS[o.status];
                    const isOverdue = o.due_date < today && !["dihantar", "selesai", "batal"].includes(o.status);
                    return (
                      <li key={o.id} className="space-y-2 rounded-xl border border-line bg-surface p-3 text-xs shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/orders/${o.id}`} className="font-semibold text-ink hover:text-brand hover:underline">
                            {o.customer_name}
                          </Link>
                          <span className="shrink-0 text-[11px] text-faint">{o.order_no}</span>
                        </div>
                        <div className="font-medium text-ink">{o.design}</div>
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span className={isOverdue ? "font-semibold text-red-700" : ""}>{shortDate(o.due_date)}</span>
                          <span className={owes(o) ? "font-semibold text-brand" : "font-medium text-sage"}>
                            {owes(o) ? t.orders.owes(formatRM(o.balance)) : formatRM(o.total)}
                          </span>
                        </div>
                        {next && (
                          <InlineActionForm action={advanceOrderStatus} compact hideOk>
                            <input type="hidden" name="order_id" value={o.id} />
                            <input type="hidden" name="status" value={next} />
                            <SubmitButton className="flex min-h-9 w-full cursor-pointer items-center justify-center rounded-lg bg-brand-soft px-2.5 text-[11px] font-semibold text-brand transition hover:bg-brand hover:text-white disabled:opacity-50">
                              → {t.statusShort[next]}
                            </SubmitButton>
                          </InlineActionForm>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
