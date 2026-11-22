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

export default async function TodayPage() {
  const today = todayMY();
  const weekEnd = addDays(today, 7);
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("order_summaries")
    .select("*")
    .in("status", ACTIVE_STATUSES)
    .lte("due_date", weekEnd)
    .order("due_date");

  const { data: unpaidData } = await supabase
    .from("order_summaries")
    .select("*")
    .in("status", ["confirmed", "assembly", "siap", "dihantar", "selesai"])
    .gt("balance", 0)
    .order("due_date");

  const active = (data ?? []) as OrderSummary[];
  const overdue = active.filter((o) => o.due_date < today);
  const dueToday = active.filter((o) => o.due_date === today);
  const upcoming = active.filter((o) => o.due_date > today);
  const unpaid = (unpaidData ?? []) as OrderSummary[];
  const unpaidTotal = unpaid.reduce((sum, o) => sum + Number(o.balance), 0);
  const notConfirmed = active.filter((o) => o.status === "inquiry" || o.status === "quotation");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Hari ini, {formatDate(today)}</h1>
        {error && <p className="mt-2 text-sm text-rose-700">Gagal baca order: {error.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Perlu siap hari ini" value={dueToday.length} tone="rose" />
        <Stat label="Lewat" value={overdue.length} tone={overdue.length > 0 ? "red" : "slate"} />
        <Stat label="7 hari akan datang" value={upcoming.length} tone="slate" />
        <Stat label="Baki belum bayar" value={formatRM(unpaidTotal)} tone="amber" />
      </div>

      {overdue.length > 0 && (
        <section className="card border-red-200">
          <h2 className="font-semibold text-red-700">Lewat tarikh</h2>
          <OrderTable orders={overdue} empty="" />
        </section>
      )}

      <section className="card">
        <h2 className="font-semibold">Perlu siap / hantar hari ini</h2>
        <OrderTable orders={dueToday} empty="Tiada order untuk hari ini." />
      </section>

      <section className="card">
        <h2 className="font-semibold">7 hari akan datang</h2>
        <OrderTable orders={upcoming} empty="Tiada order dalam 7 hari akan datang." />
      </section>

      {notConfirmed.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Belum confirm (tunggu deposit)</h2>
          <OrderTable orders={notConfirmed} empty="" />
        </section>
      )}

      <section className="card">
        <h2 className="font-semibold">Baki belum dibayar</h2>
        <OrderTable orders={unpaid} empty="Semua bayaran sudah lunas." />
      </section>

      <p className="text-center text-sm text-slate-500">
        <Link href="/orders" className="underline">
          Lihat semua order
        </Link>
      </p>
    </div>
  );
}

const TONES = {
  rose: "border-rose-200 bg-rose-50 text-rose-800",
  red: "border-red-300 bg-red-50 text-red-800",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  slate: "border-slate-200 bg-white text-slate-800",
};

function Stat({ label, value, tone }: { label: string; value: string | number; tone: keyof typeof TONES }) {
  return (
    <div className={`rounded-lg border p-3 ${TONES[tone]}`}>
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-xs">{label}</div>
    </div>
  );
}
