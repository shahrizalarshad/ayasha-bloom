"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { PAYMENT_KINDS, PAYMENT_METHODS } from "@/lib/orders";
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
  const { t } = useT();
  const p = t.payment;
  const [visibleOkTs, setVisibleOkTs] = useState<number | null>(null);

  useEffect(() => {
    if (!state.ok || !state.ts) return;
    ref.current?.reset();
    setVisibleOkTs(state.ts);
    const id = window.setTimeout(() => setVisibleOkTs((cur) => (cur === state.ts ? null : cur)), 4000);
    return () => window.clearTimeout(id);
  }, [state.ok, state.ts]);

  return (
    <form ref={ref} onSubmit={submitWith(formAction)} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="amount">
            {p.amount}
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
            {p.kind}
          </label>
          <select id="kind" name="kind" defaultValue={hasPayments ? "baki" : "deposit"} className="input">
            {PAYMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t.paymentKind[k]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="method">
            {p.method}
          </label>
          <select id="method" name="method" defaultValue="transfer" className="input">
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t.paymentMethod[m]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="paid_at">
            {p.paidAt}
          </label>
          <input id="paid_at" name="paid_at" type="date" defaultValue={today} className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="receipt">
          {p.receipt}
        </label>
        <input id="receipt" name="receipt" type="file" accept="image/*,application/pdf" className="file-input" />
      </div>
      <input name="note" placeholder={t.common.optionalNote} className="input" />
      {canConfirm && (
        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" name="confirm" defaultChecked className="size-4 accent-brand" />
          {p.confirm}
        </label>
      )}
      {state.error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {!pending && state.ok && visibleOkTs === state.ts && (
        <p role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          {state.ok}
        </p>
      )}
      <button className="btn w-full" disabled={pending}>
        {pending ? t.common.saving : p.submit}
      </button>
    </form>
  );
}
