import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderForm } from "@/components/OrderForm";
import { createClient } from "@/lib/supabase/server";
import { todayMY, type OrderSummary } from "@/lib/orders";
import { updateOrder } from "../../actions";

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("order_summaries").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const order = data as OrderSummary;

  return (
    <div className="max-w-3xl space-y-4">
      <Link href={`/orders/${id}`} className="inline-block text-sm font-medium text-muted hover:text-ink">
        ← Kembali ke {order.order_no}
      </Link>
      <h1 className="font-serif text-[28px] leading-none font-semibold">Edit order {order.order_no}</h1>
      <OrderForm
        action={updateOrder.bind(null, id)}
        order={order}
        defaultDate={todayMY()}
        submitLabel="Simpan perubahan"
      />
    </div>
  );
}
