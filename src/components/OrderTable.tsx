import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { STATUS_COLORS, formatDate, formatRM, todayMY, type OrderSummary } from "@/lib/orders";
import { ClickableRow } from "./ClickableRow";
import { StatusBadge, StatusDot } from "./StatusBadge";

type Props = { orders: OrderSummary[]; empty: string; showDate?: boolean; compact?: boolean };

function owes(o: OrderSummary) {
  return Number(o.balance) > 0 && !["inquiry", "quotation", "batal"].includes(o.status);
}

/**
 * Senarai order. Telefon: satu baris padat setiap order.
 * Desktop (lg): jadual penuh, kecuali `compact` (untuk panel sempit).
 */
export async function OrderTable({ orders, empty, showDate = true, compact = false }: Props) {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
        {empty}
      </div>
    );
  }
  const { lang, t } = await getT();
  const thisYear = todayMY().slice(0, 4);
  const shortDate = (d: string) => formatDate(d, lang).replace(` ${thisYear}`, "");

  return (
    <>
      <ul
        className={`divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface ${
          compact ? "" : "lg:hidden"
        }`}
      >
        {orders.map((o) => (
          <li key={o.id}>
            <Link
              href={`/orders/${o.id}`}
              className="flex min-h-16 items-center gap-3 px-4 py-3.5 transition hover:bg-canvas active:bg-line-soft"
            >
              <StatusDot status={o.status} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{o.customer_name}</span>
                <span className="block truncate text-[13px] text-muted">
                  {showDate && <>{shortDate(o.due_date)} · </>}
                  {o.order_no} · {o.design}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[15px] font-semibold">{formatRM(o.total)}</span>
                <span className={`block text-xs font-medium ${STATUS_COLORS[o.status].text}`}>
                  {t.statusShort[o.status]}
                </span>
                {owes(o) && (
                  <span className="block text-xs font-medium text-brand">{t.orders.owes(formatRM(o.balance))}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {!compact && (
        <div className="hidden overflow-hidden rounded-2xl border border-line bg-surface lg:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-canvas/60 text-xs font-medium text-muted">
              <tr>
                {showDate && <th className="px-5 py-3 font-medium">{t.orders.colDate}</th>}
                <th className="px-5 py-3 font-medium">{t.orders.colCustomer}</th>
                <th className="px-5 py-3 font-medium">{t.orders.colDesign}</th>
                <th className="px-5 py-3 font-medium">{t.orders.colStatus}</th>
                <th className="px-5 py-3 text-right font-medium">{t.orders.colTotal}</th>
                <th className="px-5 py-3 text-right font-medium">{t.orders.colBalance}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {orders.map((o) => (
                <ClickableRow key={o.id} href={`/orders/${o.id}`}>
                  {showDate && <td className="px-5 py-3.5 whitespace-nowrap text-muted">{shortDate(o.due_date)}</td>}
                  <td className="px-5 py-3.5">
                    <Link href={`/orders/${o.id}`} className="font-semibold text-ink hover:text-brand">
                      {o.customer_name}
                    </Link>
                    <div className="text-xs text-muted">{o.order_no}</div>
                  </td>
                  <td className="max-w-64 truncate px-5 py-3.5">{o.design}</td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={o.status} short />
                  </td>
                  <td className="px-5 py-3.5 text-right font-medium whitespace-nowrap">{formatRM(o.total)}</td>
                  <td
                    className={`px-5 py-3.5 text-right whitespace-nowrap ${
                      owes(o) ? "font-medium text-brand" : "text-faint"
                    }`}
                  >
                    {Number(o.balance) > 0 && o.status !== "batal" ? formatRM(o.balance) : "-"}
                  </td>
                </ClickableRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
