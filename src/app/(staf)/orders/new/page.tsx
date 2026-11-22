import { OrderForm } from "@/components/OrderForm";
import { getT } from "@/lib/i18n/server";
import { todayMY } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { createOrder } from "../actions";

export default async function NewOrderPage() {
  const [{ t }, supabase] = await Promise.all([getT(), createClient()]);
  const { data: productData } = await supabase
    .from("products")
    .select("id, name, price")
    .eq("active", true)
    .order("sort")
    .order("name");

  const products = (productData ?? []).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    price: Number(p.price),
  }));

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="font-serif text-[32px] leading-none font-semibold">{t.orderForm.newTitle}</h1>
      <OrderForm action={createOrder} defaultDate={todayMY()} submitLabel={t.orderForm.save} products={products} />
    </div>
  );
}
