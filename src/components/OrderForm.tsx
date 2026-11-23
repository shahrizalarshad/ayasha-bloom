"use client";

import { useActionState, useMemo, useState } from "react";
import { addDays } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import {
  FULFILMENTS,
  SOURCES,
  formatRM,
  normalizePhone,
  type Fulfilment,
  type OrderSummary,
} from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import type { FormState } from "@/app/(staff)/orders/actions";
import { BrandEmblem } from "./BrandMark";

export type ProductOption = { id: string; name: string; price: number; imageUrl: string | null };
export type CustomerOption = { id: string; name: string; phone: string; address: string | null };

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  order?: OrderSummary;
  defaultDate: string;
  submitLabel: string;
  products?: ProductOption[];
  customers?: CustomerOption[];
};

function nextSaturday(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDay();
  const delta = day === 6 ? 7 : 6 - day;
  return addDays(iso, delta);
}

export function OrderForm({ action, order, defaultDate, submitLabel, products = [], customers = [] }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const { t } = useT();
  const f = t.orderForm;

  const [customerName, setCustomerName] = useState(order?.customer_name ?? "");
  const [customerPhone, setCustomerPhone] = useState(order?.customer_phone ?? "");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [design, setDesign] = useState(order?.design ?? "");
  const [dueDate, setDueDate] = useState(order?.due_date ?? defaultDate);
  const [fulfilment, setFulfilment] = useState<Fulfilment>(order?.fulfilment ?? "pickup");
  const [price, setPrice] = useState(String(order?.item_price ?? ""));
  const [fee, setFee] = useState(String(order?.delivery_fee ?? ""));
  const [address, setAddress] = useState(order?.delivery_address ?? "");
  const [trackingNo, setTrackingNo] = useState(order?.tracking_no ?? "");
  const total = (Number(price) || 0) + (fulfilment === "pickup" ? 0 : Number(fee) || 0);

  // Instant repeat-customer suggestions on new orders
  const matchedCustomers = useMemo(() => {
    if (order || customers.length === 0) return [];
    const qName = customerName.trim().toLowerCase();
    const qDigits = customerPhone.replace(/\D/g, "");
    if (qName.length < 2 && qDigits.length < 4) return [];
    return customers
      .filter((c) => {
        const samePhone = qDigits.length >= 4 && c.phone.includes(qDigits);
        const sameName = qName.length >= 2 && c.name.toLowerCase().includes(qName);
        const alreadyExact = c.name === customerName && c.phone === normalizePhone(customerPhone);
        return (samePhone || sameName) && !alreadyExact;
      })
      .slice(0, 4);
  }, [order, customers, customerName, customerPhone]);

  const exactReturning = useMemo(() => {
    if (order || !customerPhone.trim()) return false;
    const norm = normalizePhone(customerPhone);
    return norm.length >= 10 && customers.some((c) => c.phone === norm);
  }, [order, customers, customerPhone]);

  const quickDates = useMemo(
    () => [
      { label: f.quickTomorrow, value: addDays(defaultDate, 1) },
      { label: f.quickLead2, value: addDays(defaultDate, 2) },
      { label: f.quickWeekend, value: nextSaturday(defaultDate) },
    ],
    [defaultDate, f.quickTomorrow, f.quickLead2, f.quickWeekend],
  );

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      {!order && selectedProductId && <input type="hidden" name="product_id" value={selectedProductId} />}
      <section className="card space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title mb-0">{f.customer}</h2>
          {exactReturning && (
            <span className="rounded-full border border-sage/25 bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">
              ✓ {f.returningCustomer}
            </span>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="customer_name">
              {f.name}
            </label>
            <input
              id="customer_name"
              name="customer_name"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="customer_phone">
              {f.phone}
            </label>
            <input
              id="customer_phone"
              name="customer_phone"
              type="tel"
              required
              placeholder="012-345 6789"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="input"
            />
          </div>
        </div>

        {matchedCustomers.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-line bg-canvas/70 p-3">
            <div className="text-xs font-medium text-muted">{f.repeatCustomerHint}</div>
            <div className="flex flex-wrap gap-1.5">
              {matchedCustomers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCustomerName(c.name);
                    setCustomerPhone(c.phone);
                    if (c.address && !address) setAddress(c.address);
                  }}
                  className="min-h-9 cursor-pointer rounded-full border border-brand/30 bg-surface px-3 text-xs font-medium text-ink transition hover:border-brand hover:bg-brand-soft hover:text-brand"
                >
                  {c.name} · +{c.phone}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="label" htmlFor="source">
            {f.source}
          </label>
          <select id="source" name="source" defaultValue={order?.source ?? "manual"} className="input">
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {t.source[s]}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">{f.bouquet}</h2>

        {/* Visual Product Thumbnail Picker */}
        {products.length > 0 && (
          <div className="space-y-1.5">
            <span className="label">{f.pickProduct}</span>
            <div className="-mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
              {products.map((p) => {
                const selected = selectedProductId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedProductId(p.id);
                      setDesign(p.name);
                      setPrice(String(p.price));
                    }}
                    className={`w-28 shrink-0 cursor-pointer overflow-hidden rounded-xl border text-left transition ${
                      selected
                        ? "border-brand bg-brand-soft/40 ring-2 ring-brand/20"
                        : "border-line bg-surface hover:border-brand/40"
                    }`}
                  >
                    <div className="aspect-[4/5] w-full overflow-hidden bg-canvas">
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.imageUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center">
                          <BrandEmblem className="size-8 opacity-30" />
                        </div>
                      )}
                    </div>
                    <div className="p-2">
                      <div className="truncate text-xs font-semibold text-ink">{p.name}</div>
                      <div className="text-[11px] font-medium text-brand">{formatRM(p.price)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label className="label" htmlFor="design">
            {f.design}
          </label>
          <input
            id="design"
            name="design"
            required
            placeholder={f.designPlaceholder}
            value={design}
            onChange={(e) => {
              setDesign(e.target.value);
              setSelectedProductId("");
            }}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="details">
            {f.details}
          </label>
          <textarea id="details" name="details" rows={3} defaultValue={order?.details ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="card_message">
            {f.cardMessage}
          </label>
          <textarea
            id="card_message"
            name="card_message"
            rows={2}
            defaultValue={order?.card_message ?? ""}
            className="input"
          />
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">{f.dateDelivery}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div>
              <label className="label" htmlFor="due_date">
                {f.dueDate}
              </label>
              <input
                id="due_date"
                name="due_date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickDates.map((qd) => (
                <button
                  key={qd.label}
                  type="button"
                  onClick={() => setDueDate(qd.value)}
                  className={`min-h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition ${
                    dueDate === qd.value
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-canvas text-muted hover:border-brand/40 hover:text-ink"
                  }`}
                >
                  {qd.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="fulfilment">
              {f.fulfilment}
            </label>
            <select
              id="fulfilment"
              name="fulfilment"
              value={fulfilment}
              onChange={(e) => setFulfilment(e.target.value as Fulfilment)}
              className="input"
            >
              {FULFILMENTS.map((fm) => (
                <option key={fm} value={fm}>
                  {t.fulfilment[fm]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {fulfilment !== "pickup" && (
          <>
            <div>
              <label className="label" htmlFor="delivery_address">
                {f.address}
              </label>
              <textarea
                id="delivery_address"
                name="delivery_address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="input"
              />
            </div>
            {order && (
              <div>
                <label className="label" htmlFor="tracking_no">
                  {f.tracking}
                </label>
                <input
                  id="tracking_no"
                  name="tracking_no"
                  value={trackingNo}
                  onChange={(e) => setTrackingNo(e.target.value)}
                  placeholder={t.orderDetail.trackingPlaceholder}
                  className="input"
                />
              </div>
            )}
          </>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">{f.pricing}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="item_price">
              {f.itemPrice}
            </label>
            <input
              id="item_price"
              name="item_price"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="input"
            />
          </div>
          {fulfilment !== "pickup" && (
            <div>
              <label className="label" htmlFor="delivery_fee">
                {f.deliveryFee}
              </label>
              <input
                id="delivery_fee"
                name="delivery_fee"
                inputMode="decimal"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="input"
              />
            </div>
          )}
        </div>
        <div className="flex items-center justify-between rounded-xl bg-brand-soft px-4 py-3">
          <span className="text-sm text-brand">{f.total}</span>
          <span className="text-lg font-semibold text-brand">{formatRM(total)}</span>
        </div>
        {!order && (
          <div>
            <label className="label" htmlFor="status">
              {f.initialStatus}
            </label>
            <select id="status" name="status" defaultValue="inquiry" className="input">
              <option value="inquiry">{f.stInquiry}</option>
              <option value="quotation">{f.stQuotation}</option>
              <option value="confirmed">{f.stConfirmed}</option>
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="notes">
            {f.notes}
          </label>
          <textarea id="notes" name="notes" rows={2} defaultValue={order?.notes ?? ""} className="input" />
        </div>
      </section>

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <div className="sticky bottom-[calc(3.8rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <button className="btn w-full sm:w-auto" disabled={pending}>
          {pending ? t.common.saving : submitLabel}
        </button>
      </div>
    </form>
  );
}
