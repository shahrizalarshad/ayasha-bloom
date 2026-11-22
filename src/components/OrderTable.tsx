import Link from "next/link";
import { formatDate, formatRM, type OrderSummary } from "@/lib/orders";
import { StatusBadge } from "./StatusBadge";

export function OrderTable({ orders, empty }: { orders: OrderSummary[]; empty: string }) {
  if (orders.length === 0) {
    return <p className="py-4 text-sm text-slate-500">{empty}</p>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            href={`/orders/${o.id}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-rose-50/60 sm:flex-nowrap"
          >
            <span className="w-20 shrink-0 font-mono text-xs text-slate-500">{o.order_no}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{o.customer_name}</span>
              <span className="block truncate text-sm text-slate-500">{o.design}</span>
            </span>
            <span className="w-24 shrink-0 text-sm text-slate-600">{formatDate(o.due_date)}</span>
            <span className="w-28 shrink-0 text-right text-sm">
              {formatRM(o.total)}
              {Number(o.balance) > 0 && o.status !== "batal" && (
                <span className="block text-xs text-amber-700">baki {formatRM(o.balance)}</span>
              )}
            </span>
            <span className="w-36 shrink-0 text-right">
              <StatusBadge status={o.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
