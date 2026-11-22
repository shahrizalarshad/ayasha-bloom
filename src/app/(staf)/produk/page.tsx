import Image from "next/image";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl, type Category, type Product } from "@/lib/catalog";
import { formatRM } from "@/lib/orders";
import { addCategory, deleteCategory, toggleProduct } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const supabase = await createClient();
  const [{ data: productData, error }, { data: categoryData }] = await Promise.all([
    supabase.from("products").select("*").order("sort").order("name"),
    supabase.from("product_categories").select("*").order("sort").order("name"),
  ]);
  const products = (productData ?? []) as Product[];
  const categories = (categoryData ?? []) as Category[];
  const { t } = await getT();
  const pt = t.products;
  const catName = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-[32px] leading-none font-semibold">{pt.title}</h1>
          <p className="mt-2 text-sm text-muted">
            {pt.shownIn}{" "}
            <Link href="/katalog" target="_blank" className="font-medium text-brand">
              {pt.catalogLink}
            </Link>
          </p>
        </div>
        <Link href="/produk/baru" className="btn btn-sm">
          {pt.newBtn}
        </Link>
      </div>

      {error && <p className="text-sm text-red-700">{pt.readError(error.message)}</p>}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          {pt.emptyBefore} <span className="font-medium text-ink">{pt.newBtn}</span> {pt.emptyAfter}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => {
            const img = publicImageUrl(p.image_path);
            return (
              <li key={p.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <Link href={`/produk/${p.id}`} className="block">
                  <div className="relative aspect-square bg-canvas">
                    {img ? (
                      <Image src={img} alt={p.name} fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                    ) : (
                      <div className="grid size-full place-items-center text-xs text-faint">{t.common.noImage}</div>
                    )}
                    {!p.active && (
                      <span className="absolute top-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-medium text-white">
                        {pt.hidden}
                      </span>
                    )}
                  </div>
                  <div className="px-3 pt-2.5">
                    <div className="truncate text-[15px] font-semibold">{p.name}</div>
                    <div className="truncate text-xs text-muted">
                      {(p.category_id && catName.get(p.category_id)) || t.common.noCategory}
                    </div>
                    <div className="mt-1 text-sm font-medium text-brand">
                      {p.price_from && t.common.from}
                      {formatRM(p.price)}
                    </div>
                  </div>
                </Link>
                <form action={toggleProduct.bind(null, p.id, !p.active)} className="px-3 pt-1 pb-3">
                  <button className="text-xs font-medium text-muted hover:text-brand">
                    {p.active ? pt.hide : pt.show}
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <section className="card max-w-xl">
        <h2 className="section-title">{pt.categories}</h2>
        {categories.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center gap-1 rounded-full border border-line py-1 pr-1 pl-3 text-sm">
                {c.name}
                <form action={deleteCategory.bind(null, c.id)}>
                  <ConfirmButton
                    message={t.confirm.deleteCategory(c.name)}
                    className="grid size-6 place-items-center rounded-full text-faint hover:bg-red-50 hover:text-red-700"
                    aria-label={pt.deleteCategory(c.name)}
                    title={pt.deleteCategoryHint}
                  >
                    ×
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addCategory} className="flex gap-2">
          <input name="name" required placeholder={pt.categoryPlaceholder} className="input" />
          <button className="btn-secondary shrink-0">{t.common.add}</button>
        </form>
      </section>
    </div>
  );
}
