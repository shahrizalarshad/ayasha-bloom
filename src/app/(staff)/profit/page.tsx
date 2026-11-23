import Link from "next/link";
import { StatusDot } from "@/components/StatusBadge";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  PROFIT_STATUSES,
  formatDate,
  formatMonth,
  formatRM,
  marginPercent,
  monthRange,
  parseMonth,
  todayMY,
  type OrderSummary,
} from "@/lib/orders";

export const dynamic = "force-dynamic";

type MonthRow = {
  month: string;
  orders: number;
  revenue: number;
  materials_cost: number;
  extra_cost: number;
  profit: number;
  cost_missing: number;
};

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

function Stat({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "good" | "bad" }) {
  const color = tone === "good" ? "text-sage" : tone === "bad" ? "text-red-700" : "text-ink";
  return (
    <div className="px-4 py-3.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 text-lg font-semibold sm:text-xl ${color}`}>{value}</div>
    </div>
  );
}

export default async function ProfitPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const [supabase, { lang, t }] = await Promise.all([createClient(), getT()]);
  const pf = t.profit;
  const thisMonth = todayMY().slice(0, 7);
  const month = parseMonth(sp.month) ?? thisMonth;
  const { from, to } = monthRange(month);

  const [{ data: monthData, error: monthErr }, { data: orderData }] = await Promise.all([
    supabase.from("monthly_profit").select("*").order("month", { ascending: false }).limit(24),
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", PROFIT_STATUSES)
      .gte("due_date", from)
      .lt("due_date", to)
      .order("due_date")
      .limit(500),
  ]);

  if (monthErr) {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-[32px] leading-none font-semibold">{pf.title}</h1>
        <p role="alert" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          {pf.notReady}
        </p>
      </div>
    );
  }

  const months = (monthData ?? []) as MonthRow[];
  const orders = (orderData ?? []) as OrderSummary[];
  const sum = (k: "total" | "total_cost" | "profit") => orders.reduce((a, o) => a + Number(o[k] ?? 0), 0);
  const revenue = sum("total");
  const cost = sum("total_cost");
  const profit = sum("profit");
  const missing = orders.filter((o) => o.cost_missing).length;
  const margin = marginPercent(profit, revenue);
  const thisYear = thisMonth.slice(0, 4);
  const shortDate = (d: string) => formatDate(d, lang).replace(` ${thisYear}`, "");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[32px] leading-none font-semibold">{pf.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{pf.intro}</p>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/profit?month=${shiftMonth(month, -1)}`}
            className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink"
            aria-label={pf.prevMonth}
          >
            ←
          </Link>
          <h2 className="text-center text-lg font-semibold">
            {formatMonth(month, lang)}
            {month === thisMonth && <span className="ml-2 text-xs font-medium text-faint">{pf.thisMonth}</span>}
          </h2>
          <Link
            href={`/profit?month=${shiftMonth(month, 1)}`}
            className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink"
            aria-label={pf.nextMonth}
          >
            →
          </Link>
        </div>

        <div className="grid grid-cols-2 divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface sm:grid-cols-4 sm:divide-x">
          <Stat label={pf.orders} value={String(orders.length)} />
          <Stat label={pf.revenue} value={formatRM(revenue)} />
          <Stat label={pf.totalCost} value={formatRM(cost)} />
          <Stat
            label={margin !== null ? `${pf.profit} · ${pf.marginOf(margin)}` : pf.profit}
            value={formatRM(profit)}
            tone={profit < 0 ? "bad" : orders.length > 0 ? "good" : "default"}
          />
        </div>

        {missing > 0 && (
          <p className="rounded-xl border border-terracotta/25 bg-terracotta-soft px-3.5 py-2.5 text-sm text-terracotta">
            {pf.missingCount(missing)}
          </p>
        )}

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
            {pf.noOrdersMonth}
          </div>
        ) : (
          <ul className="divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-3 transition hover:bg-canvas active:bg-line-soft"
                >
                  <StatusDot status={o.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{o.customer_name}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {shortDate(o.due_date)} · {o.order_no} · {o.design}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={`block text-[15px] font-semibold ${Number(o.profit) < 0 ? "text-red-700" : "text-sage"}`}
                    >
                      {formatRM(o.profit)}
                    </span>
                    <span className="block text-xs text-muted">
                      {formatRM(o.total)} − {formatRM(o.total_cost)}
                    </span>
                    {o.cost_missing && (
                      <span className="block text-xs font-medium text-terracotta">{pf.missingTag}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="section-title">{pf.allMonths}</h2>
        {months.length === 0 ? (
          <p className="text-sm text-muted">{pf.noData}</p>
        ) : (
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-line-soft text-left text-xs text-muted">
                <th className="py-2 pr-3 font-medium">{pf.month}</th>
                <th className="py-2 pr-3 text-right font-medium">{pf.orders}</th>
                <th className="py-2 pr-3 text-right font-medium">{pf.revenue}</th>
                <th className="py-2 pr-3 text-right font-medium">{pf.materials}</th>
                <th className="py-2 pr-3 text-right font-medium">{pf.extra}</th>
                <th className="py-2 text-right font-medium">{pf.profit}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {months.map((m) => {
                const key = m.month.slice(0, 7);
                const mm = marginPercent(m.profit, m.revenue);
                return (
                  <tr key={key} className={key === month ? "bg-brand-soft/40" : ""}>
                    <td className="py-2.5 pr-3">
                      <Link href={`/profit?month=${key}`} className="font-medium text-brand hover:underline">
                        {formatMonth(key, lang)}
                      </Link>
                      {m.cost_missing > 0 && (
                        <span className="ml-1.5 text-xs text-terracotta" title={pf.missingCount(m.cost_missing)}>
                          ({m.cost_missing} {pf.missingTag.toLowerCase()})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right">{m.orders}</td>
                    <td className="py-2.5 pr-3 text-right">{formatRM(m.revenue)}</td>
                    <td className="py-2.5 pr-3 text-right">{formatRM(m.materials_cost)}</td>
                    <td className="py-2.5 pr-3 text-right">{formatRM(m.extra_cost)}</td>
                    <td
                      className={`py-2.5 text-right font-semibold ${Number(m.profit) < 0 ? "text-red-700" : "text-sage"}`}
                    >
                      {formatRM(m.profit)}
                      {mm !== null && <span className="block text-xs font-normal text-muted">{mm}%</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
