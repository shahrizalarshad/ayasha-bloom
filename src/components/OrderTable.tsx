import Link from "next/link";
import { STATUS_COLORS, STATUS_SHORT, formatDate, formatRM, todayMY, type OrderSummary } from "@/lib/orders";
import { StatusDot } from "./StatusBadge";

type Props = { orders: OrderSummary[]; empty: string; showDate?: boolean };

/** Senarai order padat: satu baris setiap order, sesuai untuk telefon. */
export function OrderTable({ orders, empty, showDate = true }: Props) {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
        {empty}
      </div>
    );
  }
  const thisYear = todayMY().slice(0, 4);
  return (
    <ul className="divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface">
      {orders.map((o) => {
        const owes = Number(o.balance) > 0 && !["inquiry", "quotation", "batal"].includes(o.status);
        return (
          <li key={o.id}>
            <Link
              href={`/orders/${o.id}`}
              className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-canvas active:bg-line-soft"
            >
              <StatusDot status={o.status} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{o.customer_name}</span>
                <span className="block truncate text-[13px] text-muted">
                  {showDate && <>{formatDate(o.due_date).replace(` ${thisYear}`, "")} · </>}
                  {o.order_no} · {o.design}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[15px] font-semibold">{formatRM(o.total)}</span>
                <span className={`block text-xs ${owes ? "font-medium text-brand" : STATUS_COLORS[o.status].text}`}>
                  {owes ? `baki ${formatRM(o.balance)}` : STATUS_SHORT[o.status]}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
