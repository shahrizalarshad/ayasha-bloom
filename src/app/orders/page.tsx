import Link from "next/link";
import { OrderTable } from "@/components/OrderTable";
import { createClient } from "@/lib/supabase/server";
import { ORDER_STATUSES, STATUS_LABELS, isOrderStatus, type OrderSummary } from "@/lib/orders";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ status?: string; q?: string }>;

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const { status, q } = await searchParams;
  const supabase = await createClient();

  let query = supabase.from("order_summaries").select("*").order("due_date", { ascending: false }).limit(200);
  if (isOrderStatus(status)) query = query.eq("status", status);
  const term = q?.trim().replace(/[%,()]/g, "");
  if (term) {
    query = query.or(
      `customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%,order_no.ilike.%${term}%,design.ilike.%${term}%`,
    );
  }
  const { data, error } = await query;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Semua order</h1>
        <Link href="/orders/new" className="btn">
          + Order baru
        </Link>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Cari nama, telefon, no. order, design" className="input flex-1" />
        <select name="status" defaultValue={status ?? ""} className="input w-auto">
          <option value="">Semua status</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button className="btn-secondary">Tapis</button>
      </form>

      <div className="card">
        {error ? (
          <p className="text-sm text-rose-700">Gagal baca order: {error.message}</p>
        ) : (
          <OrderTable orders={(data ?? []) as OrderSummary[]} empty="Tiada order dijumpai." />
        )}
      </div>
    </div>
  );
}
