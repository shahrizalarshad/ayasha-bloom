"use client";

import { useId, useState } from "react";
import type { ActionResult } from "@/lib/actionState";
import { useT } from "@/lib/i18n/client";
import { formatRM } from "@/lib/orders";
import { InlineActionForm } from "./InlineActionForm";
import { SubmitButton } from "./SubmitButton";

export type MaterialOption = {
  id: string;
  name: string;
  unit: string;
  unit_cost: number;
};

type Props = {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  materials: MaterialOption[];
};

/** Cari bahan dari senarai bahan (atau cipta baru) dan tambah ke kos produk dengan kuantiti. */
export function ProductMaterialForm({ action, materials }: Props) {
  const { t } = useT();
  const m = t.materials;
  const listId = useId();
  const [name, setName] = useState("");
  const match = materials.find(
    (x) => x.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
  const isNew = name.trim() !== "" && !match;

  const wrapped = async (prev: ActionResult, fd: FormData) => {
    const res = await action(prev, fd);
    if (res.ok) setName("");
    return res;
  };

  return (
    <InlineActionForm action={wrapped} resetOnSuccess className="space-y-2.5">
      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <div>
          <label className="label" htmlFor="material_name">
            {m.search}
          </label>
          <input
            id="material_name"
            name="material_name"
            list={listId}
            required
            maxLength={80}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={m.searchPlaceholder}
            className="input"
          />
          <datalist id={listId}>
            {materials.map((x) => (
              <option key={x.id} value={x.name}>
                {m.perUnit(formatRM(x.unit_cost), x.unit)}
              </option>
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="material_qty">
            {m.qty}
          </label>
          <input
            id="material_qty"
            name="qty"
            inputMode="decimal"
            defaultValue="1"
            className="input"
          />
        </div>
      </div>

      {match && (
        <p className="text-xs text-muted">
          {m.existingHint(m.perUnit(formatRM(match.unit_cost), match.unit))}
        </p>
      )}

      {isNew && (
        <div className="space-y-2 rounded-xl border border-dashed border-line p-3">
          <p className="text-xs text-muted">{m.newHint}</p>
          <div className="grid grid-cols-[5.5rem_1fr] gap-2">
            <div>
              <label className="label" htmlFor="material_unit">
                {m.unit}
              </label>
              <input
                id="material_unit"
                name="unit"
                maxLength={20}
                placeholder={m.unitPlaceholder}
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="material_unit_cost">
                {m.unitCost}
              </label>
              <input
                id="material_unit_cost"
                name="unit_cost"
                inputMode="decimal"
                required
                className="input"
              />
            </div>
          </div>
        </div>
      )}

      <SubmitButton className="btn-secondary w-full sm:w-auto">
        {m.addToProduct}
      </SubmitButton>
    </InlineActionForm>
  );
}
