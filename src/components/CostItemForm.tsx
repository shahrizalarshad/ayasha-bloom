"use client";

import { useRef } from "react";
import type { ActionResult } from "@/lib/actionState";
import { useT } from "@/lib/i18n/client";
import { InlineActionForm } from "./InlineActionForm";
import { SubmitButton } from "./SubmitButton";

type Props = {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  /** "expense" untuk kos tambahan order, "material" untuk bahan produk. */
  variant: "expense" | "material";
};

/** Borang ringkas "perkara + jumlah RM" untuk kos order dan bahan produk. */
export function CostItemForm({ action, variant }: Props) {
  const { t } = useT();
  const p = t.profit;
  const labelRef = useRef<HTMLInputElement>(null);
  const isExpense = variant === "expense";
  const idPrefix = isExpense ? "expense" : "material";

  return (
    <InlineActionForm action={action} resetOnSuccess className="space-y-2.5">
      {isExpense && (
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
      )}
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <div>
          <label className="label" htmlFor={`${idPrefix}-label`}>
            {isExpense ? p.expenseLabel : p.itemLabel}
          </label>
          <input
            id={`${idPrefix}-label`}
            name="label"
            required
            maxLength={80}
            ref={labelRef}
            placeholder={isExpense ? p.expenseLabelPlaceholder : p.itemLabelPlaceholder}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-amount`}>
            {isExpense ? p.expenseAmount : p.itemAmount}
          </label>
          <input id={`${idPrefix}-amount`} name="amount" inputMode="decimal" required className="input" />
        </div>
      </div>
      <SubmitButton className="btn-secondary w-full sm:w-auto">
        {isExpense ? p.addExpense : t.common.add}
      </SubmitButton>
    </InlineActionForm>
  );
}
