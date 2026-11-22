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
    <div className="grid grid-cols-3 gap-2 py-2.5 text-sm">
      <dt className="text-muted">{label}</dt>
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
      <Link href="/orders" className="inline-block text-sm font-medium text-muted hover:text-ink">
        ← Semua order
      </Link>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="font-medium">{order.order_no}</span>
          <StatusBadge status={order.status} />
        </div>
        <h1 className="font-serif text-[32px] leading-tight font-semibold">{order.customer_name}</h1>
        <p className="text-[15px] text-muted">
          {order.design} · {formatDate(order.due_date)} · <span className="font-semibold text-ink">{formatRM(order.total)}</span>
        </p>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <a href={waLink} target="_blank" rel="noopener noreferrer" className="btn bg-[#1f8f4e] shadow-none hover:bg-[#187540]">
            WhatsApp
          </a>
          <Link href={`/orders/${id}/edit`} className="btn-secondary">
            Edit order
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="space-y-4 lg:col-span-2">
          <section className="card">
            <h2 className="section-title">Butiran order</h2>
            <dl className="-my-1 divide-y divide-line-soft">
              <Row label="Pelanggan">
                {order.customer_name} ·{" "}
                <a href={`tel:+${order.customer_phone}`} className="text-brand">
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
            <h2 className="section-title">Tukar status</h2>
            <div className="flex flex-wrap gap-2">
              {next && (
                <form action={statusAction}>
                  <input type="hidden" name="status" value={next} />
                  <button className="btn">Tanda: {STATUS_LABELS[next]}</button>
                </form>
              )}
              <details className="w-full">
                <summary className="cursor-pointer py-1 text-sm font-medium text-muted">Pilihan lain</summary>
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
            <h2 className="section-title">Sejarah</h2>
            <form action={addNote.bind(null, id)} className="mb-3 flex gap-2">
              <input name="note" placeholder="Tambah nota" className="input" required />
              <button className="btn-secondary">Tambah</button>
            </form>
            <ul className="space-y-2 text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-36 shrink-0 text-muted">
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
            <h2 className="section-title">Bayaran</h2>
            <dl className="text-sm">
              <div className="flex justify-between py-1">
                <dt className="text-muted">Harga bouquet</dt>
                <dd>{formatRM(order.item_price)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-muted">Caj hantar</dt>
                <dd>{formatRM(order.delivery_fee)}</dd>
              </div>
              <div className="flex justify-between border-t border-line-soft py-1 font-semibold">
                <dt>Jumlah</dt>
                <dd>{formatRM(order.total)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-muted">Sudah dibayar</dt>
                <dd>{formatRM(order.paid)}</dd>
              </div>
              <div
                className={`flex justify-between py-1 font-semibold ${Number(order.balance) > 0 ? "text-brand" : "text-emerald-700"}`}
              >
                <dt>Baki</dt>
                <dd>{Number(order.balance) > 0 ? formatRM(order.balance) : "Lunas"}</dd>
              </div>
            </dl>

            {payments.length > 0 && (
              <ul className="mt-3 space-y-2 border-t border-line-soft pt-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id}>
                    <div className="flex justify-between">
                      <span>
                        {PAYMENT_KIND_LABELS[p.kind]} · {formatDate(p.paid_at)}
                      </span>
                      <span className="font-medium">{formatRM(p.amount)}</span>
                    </div>
                    <div className="text-xs text-muted">
                      {PAYMENT_METHOD_LABELS[p.method]}
                      {p.note && ` · ${p.note}`}
                      {p.receipt_path && receiptUrls.get(p.receipt_path) && (
                        <>
                          {" · "}
                          <a
                            href={receiptUrls.get(p.receipt_path)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand underline"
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
              <h2 className="section-title">Rekod bayaran baru</h2>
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
