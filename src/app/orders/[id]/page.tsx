import Link from "next/link";
import { notFound } from "next/navigation";
import { PaymentForm } from "@/components/PaymentForm";
import { StatusBadge } from "@/components/StatusBadge";
import { createClient } from "@/lib/supabase/server";
import {
  FULFILMENT_LABELS,
  ORDER_STATUSES,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  SOURCE_LABELS,
  STATUS_LABELS,
  formatDate,
  formatRM,
  orderWhatsAppMessage,
  todayMY,
  whatsAppLink,
  type OrderStatus,
  type OrderSummary,
  type PaymentKind,
  type PaymentMethod,
} from "@/lib/orders";
import { addNote, addPayment, changeStatus } from "../actions";

export const dynamic = "force-dynamic";

type Payment = {
  id: string;
  amount: number;
  kind: PaymentKind;
  method: PaymentMethod;
  paid_at: string;
  receipt_path: string | null;
  note: string | null;
};

type OrderEvent = { id: string; status: OrderStatus | null; note: string; created_at: string };

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  inquiry: "quotation",
  quotation: "confirmed",
  confirmed: "assembly",
  assembly: "siap",
  siap: "dihantar",
  dihantar: "selesai",
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2 py-1.5 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: orderData }, { data: paymentData }, { data: eventData }] = await Promise.all([
    supabase.from("order_summaries").select("*").eq("id", id).maybeSingle(),
    supabase.from("payments").select("*").eq("order_id", id).order("paid_at"),
    supabase.from("order_events").select("*").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  if (!orderData) notFound();

  const order = orderData as OrderSummary;
  const payments = (paymentData ?? []) as Payment[];
  const events = (eventData ?? []) as OrderEvent[];

  const receiptPaths = payments.map((p) => p.receipt_path).filter((p): p is string => !!p);
  const receiptUrls = new Map<string, string>();
  if (receiptPaths.length > 0) {
    const { data: signed } = await supabase.storage.from("resit").createSignedUrls(receiptPaths, 60 * 60);
    signed?.forEach((s) => {
      if (s.path && s.signedUrl) receiptUrls.set(s.path, s.signedUrl);
    });
  }

  const next = NEXT_STATUS[order.status];
  const waLink = whatsAppLink(order.customer_phone, orderWhatsAppMessage(order));
  const statusAction = changeStatus.bind(null, id);

  return (
    <div className="space-y-4">
      <Link href="/orders" className="text-sm text-slate-500 hover:text-slate-900">
        ← Semua order
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{order.order_no}</h1>
        <StatusBadge status={order.status} />
        <div className="ml-auto flex gap-2">
          <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn bg-emerald-600 hover:bg-emerald-700">
            Hantar ke WhatsApp
          </a>
          <Link href={`/orders/${id}/edit`} className="btn-secondary">
            Edit
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <section className="card">
            <h2 className="mb-2 font-semibold">Butiran order</h2>
            <dl className="divide-y divide-slate-100">
              <Row label="Pelanggan">
                {order.customer_name} ·{" "}
                <a href={`tel:+${order.customer_phone}`} className="text-rose-700">
                  +{order.customer_phone}
                </a>
              </Row>
              <Row label="Order dari">{SOURCE_LABELS[order.source]}</Row>
              <Row label="Design">{order.design}</Row>
              {order.details && <Row label="Butiran custom">{order.details}</Row>}
              {order.card_message && <Row label="Kad ucapan">{order.card_message}</Row>}
              <Row label="Tarikh perlu">{formatDate(order.due_date)}</Row>
              <Row label="Cara terima">{FULFILMENT_LABELS[order.fulfilment]}</Row>
              {order.delivery_address && <Row label="Alamat">{order.delivery_address}</Row>}
              {order.tracking_no && <Row label="No. tracking">{order.tracking_no}</Row>}
              {order.notes && <Row label="Nota dalaman">{order.notes}</Row>}
            </dl>
          </section>

          <section className="card">
            <h2 className="mb-2 font-semibold">Tukar status</h2>
            <div className="flex flex-wrap gap-2">
              {next && (
                <form action={statusAction}>
                  <input type="hidden" name="status" value={next} />
                  <button className="btn">Tanda: {STATUS_LABELS[next]}</button>
                </form>
              )}
              <details className="w-full">
                <summary className="cursor-pointer text-sm text-slate-600">Pilihan lain</summary>
                <form action={statusAction} className="mt-3 space-y-2">
                  <select name="status" defaultValue={order.status} className="input">
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  {order.fulfilment !== "pickup" && (
                    <input
                      name="tracking_no"
                      placeholder="No. tracking / rujukan Lalamove (pilihan)"
                      defaultValue={order.tracking_no ?? ""}
                      className="input"
                    />
                  )}
                  <input name="note" placeholder="Nota (pilihan)" className="input" />
                  <button className="btn-secondary">Simpan status</button>
                </form>
              </details>
            </div>
          </section>

          <section className="card">
            <h2 className="mb-2 font-semibold">Sejarah</h2>
            <form action={addNote.bind(null, id)} className="mb-3 flex gap-2">
              <input name="note" placeholder="Tambah nota" className="input" required />
              <button className="btn-secondary">Tambah</button>
            </form>
            <ul className="space-y-2 text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-36 shrink-0 text-slate-500">
                    {new Date(e.created_at).toLocaleString("ms-MY", {
                      timeZone: "Asia/Kuala_Lumpur",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  <span>{e.note}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-4">
          <section className="card">
            <h2 className="mb-2 font-semibold">Bayaran</h2>
            <dl className="text-sm">
              <div className="flex justify-between py-1">
                <dt className="text-slate-500">Harga bouquet</dt>
                <dd>{formatRM(order.item_price)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-slate-500">Caj hantar</dt>
                <dd>{formatRM(order.delivery_fee)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 py-1 font-semibold">
                <dt>Jumlah</dt>
                <dd>{formatRM(order.total)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-slate-500">Sudah dibayar</dt>
                <dd>{formatRM(order.paid)}</dd>
              </div>
              <div
                className={`flex justify-between py-1 font-semibold ${Number(order.balance) > 0 ? "text-amber-700" : "text-emerald-700"}`}
              >
                <dt>Baki</dt>
                <dd>{Number(order.balance) > 0 ? formatRM(order.balance) : "Lunas"}</dd>
              </div>
            </dl>

            {payments.length > 0 && (
              <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id}>
                    <div className="flex justify-between">
                      <span>
                        {PAYMENT_KIND_LABELS[p.kind]} · {formatDate(p.paid_at)}
                      </span>
                      <span className="font-medium">{formatRM(p.amount)}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {PAYMENT_METHOD_LABELS[p.method]}
                      {p.note && ` · ${p.note}`}
                      {p.receipt_path && receiptUrls.get(p.receipt_path) && (
                        <>
                          {" · "}
                          <a
                            href={receiptUrls.get(p.receipt_path)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-rose-700 underline"
                          >
                            Lihat resit
                          </a>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {order.status !== "batal" && (
            <section className="card">
              <h2 className="mb-2 font-semibold">Rekod bayaran baru</h2>
              <PaymentForm
                action={addPayment.bind(null, id)}
                balance={Number(order.balance)}
                hasPayments={payments.length > 0}
                canConfirm={order.status === "inquiry" || order.status === "quotation"}
                today={todayMY()}
              />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
