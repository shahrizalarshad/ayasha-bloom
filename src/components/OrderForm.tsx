"use client";

import { useActionState, useState } from "react";
import {
  FULFILMENTS,
  FULFILMENT_LABELS,
  SOURCES,
  SOURCE_LABELS,
  formatRM,
  type Fulfilment,
  type OrderSummary,
} from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import type { FormState } from "@/app/(staf)/orders/actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  order?: OrderSummary;
  defaultDate: string;
  submitLabel: string;
};

export function OrderForm({ action, order, defaultDate, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const [fulfilment, setFulfilment] = useState<Fulfilment>(order?.fulfilment ?? "pickup");
  const [price, setPrice] = useState(String(order?.item_price ?? ""));
  const [fee, setFee] = useState(String(order?.delivery_fee ?? ""));
  const total = (Number(price) || 0) + (fulfilment === "pickup" ? 0 : Number(fee) || 0);

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      <section className="card space-y-4">
        <h2 className="section-title">Pelanggan</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="customer_name">
              Nama *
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
              No. telefon (WhatsApp) *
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
            Order dari
          </label>
          <select id="source" name="source" defaultValue={order?.source ?? "manual"} className="input">
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Bouquet</h2>
        <div>
          <label className="label" htmlFor="design">
            Design *
          </label>
          <input
            id="design"
            name="design"
            required
            placeholder="Contoh: Rose 12 merah, atau Custom"
            defaultValue={order?.design}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="details">
            Butiran custom (warna, saiz, tambahan)
          </label>
          <textarea id="details" name="details" rows={3} defaultValue={order?.details ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="card_message">
            Mesej kad ucapan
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
        <h2 className="section-title">Tarikh dan penghantaran</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="due_date">
              Tarikh perlu *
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
              Cara terima
            </label>
            <select
              id="fulfilment"
              name="fulfilment"
              value={fulfilment}
              onChange={(e) => setFulfilment(e.target.value as Fulfilment)}
              className="input"
            >
              {FULFILMENTS.map((f) => (
                <option key={f} value={f}>
                  {FULFILMENT_LABELS[f]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {fulfilment !== "pickup" && (
          <div>
            <label className="label" htmlFor="delivery_address">
              Alamat penghantaran
            </label>
            <textarea
              id="delivery_address"
              name="delivery_address"
              rows={2}
              defaultValue={order?.delivery_address ?? ""}
              className="input"
            />
          </div>
        )}
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Harga</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="item_price">
              Harga bouquet (RM)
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
                Caj hantar (RM)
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
          <span className="text-sm text-brand">Jumlah</span>
          <span className="text-lg font-semibold text-brand">{formatRM(total)}</span>
        </div>
        {!order && (
          <div>
            <label className="label" htmlFor="status">
              Status awal
            </label>
            <select id="status" name="status" defaultValue="inquiry" className="input">
              <option value="inquiry">Inquiry (baru tanya)</option>
              <option value="quotation">Quotation (harga sudah dihantar)</option>
              <option value="confirmed">Confirmed (deposit sudah masuk)</option>
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="notes">
            Nota dalaman
          </label>
          <textarea id="notes" name="notes" rows={2} defaultValue={order?.notes ?? ""} className="input" />
        </div>
      </section>

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>
      )}
      <div className="sticky bottom-[calc(3.8rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <button className="btn w-full sm:w-auto" disabled={pending}>
          {pending ? "Menyimpan..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
