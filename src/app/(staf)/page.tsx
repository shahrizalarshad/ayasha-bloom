import Link from "next/link";
import { OrderTable } from "@/components/OrderTable";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_STATUSES, formatDate, formatRM, todayMY, type OrderSummary } from "@/lib/orders";

export const dynamic = "force-dynamic";

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const HARI = ["Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu"];

const TABS = [
  { key: "hari", label: "Hari ini" },
  { key: "minggu", label: "7 hari" },
  { key: "lewat", label: "Lewat" },
  { key: "pending", label: "Belum confirm" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

type SearchParams = Promise<{ tab?: string }>;

export default async function TodayPage({ searchParams }: { searchParams: SearchParams }) {
  const { tab: rawTab } = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : "hari";

  const today = todayMY();
  const weekEnd = addDays(today, 7);
  const supabase = await createClient();

  const [{ data, error }, { data: unpaidData }] = await Promise.all([
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", ACTIVE_STATUSES)
      .lte("due_date", weekEnd)
      .order("due_date"),
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", ["confirmed", "assembly", "siap", "dihantar", "selesai"])
      .gt("balance", 0)
      .order("due_date"),
  ]);

  const active = (data ?? []) as OrderSummary[];
  const overdue = active.filter((o) => o.due_date < today);
  const dueToday = active.filter((o) => o.due_date === today);
  const upcoming = active.filter((o) => o.due_date > today);
  const pending = active.filter((o) => o.status === "inquiry" || o.status === "quotation");
  const unpaid = (unpaidData ?? []) as OrderSummary[];
  const unpaidTotal = unpaid.reduce((sum, o) => sum + Number(o.balance), 0);

  const lists: Record<TabKey, { orders: OrderSummary[]; empty: string; showDate: boolean }> = {
    hari: { orders: dueToday, empty: "Tiada order untuk hari ini.", showDate: false },
    minggu: { orders: upcoming, empty: "Tiada order dalam 7 hari akan datang.", showDate: true },
    lewat: { orders: overdue, empty: "Tiada order lewat. Bagus!", showDate: true },
    pending: { orders: pending, empty: "Semua order sudah confirm.", showDate: true },
  };
  const counts: Record<TabKey, number> = {
    hari: dueToday.length,
    minggu: upcoming.length,
    lewat: overdue.length,
    pending: pending.length,
  };
  const current = lists[tab];
  const dayName = HARI[new Date(`${today}T00:00:00Z`).getUTCDay()];

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-5">
        <div>
          <p className="eyebrow">{dayName}</p>
          <h1 className="mt-1 font-serif text-[32px] leading-none font-semibold lg:text-[40px]">{formatDate(today)}</h1>
          {error && <p className="mt-2 text-sm text-red-700">Gagal baca order: {error.message}</p>}
        </div>

        <div className="grid grid-cols-3 divide-x divide-line-soft rounded-2xl border border-line bg-surface lg:hidden">
          <Kpi label="Hari ini" value={dueToday.length} />
          <Kpi label="Lewat" value={overdue.length} alert={overdue.length > 0} />
          <Kpi label="Baki belum bayar" value={formatRM(unpaidTotal)} small />
        </div>

        <div>
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" aria-label="Tapis order">
            {TABS.map((t) => {
              const on = t.key === tab;
              return (
                <Link
                  key={t.key}
                  href={t.key === "hari" ? "/" : `/?tab=${t.key}`}
                  className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
                    on ? "border-brand bg-brand text-white" : "border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {t.label}
                  <span className={`text-xs ${on ? "text-white/75" : "text-faint"}`}>{counts[t.key]}</span>
                </Link>
              );
            })}
          </nav>
          <div className="mt-3">
            <OrderTable orders={current.orders} empty={current.empty} showDate={current.showDate} />
          </div>
        </div>

        <p className="text-center text-sm lg:text-left">
          <Link href="/orders" className="font-medium text-brand">
            Lihat semua order →
          </Link>
        </p>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-10">
        <div className="hidden grid-cols-2 gap-3 lg:grid">
          <KpiCard label="Perlu siap hari ini" value={dueToday.length} />
          <KpiCard label="Lewat" value={overdue.length} alert={overdue.length > 0} />
          <KpiCard label="7 hari akan datang" value={upcoming.length} />
          <KpiCard label="Belum confirm" value={pending.length} />
          <div className="col-span-2 rounded-2xl bg-brand px-5 py-4 text-white">
            <div className="text-xs text-white/75">Baki belum dibayar</div>
            <div className="mt-1 text-2xl font-semibold">{formatRM(unpaidTotal)}</div>
            <div className="text-xs text-white/75">{unpaid.length} order</div>
          </div>
        </div>

        {unpaid.length > 0 && (
          <section>
            <h2 className="section-title">Baki belum dibayar</h2>
            <OrderTable orders={unpaid} empty="" compact />
          </section>
        )}
      </aside>
    </div>
  );
}

function KpiCard({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3.5">
      <div className={`text-2xl font-semibold ${alert ? "text-red-600" : "text-ink"}`}>{value}</div>
      <div className="mt-0.5 text-xs text-muted">{label}</div>
    </div>
  );
}

function Kpi({ label, value, alert, small }: { label: string; value: string | number; alert?: boolean; small?: boolean }) {
  return (
    <div className="px-3 py-3.5 text-center sm:py-4">
      <div
        className={`font-semibold ${small ? "text-[17px] leading-7 sm:text-xl" : "text-2xl leading-7"} ${
          alert ? "text-red-600" : "text-ink"
        }`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-xs text-muted">{label}</div>
    </div>
  );
}
