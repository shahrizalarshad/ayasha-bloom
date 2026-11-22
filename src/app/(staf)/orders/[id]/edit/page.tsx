import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderForm } from "@/components/OrderForm";
import { publicImageUrl } from "@/lib/catalog";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { todayMY, type OrderSummary } from "@/lib/orders";
import { updateOrder } from "../../actions";

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [supabase, { t }] = await Promise.all([createClient(), getT()]);
  const [{ data }, { data: productData }] = await Promise.all([
    supabase.from("order_summaries").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("products")
      .select("id, name, price, image_path")
      .eq("active", true)
      .order("sort")
      .order("name"),
  ]);
  if (!data) notFound();
  const order = data as OrderSummary;
  const products = (productData ?? []).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    price: Number(p.price),
    imageUrl: publicImageUrl(p.image_path as string | null),
  }));

  return (
    <div className="max-w-3xl space-y-4">
      <Link href={`/orders/${id}`} className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink">
        {t.orderForm.backTo(order.order_no)}
      </Link>
      <h1 className="font-serif text-[28px] leading-none font-semibold">{t.orderForm.editTitle(order.order_no)}</h1>
      <OrderForm
        action={updateOrder.bind(null, id)}
        order={order}
        defaultDate={todayMY()}
        submitLabel={t.orderForm.saveChanges}
        products={products}
      />
    </div>
  );
}
