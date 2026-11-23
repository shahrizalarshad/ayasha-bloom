"use client";

import { useRef } from "react";
import type { ActionResult } from "@/lib/actionState";
import { useT } from "@/lib/i18n/client";
import { InlineActionForm } from "./InlineActionForm";
import { SubmitButton } from "./SubmitButton";

type Props = {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
};

/** Borang ringkas "perkara + jumlah RM" untuk kos tambahan order (cth. Lalamove). */
export function CostItemForm({ action }: Props) {
  const { t } = useT();
  const p = t.profit;
  const labelRef = useRef<HTMLInputElement>(null);

  return (
    <InlineActionForm action={action} resetOnSuccess className="space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {p.expenseQuick.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              if (labelRef.current) labelRef.current.value = q;
            }}
            className="min-h-9 cursor-pointer rounded-full border border-line bg-surface px-3 text-xs font-medium text-muted transition hover:border-brand/40 hover:text-ink"
          >
            {q}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <div>
          <label className="label" htmlFor="expense-label">
            {p.expenseLabel}
          </label>
          <input
            id="expense-label"
            name="label"
            required
            maxLength={80}
            ref={labelRef}
            placeholder={p.expenseLabelPlaceholder}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="expense-amount">
            {p.expenseAmount}
          </label>
          <input
            id="expense-amount"
            name="amount"
            inputMode="decimal"
            required
            className="input"
          />
        </div>
      </div>
      <SubmitButton className="btn-secondary w-full sm:w-auto">
        {p.addExpense}
      </SubmitButton>
    </InlineActionForm>
  );
}
