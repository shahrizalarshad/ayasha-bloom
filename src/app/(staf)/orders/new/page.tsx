import { OrderForm } from "@/components/OrderForm";
import { publicImageUrl } from "@/lib/catalog";
import { getT } from "@/lib/i18n/server";
import { todayMY } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";
import { createOrder } from "../actions";

export default async function NewOrderPage() {
  const [{ t }, supabase] = await Promise.all([getT(), createClient()]);
  const [{ data: productData }, { data: customerData }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, price, image_path")
      .eq("active", true)
      .order("sort")
      .order("name"),
    supabase
      .from("customers")
      .select("id, name, phone, address")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const products = (productData ?? []).map((p) => ({
    id: String(p.id),
    name: String(p.name),
    price: Number(p.price),
    imageUrl: publicImageUrl(p.image_path as string | null),
  }));

  const customers = (customerData ?? []).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    phone: String(c.phone),
    address: (c.address as string | null) ?? null,
  }));

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="font-serif text-[32px] leading-none font-semibold">{t.orderForm.newTitle}</h1>
      <OrderForm
        action={createOrder}
        defaultDate={todayMY()}
        submitLabel={t.orderForm.save}
        products={products}
        customers={customers}
      />
    </div>
  );
}
