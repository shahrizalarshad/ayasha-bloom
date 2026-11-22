"use client";

import { useActionState, useEffect, useRef } from "react";
import { PAYMENT_KINDS, PAYMENT_KIND_LABELS, PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import type { FormState } from "@/app/(staf)/orders/actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  balance: number;
  hasPayments: boolean;
  canConfirm: boolean;
  today: string;
};

export function PaymentForm({ action, balance, hasPayments, canConfirm, today }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending && !state.error) ref.current?.reset();
    wasPending.current = pending;
  }, [pending, state]);

  return (
    <form ref={ref} onSubmit={submitWith(formAction)} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">
            Jumlah (RM)
          </label>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            required
            defaultValue={balance > 0 ? balance.toFixed(2) : ""}
            key={balance}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="kind">
            Jenis
          </label>
          <select id="kind" name="kind" defaultValue={hasPayments ? "baki" : "deposit"} className="input">
            {PAYMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {PAYMENT_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="method">
            Cara bayar
          </label>
          <select id="method" name="method" defaultValue="transfer" className="input">
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="paid_at">
            Tarikh bayar
          </label>
          <input id="paid_at" name="paid_at" type="date" defaultValue={today} className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="receipt">
          Resit (gambar atau PDF)
        </label>
        <input id="receipt" name="receipt" type="file" accept="image/*,application/pdf" className="file-input" />
      </div>
      <input name="note" placeholder="Nota (pilihan)" className="input" />
      {canConfirm && (
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="confirm" defaultChecked className="size-4 accent-brand" />
          Tukar status ke Confirmed
        </label>
      )}
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? "Menyimpan..." : "Rekod bayaran"}
      </button>
    </form>
  );
}
