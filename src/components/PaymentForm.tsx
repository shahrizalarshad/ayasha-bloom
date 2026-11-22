"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { depositAmount } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { PAYMENT_KINDS, PAYMENT_METHODS, formatRM, type PaymentKind } from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import type { FormState } from "@/app/(staff)/orders/actions";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  total: number;
  balance: number;
  depositPercent: number;
  hasPayments: boolean;
  canConfirm: boolean;
  today: string;
};

export function PaymentForm({ action, total, balance, depositPercent, hasPayments, canConfirm, today }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const { t } = useT();
  const p = t.payment;
  const [visibleOkTs, setVisibleOkTs] = useState<number | null>(null);
  const suggestedDeposit = depositAmount(total, depositPercent);
  const defaultAmount =
    balance > 0
      ? (!hasPayments && suggestedDeposit > 0 && suggestedDeposit < balance ? suggestedDeposit : balance).toFixed(2)
      : "";
  const [amount, setAmount] = useState(defaultAmount);
  const [kind, setKind] = useState<PaymentKind>(hasPayments ? "baki" : "deposit");

  useEffect(() => {
    setAmount(defaultAmount);
    setKind(hasPayments ? "baki" : "deposit");
  }, [defaultAmount, hasPayments]);

  useEffect(() => {
    if (!state.ok || !state.ts) return;
    ref.current?.reset();
    setVisibleOkTs(state.ts);
    const id = window.setTimeout(() => setVisibleOkTs((cur) => (cur === state.ts ? null : cur)), 4000);
    return () => window.clearTimeout(id);
  }, [state.ok, state.ts]);

  return (
    <form ref={ref} onSubmit={submitWith(formAction)} className="space-y-3">
      {/* 1-Tap Quick Amount Chips */}
      {balance > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {!hasPayments && suggestedDeposit > 0 && suggestedDeposit < balance && (
            <button
              type="button"
              onClick={() => {
                setAmount(suggestedDeposit.toFixed(2));
                setKind("deposit");
              }}
              className="min-h-9 cursor-pointer rounded-full border border-brand/30 bg-brand-soft px-3 text-xs font-medium text-brand transition hover:bg-brand hover:text-white"
            >
              {p.quickDeposit(depositPercent, formatRM(suggestedDeposit))}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAmount(balance.toFixed(2));
              setKind(hasPayments ? "baki" : "penuh");
            }}
            className="min-h-9 cursor-pointer rounded-full border border-sage/30 bg-sage-soft px-3 text-xs font-medium text-sage transition hover:bg-sage hover:text-white"
          >
            {p.quickFull(formatRM(balance))}
          </button>
        </div>
      )}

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
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="kind">
            {p.kind}
          </label>
          <select
            id="kind"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as PaymentKind)}
            className="input"
          >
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
        <p role="status" aria-live="polite" className="rounded-xl border border-sage/25 bg-sage-soft px-3.5 py-2.5 text-sm text-sage">
          {state.ok}
        </p>
      )}
      <button className="btn w-full" disabled={pending}>
        {pending ? t.common.saving : p.submit}
      </button>
    </form>
  );
}
