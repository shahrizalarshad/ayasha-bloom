"use client";

import { useActionState, useEffect, useState } from "react";
import type { ActionResult } from "@/lib/actionState";
import { slugify, type Category, type Product } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { submitWith } from "@/lib/useFormSubmit";

type Props = {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  product?: Product;
  imageUrl?: string | null;
  categories: Category[];
};

export function ProductForm({ action, product, imageUrl, categories }: Props) {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(action, {});
  const [name, setName] = useState(product?.name ?? "");
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [slug, setSlug] = useState(product?.slug ?? "");
  const { t } = useT();
  const f = t.productForm;
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [removeExisting, setRemoveExisting] = useState(false);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const preview = localPreview ?? (removeExisting ? null : (imageUrl ?? null));

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <section className="card space-y-3">
          <h2 className="section-title">{f.image}</h2>
          <div className="aspect-[4/5] overflow-hidden rounded-xl border border-line bg-canvas">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-sm text-faint">{t.common.noImage}</div>
            )}
          </div>
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="file-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setLocalPreview(URL.createObjectURL(file));
                setRemoveExisting(false);
              } else {
                setLocalPreview(null);
              }
            }}
          />
          {imageUrl && !localPreview && (
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                name="remove_image"
                checked={removeExisting}
                onChange={(e) => setRemoveExisting(e.target.checked)}
                className="size-4 accent-brand"
              />
              {f.removeImage}
            </label>
          )}
          <p className="text-xs text-faint">{f.imageHint}</p>
        </section>

        <section className="card space-y-4">
          <div>
            <label className="label" htmlFor="name">
              {f.name}
            </label>
            <input
              id="name"
              name="name"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              placeholder={f.namePlaceholder}
              className="input"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="category_id">
                {f.category}
              </label>
              <select id="category_id" name="category_id" defaultValue={product?.category_id ?? ""} className="input">
                <option value="">{t.common.noCategory}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="price">
                {f.price}
              </label>
              <input
                id="price"
                name="price"
                inputMode="decimal"
                required
                defaultValue={product ? String(product.price) : ""}
                className="input"
              />
            </div>
          </div>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="price_from" defaultChecked={product?.price_from} className="size-4 accent-brand" />
            {f.priceFrom}
          </label>
          <div>
            <label className="label" htmlFor="description">
              {f.description}
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              defaultValue={product?.description ?? ""}
              placeholder={f.descriptionPlaceholder}
              className="input"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="slug">
                {f.slug}
              </label>
              <input
                id="slug"
                name="slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                className="input"
              />
              <p className="mt-1 truncate text-xs text-faint">/catalog/{slug || "…"}</p>
            </div>
            <div>
              <label className="label" htmlFor="sort">
                {f.sort}
              </label>
              <input id="sort" name="sort" type="number" defaultValue={product?.sort ?? 0} className="input" />
              <p className="mt-1 text-xs text-faint">{f.sortHint}</p>
            </div>
          </div>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="size-4 accent-brand" />
            {f.active}
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} className="size-4 accent-brand" />
            {f.featured}
          </label>
          <fieldset className="space-y-3 border-t border-line pt-4">
            <legend className="section-title">{f.specTitle}</legend>
            <p className="text-xs text-faint">{f.specHint}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="spec_style">
                  {f.specStyle}
                </label>
                <input
                  id="spec_style"
                  name="spec_style"
                  defaultValue={product?.spec_style ?? ""}
                  placeholder={f.specStylePlaceholder}
                  className="input"
                />
              </div>
              <div>
                <label className="label" htmlFor="spec_wrap">
                  {f.specWrap}
                </label>
                <input
                  id="spec_wrap"
                  name="spec_wrap"
                  defaultValue={product?.spec_wrap ?? ""}
                  placeholder={f.specWrapPlaceholder}
                  className="input"
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="spec_choose">
                {f.specChoose}
              </label>
              <input
                id="spec_choose"
                name="spec_choose"
                defaultValue={product?.spec_choose ?? ""}
                placeholder={f.specChoosePlaceholder}
                className="input"
              />
            </div>
          </fieldset>
        </section>
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <div className="sticky bottom-[calc(3.8rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <button className="btn w-full lg:w-auto" disabled={pending}>
          {pending ? t.common.saving : f.save}
        </button>
      </div>
    </form>
  );
}
