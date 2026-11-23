import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CostItemForm } from "@/components/CostItemForm";
import { InlineActionForm } from "@/components/InlineActionForm";
import { PaymentForm } from "@/components/PaymentForm";
import { StatusBadge } from "@/components/StatusBadge";
import { SubmitButton } from "@/components/SubmitButton";
import { DEFAULT_SETTINGS, type ShopSettings } from "@/lib/catalog";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  NEXT_STATUS,
  ORDER_STATUSES,
  STEPPER_STATUSES,
  defaultWhatsAppKind,
  formatDate,
  formatRM,
  marginPercent,
  smartWhatsAppMessage,
  todayMY,
  whatsAppLink,
  type OrderStatus,
  type OrderSummary,
  type PaymentKind,
  type PaymentMethod,
  type WhatsAppTemplateKind,
} from "@/lib/orders";
import { addExpense, addNote, addPayment, changeStatus, deleteExpense, deletePayment, setMaterialCost } from "../actions";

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

type Expense = { id: string; label: string; amount: number };

type OrderEvent = { id: string; status: OrderStatus | null; note: string; created_at: string };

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
  const [supabase, { lang, t }] = await Promise.all([createClient(), getT()]);

  const [
    { data: orderData },
    { data: paymentData },
    { data: eventData },
    { data: settingsData },
    { data: expenseData, error: expenseErr },
  ] = await Promise.all([
    supabase.from("order_summaries").select("*").eq("id", id).maybeSingle(),
    supabase.from("payments").select("*").eq("order_id", id).order("paid_at"),
    supabase.from("order_events").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("order_expenses").select("id, label, amount").eq("order_id", id).order("created_at"),
  ]);
  if (!orderData) notFound();

  const order = orderData as OrderSummary;
  const payments = (paymentData ?? []) as Payment[];
  const events = (eventData ?? []) as OrderEvent[];
  const expenses = (expenseData ?? []) as Expense[];
  // Kiraan profit hanya dipaparkan bila migration profit sudah dijalankan.
  const profitReady = !expenseErr && order.profit !== undefined;
  const pf = t.profit;
  const margin = marginPercent(order.profit, order.total);
  const settings = { ...DEFAULT_SETTINGS, ...(settingsData ?? {}) } as ShopSettings;

  const receiptPaths = payments.map((p) => p.receipt_path).filter((p): p is string => !!p);
  const receiptUrls = new Map<string, string>();
  if (receiptPaths.length > 0) {
    const { data: signed } = await supabase.storage.from("resit").createSignedUrls(receiptPaths, 60 * 60);
    signed?.forEach((s) => {
      if (s.path && s.signedUrl) receiptUrls.set(s.path, s.signedUrl);
    });
  }

  const d = t.orderDetail;
  const next = NEXT_STATUS[order.status];
  const shopInfo = {
    deposit_percent: settings.deposit_percent,
    bank_name: settings.bank_name,
    bank_account_no: settings.bank_account_no,
    bank_account_name: settings.bank_account_name,
  };
  const primaryWaKind = defaultWhatsAppKind(order.status);
  const waHref = (kind: WhatsAppTemplateKind) =>
    whatsAppLink(order.customer_phone, smartWhatsAppMessage(order, kind, lang, shopInfo));

  const waTemplates: { kind: WhatsAppTemplateKind; label: string }[] = [
    { kind: "quote", label: d.waTplQuote },
    { kind: "ready", label: d.waTplReady },
    { kind: "tracking", label: d.waTplTracking },
    { kind: "summary", label: d.waTplSummary },
  ];

  const statusAction = changeStatus.bind(null, id);
  const currentStepIdx = STEPPER_STATUSES.indexOf(order.status);

  return (
    <div className="space-y-4">
      <Link href="/orders" className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink">
        {d.back}
      </Link>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="font-medium">{order.order_no}</span>
          <StatusBadge status={order.status} />
        </div>
        <h1 className="font-serif text-[32px] leading-tight font-semibold">{order.customer_name}</h1>
        <p className="text-[15px] text-muted">
          {order.design} · {formatDate(order.due_date, lang)} · <span className="font-semibold text-ink">{formatRM(order.total)}</span>
        </p>

        {/* Primary Action Row */}
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <a
            href={waHref(primaryWaKind)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn bg-[#1f8f4e] shadow-none hover:bg-[#187540]"
          >
            WhatsApp · {waTemplates.find((w) => w.kind === primaryWaKind)?.label}
          </a>
          <Link href={`/orders/${id}/edit`} className="btn-secondary">
            {d.edit}
          </Link>
        </div>

        {/* Contextual WhatsApp Template Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="mr-1 text-xs text-faint">{d.waTemplates}:</span>
          {waTemplates.map((tpl) => (
            <a
              key={tpl.kind}
              href={waHref(tpl.kind)}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-medium transition ${
                tpl.kind === primaryWaKind
                  ? "border-[#1f8f4e]/35 bg-[#eef8f2] text-[#156d3a]"
                  : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
              }`}
            >
              {tpl.label} ↗
            </a>
          ))}
        </div>
      </div>

      {/* Visual Status Stepper Bar */}
      {order.status !== "batal" && (
        <section className="card overflow-x-auto py-3.5" aria-label={d.changeStatus}>
          <ol className="flex min-w-[540px] items-center justify-between gap-2">
            {STEPPER_STATUSES.map((st, idx) => {
              const done = idx < currentStepIdx || (order.status === "selesai" && idx === currentStepIdx);
              const active = idx === currentStepIdx && order.status !== "selesai";
              return (
                <li key={st} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                  <span
                    className={`grid size-6 place-items-center rounded-full text-[11px] font-semibold ${
                      done
                        ? "bg-sage text-white"
                        : active
                          ? "bg-brand text-white ring-4 ring-brand-soft"
                          : "bg-line-soft text-faint"
                    }`}
                  >
                    {done ? "✓" : idx + 1}
                  </span>
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap ${
                      done ? "text-sage" : active ? "font-semibold text-brand" : "text-faint"
                    }`}
                  >
                    {t.statusShort[st]}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="space-y-4 lg:col-span-2">
          <section className="card">
            <h2 className="section-title">{d.details}</h2>
            <dl className="-my-1 divide-y divide-line-soft">
              <Row label={d.customer}>
                {order.customer_name} ·{" "}
                <a href={`tel:+${order.customer_phone}`} className="text-brand underline-offset-2 hover:underline">
                  +{order.customer_phone}
                </a>
              </Row>
              <Row label={d.source}>{t.source[order.source]}</Row>
              <Row label={d.design}>{order.design}</Row>
              {order.details && <Row label={d.customDetails}>{order.details}</Row>}
              {order.card_message && <Row label={d.cardMessage}>{order.card_message}</Row>}
              <Row label={d.dueDate}>{formatDate(order.due_date, lang)}</Row>
              <Row label={d.fulfilment}>{t.fulfilment[order.fulfilment]}</Row>
              {order.delivery_address && <Row label={d.address}>{order.delivery_address}</Row>}
              {order.tracking_no && <Row label={d.tracking}>{order.tracking_no}</Row>}
              {order.notes && <Row label={d.notes}>{order.notes}</Row>}
            </dl>
          </section>

          <section className="card">
            <h2 className="section-title">{d.changeStatus}</h2>
            <div className="space-y-3">
              {next && (
                <InlineActionForm action={statusAction}>
                  <input type="hidden" name="status" value={next} />
                  <SubmitButton className="btn w-full sm:w-auto">{d.markAs(t.status[next])}</SubmitButton>
                </InlineActionForm>
              )}
              <details className="w-full">
                <summary className="inline-flex min-h-10 cursor-pointer items-center py-1 text-sm font-medium text-muted hover:text-ink">
                  {d.otherOptions}
                </summary>
                <InlineActionForm action={statusAction} className="mt-2 space-y-2.5">
                  <select name="status" defaultValue={order.status} key={order.status} className="input">
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t.status[s]}
                      </option>
                    ))}
                  </select>
                  {order.fulfilment !== "pickup" && (
                    <input
                      name="tracking_no"
                      placeholder={d.trackingPlaceholder}
                      defaultValue={order.tracking_no ?? ""}
                      key={order.tracking_no ?? ""}
                      className="input"
                    />
                  )}
                  <input name="note" placeholder={t.common.optionalNote} className="input" />
                  <ConfirmButton
                    className="btn-secondary w-full sm:w-auto"
                    message={t.confirm.cancelOrder(order.order_no)}
                    destructive
                    pendingLabel={t.common.saving}
                    onlyIf={{ name: "status", value: "batal" }}
                  >
                    {d.saveStatus}
                  </ConfirmButton>
                </InlineActionForm>
              </details>
            </div>
          </section>

          <section className="card">
            <h2 className="section-title">{d.history}</h2>
            <InlineActionForm action={addNote.bind(null, id)} resetOnSuccess className="mb-4">
              <div className="flex gap-2">
                <input name="note" placeholder={d.addNote} className="input" required />
                <SubmitButton className="btn-secondary shrink-0">{t.common.add}</SubmitButton>
              </div>
            </InlineActionForm>
            <ul className="divide-y divide-line-soft text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:gap-3">
                  <span className="shrink-0 text-xs text-muted sm:w-40 sm:text-sm">
                    {new Date(e.created_at).toLocaleString(t.locale, {
                      timeZone: "Asia/Kuala_Lumpur",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  <span className="min-w-0 flex-1 break-words">{e.note}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-4">
          <section className="card">
            <h2 className="section-title">{d.payments}</h2>
            <dl className="text-sm">
              <div className="flex justify-between py-1">
                <dt className="text-muted">{d.itemPrice}</dt>
                <dd>{formatRM(order.item_price)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-muted">{d.deliveryFee}</dt>
                <dd>{formatRM(order.delivery_fee)}</dd>
              </div>
              <div className="flex justify-between border-t border-line-soft py-1 font-semibold">
                <dt>{d.total}</dt>
                <dd>{formatRM(order.total)}</dd>
              </div>
              <div className="flex justify-between py-1">
                <dt className="text-muted">{d.paid}</dt>
                <dd>{formatRM(order.paid)}</dd>
              </div>
              <div
                className={`flex justify-between py-1 font-semibold ${Number(order.balance) > 0 ? "text-brand" : "text-sage"}`}
              >
                <dt>{d.balance}</dt>
                <dd>{Number(order.balance) > 0 ? formatRM(order.balance) : d.settled}</dd>
              </div>
            </dl>

            {payments.length > 0 && (
              <ul className="mt-3 space-y-3 border-t border-line-soft pt-3 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div>
                          {t.paymentKind[p.kind]} · {formatDate(p.paid_at, lang)}
                        </div>
                        <div className="text-xs text-muted">
                          {t.paymentMethod[p.method]}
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
                                {d.viewReceipt}
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-medium">{formatRM(p.amount)}</div>
                        <InlineActionForm action={deletePayment.bind(null, id, p.id)} compact hideOk>
                          <ConfirmButton
                            message={t.confirm.deletePayment(formatRM(p.amount))}
                            confirmLabel={d.deletePayment}
                            destructive
                            className="inline-flex min-h-9 cursor-pointer items-center px-1 text-xs font-medium text-muted hover:text-red-700"
                          >
                            {d.deletePayment}
                          </ConfirmButton>
                        </InlineActionForm>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {order.status !== "batal" && (
            <section className="card">
              <h2 className="section-title">{d.newPayment}</h2>
              <PaymentForm
                action={addPayment.bind(null, id)}
                total={Number(order.total)}
                balance={Number(order.balance)}
                depositPercent={settings.deposit_percent}
                hasPayments={payments.length > 0}
                canConfirm={order.status === "inquiry" || order.status === "quotation"}
                today={todayMY()}
              />
            </section>
          )}

          {profitReady && (
            <section className="card">
              <h2 className="section-title">{pf.cardTitle}</h2>
              <dl className="text-sm">
                <div className="flex justify-between py-1">
                  <dt className="text-muted">{pf.sale}</dt>
                  <dd>{formatRM(order.total)}</dd>
                </div>
                <div className="flex justify-between gap-3 py-1">
                  <dt className="text-muted">
                    {pf.materials}
                    {!order.cost_missing && (
                      <span className="block text-xs text-faint">
                        {order.material_cost != null ? pf.materialsLocked : pf.materialsFromProduct}
                      </span>
                    )}
                  </dt>
                  <dd className={order.cost_missing ? "font-medium text-terracotta" : ""}>
                    {order.cost_missing ? pf.missingTag : `− ${formatRM(order.materials_cost)}`}
                  </dd>
                </div>
                {expenses.map((x) => (
                  <div key={x.id} className="flex items-start justify-between gap-3 py-1">
                    <dt className="text-muted">{x.label}</dt>
                    <dd className="text-right">
                      <div>− {formatRM(x.amount)}</div>
                      <InlineActionForm action={deleteExpense.bind(null, id, x.id)} compact hideOk>
                        <ConfirmButton
                          message={t.confirm.deleteExpense(x.label, formatRM(x.amount))}
                          confirmLabel={d.deletePayment}
                          destructive
                          className="inline-flex min-h-9 cursor-pointer items-center px-1 text-xs font-medium text-muted hover:text-red-700"
                        >
                          {d.deletePayment}
                        </ConfirmButton>
                      </InlineActionForm>
                    </dd>
                  </div>
                ))}
                <div
                  className={`flex justify-between border-t border-line-soft py-1 font-semibold ${
                    Number(order.profit) < 0 ? "text-red-700" : "text-sage"
                  }`}
                >
                  <dt>
                    {pf.profit}
                    {margin !== null && <span className="ml-1.5 text-xs font-medium">({pf.marginOf(margin)})</span>}
                  </dt>
                  <dd>{formatRM(order.profit)}</dd>
                </div>
              </dl>

              <div className="mt-3 space-y-3 border-t border-line-soft pt-3">
                <CostItemForm action={addExpense.bind(null, id)} variant="expense" />
                <details>
                  <summary className="inline-flex min-h-10 cursor-pointer items-center py-1 text-sm font-medium text-muted hover:text-ink">
                    {pf.setMaterials}
                  </summary>
                  <InlineActionForm action={setMaterialCost.bind(null, id)} className="mt-2 space-y-2.5">
                    <div>
                      <label className="label" htmlFor="material_cost">
                        {pf.materialsLabel}
                      </label>
                      <input
                        id="material_cost"
                        name="material_cost"
                        inputMode="decimal"
                        defaultValue={order.material_cost ?? ""}
                        key={String(order.material_cost ?? "")}
                        placeholder={order.materials_cost != null ? String(order.materials_cost) : ""}
                        className="input"
                      />
                      <p className="mt-1 text-xs text-faint">{pf.materialsHint}</p>
                    </div>
                    <SubmitButton className="btn-secondary w-full sm:w-auto">{pf.saveMaterials}</SubmitButton>
                  </InlineActionForm>
                </details>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
