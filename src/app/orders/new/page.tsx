import { OrderForm } from "@/components/OrderForm";
import { todayMY } from "@/lib/orders";
import { createOrder } from "../actions";

export default function NewOrderPage() {
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="font-serif text-[32px] leading-none font-semibold">Order baru</h1>
      <OrderForm action={createOrder} defaultDate={todayMY()} submitLabel="Simpan order" />
    </div>
  );
}
