"use client";

import { useActionState, useState } from "react";
import type { PublicOrderState } from "@/app/katalog/actions";
import { useT } from "@/lib/i18n/client";
import { formatDate, formatRM } from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import { DatePicker } from "./DatePicker";

type Props = {
  action: (prev: PublicOrderState, formData: FormData) => Promise<PublicOrderState>;
  minDate: string;
  maxDate: string;
  closedDates: string[];
  fullDates: string[];
  price: number;
  priceFrom: boolean;
  deliveryFee: number;
  note: string | null;
};

export function CustomerOrderForm({
  action,
  minDate,
  maxDate,
  closedDates,
  fullDates,
  price,
  priceFrom,
  deliveryFee,
  note,
}: Props) {
  const [state, formAction, pending] = useActionState<PublicOrderState, FormData>(action, {});
  const { lang, t } = useT();
  const f = t.publicOrder;
  const [fulfilment, setFulfilment] = useState<"pickup" | "hantar">("pickup");
  const [date, setDate] = useState("");
  const [address, setAddress] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);

  const isClosed = date !== "" && closedDates.includes(date);
  const isFull = date !== "" && fullDates.includes(date);
  const dateBlocked = isClosed || isFull;
  const total = price + (fulfilment === "pickup" ? 0 : deliveryFee);
  const submitForm = submitWith(formAction);

  return (
    <form
      onSubmit={(e) => {
        if (!date) {
          e.preventDefault();
          setDateError(f.errDate);
          return;
        }
        setDateError(null);
        submitForm(e);
      }}
      className="card space-y-4 p-5 sm:p-6"
    >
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
        <span className="label">{f.dueDate}</span>
        <DatePicker
          name="due_date"
          value={date}
          onChange={(iso) => {
            setDate(iso);
            setDateError(null);
          }}
          minDate={minDate}
          maxDate={maxDate}
          closedDates={closedDates}
          fullDates={fullDates}
        />
        {isClosed && (
          <p role="alert" className="mt-1.5 text-xs text-red-700">
            {f.dateClosed(formatDate(date, lang))}
          </p>
        )}
        {!isClosed && isFull && (
          <p role="alert" className="mt-1.5 text-xs text-red-700">
            {f.dateFull(formatDate(date, lang))}
          </p>
        )}
        {!dateBlocked && dateError && (
          <p role="alert" className="mt-1.5 text-xs text-red-700">
            {dateError}
          </p>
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
              className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border text-[15px] font-medium transition focus-within:ring-2 focus-within:ring-brand/30 focus-within:ring-offset-1 ${
                fulfilment === v
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-line bg-surface text-muted hover:border-brand/40"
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
          <textarea
            id="address"
            name="address"
            rows={2}
            required
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="input"
          />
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
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button className="btn w-full" disabled={pending || dateBlocked}>
        {pending ? f.submitting : f.submit}
      </button>
    </form>
  );
}
