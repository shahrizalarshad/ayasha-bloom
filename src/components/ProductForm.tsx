"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/app/(staf)/orders/actions";
import { slugify, type Category, type Product } from "@/lib/catalog";
import { submitWith } from "@/lib/useFormSubmit";

type Props = {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  product?: Product;
  imageUrl?: string | null;
  categories: Category[];
};

export function ProductForm({ action, product, imageUrl, categories }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const [name, setName] = useState(product?.name ?? "");
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [preview, setPreview] = useState<string | null>(imageUrl ?? null);

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <section className="card space-y-3">
          <h2 className="section-title">Gambar</h2>
          <div className="aspect-square overflow-hidden rounded-xl border border-line bg-canvas">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-sm text-faint">Tiada gambar</div>
            )}
          </div>
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="file-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setPreview(URL.createObjectURL(f));
            }}
          />
          <p className="text-xs text-faint">JPG, PNG atau WebP, bawah 5MB. Gambar segi empat paling cantik.</p>
        </section>

        <section className="card space-y-4">
          <div>
            <label className="label" htmlFor="name">
              Nama produk *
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
              placeholder="Contoh: Rose 12 kuntum"
              className="input"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="category_id">
                Kategori
              </label>
              <select id="category_id" name="category_id" defaultValue={product?.category_id ?? ""} className="input">
                <option value="">Tiada kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="price">
                Harga (RM) *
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
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="price_from" defaultChecked={product?.price_from} className="size-4 accent-brand" />
            Papar sebagai &quot;dari RM…&quot; (harga ikut pilihan pelanggan)
          </label>
          <div>
            <label className="label" htmlFor="description">
              Penerangan
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              defaultValue={product?.description ?? ""}
              placeholder="Saiz, bilangan bunga, warna yang boleh dipilih…"
              className="input"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="slug">
                Pautan (slug)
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
              <p className="mt-1 truncate text-xs text-faint">/katalog/{slug || "…"}</p>
            </div>
            <div>
              <label className="label" htmlFor="sort">
                Susunan
              </label>
              <input id="sort" name="sort" type="number" defaultValue={product?.sort ?? 0} className="input" />
              <p className="mt-1 text-xs text-faint">Nombor kecil keluar dulu.</p>
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="size-4 accent-brand" />
            Papar dalam katalog
          </label>
        </section>
      </div>

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>
      )}
      <div className="sticky bottom-[calc(3.8rem+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <button className="btn w-full lg:w-auto" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan produk"}
        </button>
      </div>
    </form>
  );
}
