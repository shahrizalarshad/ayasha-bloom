"use client";

import { useActionState, useState } from "react";
import { useT } from "@/lib/i18n/client";
import {
  FULFILMENTS,
  SOURCES,
  formatRM,
  type Fulfilment,
  type OrderSummary,
} from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import type { FormState } from "@/app/(staf)/orders/actions";

type ProductOption = { id: string; name: string; price: number };

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  order?: OrderSummary;
  defaultDate: string;
  submitLabel: string;
  products?: ProductOption[];
};

export function OrderForm({ action, order, defaultDate, submitLabel, products = [] }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const { t } = useT();
  const f = t.orderForm;
  const [fulfilment, setFulfilment] = useState<Fulfilment>(order?.fulfilment ?? "pickup");
  const [design, setDesign] = useState(order?.design ?? "");
  const [price, setPrice] = useState(String(order?.item_price ?? ""));
  const [fee, setFee] = useState(String(order?.delivery_fee ?? ""));
  const [address, setAddress] = useState(order?.delivery_address ?? "");
  const [trackingNo, setTrackingNo] = useState(order?.tracking_no ?? "");
  const total = (Number(price) || 0) + (fulfilment === "pickup" ? 0 : Number(fee) || 0);

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      <section className="card space-y-4">
        <h2 className="section-title">{f.customer}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="customer_name">
              {f.name}
            </label>
            <input
              id="customer_name"
              name="customer_name"
              required
              defaultValue={order?.customer_name}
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
              defaultValue={order?.customer_phone}
              className="input"
            />
          </div>
        </div>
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
        {products.length > 0 && (
          <div>
            <label className="label" htmlFor="quick_product">
              {f.pickProduct}
            </label>
            <select
              id="quick_product"
              defaultValue=""
              onChange={(e) => {
                const selected = products.find((p) => p.id === e.target.value);
                if (!selected) return;
                setDesign(selected.name);
                setPrice(String(selected.price));
              }}
              className="input"
            >
              <option value="">{f.pickProductPlaceholder}</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatRM(p.price)}
                </option>
              ))}
            </select>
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
            onChange={(e) => setDesign(e.target.value)}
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
          <div>
            <label className="label" htmlFor="due_date">
              {f.dueDate}
            </label>
            <input
              id="due_date"
              name="due_date"
              type="date"
              required
              defaultValue={order?.due_date ?? defaultDate}
              className="input"
            />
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
