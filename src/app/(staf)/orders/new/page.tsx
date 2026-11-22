import { OrderForm } from "@/components/OrderForm";
import { getT } from "@/lib/i18n/server";
import { todayMY } from "@/lib/orders";
import { createOrder } from "../actions";

export default async function NewOrderPage() {
  const { t } = await getT();
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="font-serif text-[32px] leading-none font-semibold">{t.orderForm.newTitle}</h1>
      <OrderForm action={createOrder} defaultDate={todayMY()} submitLabel={t.orderForm.save} />
    </div>
  );
}
