"use client";

import { useActionState, useState } from "react";
import type { PublicOrderState } from "@/app/katalog/actions";
import { useT } from "@/lib/i18n/client";
import { formatDate, formatRM } from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";

type Props = {
  action: (prev: PublicOrderState, formData: FormData) => Promise<PublicOrderState>;
  minDate: string;
  maxDate: string;
  blockedDates: string[];
  price: number;
  priceFrom: boolean;
  deliveryFee: number;
  note: string | null;
};

export function CustomerOrderForm({ action, minDate, maxDate, blockedDates, price, priceFrom, deliveryFee, note }: Props) {
  const [state, formAction, pending] = useActionState<PublicOrderState, FormData>(action, {});
  const { lang, t } = useT();
  const f = t.publicOrder;
  const [fulfilment, setFulfilment] = useState<"pickup" | "hantar">("pickup");
  const [date, setDate] = useState("");
  const dateBlocked = date !== "" && blockedDates.includes(date);
  const total = price + (fulfilment === "pickup" ? 0 : deliveryFee);

  return (
    <form onSubmit={submitWith(formAction)} className="card space-y-4 p-5 sm:p-6">
      <h2 className="font-serif text-2xl font-semibold">{f.title}</h2>

      {/* Medan perangkap bot: tersembunyi daripada manusia. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">
            {f.name}
          </label>
          <input id="name" name="name" required autoComplete="name" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="phone">
            {f.phone}
          </label>
          <input id="phone" name="phone" type="tel" required autoComplete="tel" placeholder="012-345 6789" className="input" />
        </div>
      </div>

      <div>
        <label className="label" htmlFor="due_date">
          {f.dueDate}
        </label>
        <input
          id="due_date"
          name="due_date"
          type="date"
          required
          min={minDate}
          max={maxDate}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={`input ${dateBlocked ? "border-red-300" : ""}`}
        />
        {dateBlocked ? (
          <p className="mt-1 text-xs text-red-700">{f.dateBlocked(formatDate(date, lang))}</p>
        ) : (
          <p className="mt-1 text-xs text-faint">{f.earliest(formatDate(minDate, lang))}</p>
        )}
      </div>

      <fieldset>
        <legend className="label">{f.fulfilment}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["pickup", f.pickup],
              ["hantar", f.delivery],
            ] as const
          ).map(([v, l]) => (
            <label
              key={v}
              className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border text-[15px] font-medium transition ${
                fulfilment === v ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-muted"
              }`}
            >
              <input
                type="radio"
                name="fulfilment"
                value={v}
                checked={fulfilment === v}
                onChange={() => setFulfilment(v)}
                className="sr-only"
              />
              {l}
            </label>
          ))}
        </div>
      </fieldset>

      {fulfilment === "hantar" && (
        <div>
          <label className="label" htmlFor="address">
            {f.address}
          </label>
          <textarea id="address" name="address" rows={2} required autoComplete="street-address" className="input" />
        </div>
      )}

      <div>
        <label className="label" htmlFor="card_message">
          {f.cardMessage}
        </label>
        <textarea id="card_message" name="card_message" rows={2} maxLength={500} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="details">
          {f.details}
        </label>
        <textarea
          id="details"
          name="details"
          rows={2}
          maxLength={1000}
          placeholder={f.detailsPlaceholder}
          className="input"
        />
      </div>

      <div className="space-y-1 rounded-xl bg-canvas px-4 py-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">{f.itemPrice}</span>
          <span>
            {priceFrom && t.common.from}
            {formatRM(price)}
          </span>
        </div>
        {fulfilment === "hantar" && (
          <div className="flex justify-between">
            <span className="text-muted">{f.deliveryFee}</span>
            <span>{deliveryFee > 0 ? `${formatRM(deliveryFee)}*` : f.feeLater}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-line pt-1.5 text-base font-semibold">
          <span>{f.estimate}</span>
          <span className="text-brand">{formatRM(total)}</span>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-faint">
        {note ?? f.defaultNote}
        {fulfilment === "hantar" && deliveryFee > 0 && f.feeMayChange}
      </p>

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>
      )}
      <button className="btn w-full" disabled={pending || dateBlocked}>
        {pending ? f.submitting : f.submit}
      </button>
    </form>
  );
}
