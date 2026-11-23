import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { InlineActionForm } from "@/components/InlineActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { addMaterial, deleteMaterial, updateMaterial } from "../actions";

export const dynamic = "force-dynamic";

type Material = {
  id: string;
  name: string;
  unit: string;
  unit_cost: number;
  product_count: number;
};

export default async function MaterialsPage() {
  const [supabase, { t }] = await Promise.all([createClient(), getT()]);
  const m = t.materials;
  const { data, error } = await supabase
    .from("material_usage")
    .select("*")
    .order("name");
  const materials = (data ?? []) as Material[];

  return (
    <div className="max-w-3xl space-y-5">
      <Link
        href="/products"
        className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink"
      >
        {m.back}
      </Link>
      <div>
        <h1 className="font-serif text-[32px] leading-none font-semibold">
          {m.title}
        </h1>
        <p className="mt-2 text-sm text-muted">{m.intro}</p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted"
        >
          {t.profit.notReady}
        </p>
      ) : (
        <>
          <section className="card">
            <h2 className="section-title">{m.add}</h2>
            <InlineActionForm
              action={addMaterial}
              resetOnSuccess
              className="space-y-2.5"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_8rem]">
                <div className="col-span-2 sm:col-span-1">
                  <label className="label" htmlFor="new-name">
                    {m.name}
                  </label>
                  <input
                    id="new-name"
                    name="name"
                    required
                    maxLength={80}
                    placeholder={m.namePlaceholder}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="new-unit">
                    {m.unit}
                  </label>
                  <input
                    id="new-unit"
                    name="unit"
                    maxLength={20}
                    placeholder={m.unitPlaceholder}
                    className="input"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="new-cost">
                    {m.unitCost}
                  </label>
                  <input
                    id="new-cost"
                    name="unit_cost"
                    inputMode="decimal"
                    required
                    className="input"
                  />
                </div>
              </div>
              <SubmitButton className="btn w-full sm:w-auto">
                {m.add}
              </SubmitButton>
            </InlineActionForm>
          </section>

          {materials.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
              {m.empty}
            </div>
          ) : (
            <ul className="divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface">
              {materials.map((x) => (
                <li key={x.id} className="px-4 py-3">
                  <InlineActionForm
                    action={updateMaterial.bind(null, x.id)}
                    compact
                  >
                    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_6rem_8rem_auto]">
                      <div className="col-span-2 sm:col-span-1">
                        <label className="sr-only" htmlFor={`name-${x.id}`}>
                          {m.name}
                        </label>
                        <input
                          id={`name-${x.id}`}
                          name="name"
                          required
                          maxLength={80}
                          defaultValue={x.name}
                          key={`n-${x.name}`}
                          className="input font-medium"
                        />
                        <span className="mt-1 block text-xs text-faint">
                          {m.usedIn(x.product_count)}
                        </span>
                      </div>
                      <div>
                        <label className="label" htmlFor={`unit-${x.id}`}>
                          {m.unit}
                        </label>
                        <input
                          id={`unit-${x.id}`}
                          name="unit"
                          maxLength={20}
                          defaultValue={x.unit}
                          key={`u-${x.unit}`}
                          className="input"
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor={`cost-${x.id}`}>
                          {m.unitCost}
                        </label>
                        <input
                          id={`cost-${x.id}`}
                          name="unit_cost"
                          inputMode="decimal"
                          required
                          defaultValue={Number(x.unit_cost).toFixed(2)}
                          key={`c-${x.unit_cost}`}
                          className="input"
                        />
                      </div>
                      <SubmitButton className="btn-secondary col-span-2 sm:col-span-1">
                        {m.save}
                      </SubmitButton>
                    </div>
                  </InlineActionForm>
                  {x.product_count === 0 && (
                    <InlineActionForm
                      action={deleteMaterial.bind(null, x.id)}
                      compact
                      hideOk
                    >
                      <ConfirmButton
                        message={t.confirm.deleteMaterial(x.name)}
                        confirmLabel={m.delete}
                        destructive
                        className="inline-flex min-h-9 cursor-pointer items-center px-1 text-xs font-medium text-muted hover:text-red-700"
                      >
                        {m.delete}
                      </ConfirmButton>
                    </InlineActionForm>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
