import Image from "next/image";
import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { InlineActionForm } from "@/components/InlineActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl, type Category, type Product } from "@/lib/catalog";
import { formatRM } from "@/lib/orders";
import { addCategory, deleteCategory, toggleProduct } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const [supabase, { t }] = await Promise.all([createClient(), getT()]);
  const [{ data: productData, error }, { data: categoryData }, { data: costData, error: costErr }] = await Promise.all([
    supabase.from("products").select("*").order("sort").order("name"),
    supabase.from("product_categories").select("*").order("sort").order("name"),
    supabase.from("product_costs").select("product_id, material_cost"),
  ]);
  const products = (productData ?? []) as Product[];
  const categories = (categoryData ?? []) as Category[];
  const pt = t.products;
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const costOf = new Map((costData ?? []).map((c) => [String(c.product_id), Number(c.material_cost)]));

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-[32px] leading-none font-semibold">{pt.title}</h1>
          <p className="mt-2 text-sm text-muted">
            {pt.shownIn}{" "}
            <Link href="/catalog" target="_blank" rel="noopener noreferrer" className="font-medium text-brand hover:underline">
              {pt.catalogLink}
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Link href="/products/materials" className="btn-secondary btn-sm">
            {t.materials.link}
          </Link>
          <Link href="/products/new" className="btn btn-sm">
            {pt.newBtn}
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {pt.readError(error.message)}
        </p>
      )}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          {pt.emptyBefore} <span className="font-medium text-ink">{pt.newBtn}</span> {pt.emptyAfter}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => {
            const img = publicImageUrl(p.image_path);
            return (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
                <Link href={`/products/${p.id}`} className="group block flex-1">
                  <div className="relative aspect-[4/5] overflow-hidden bg-canvas">
                    {img ? (
                      <Image
                        src={img}
                        alt={p.name}
                        fill
                        sizes="(min-width: 1024px) 25vw, 50vw"
                        className="object-cover transition duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="grid size-full place-items-center text-xs text-faint">{t.common.noImage}</div>
                    )}
                    {!p.active && (
                      <span className="absolute top-2 left-2 rounded-full bg-ink/80 px-2.5 py-0.5 text-[11px] font-medium text-white">
                        {pt.hidden}
                      </span>
                    )}
                  </div>
                  <div className="px-3 pt-2.5 pb-2">
                    <div className="truncate text-[15px] font-semibold">{p.name}</div>
                    <div className="truncate text-xs text-muted">
                      {(p.category_id && catName.get(p.category_id)) || t.common.noCategory}
                    </div>
                    <div className="mt-1 text-sm font-medium text-brand">
                      {p.price_from && t.common.from}
                      {formatRM(p.price)}
                    </div>
                    {!costErr && (
                      <div className={`text-xs ${costOf.has(p.id) ? "text-muted" : "text-terracotta"}`}>
                        {costOf.has(p.id) ? t.profit.costShort(formatRM(costOf.get(p.id))) : t.profit.noCostShort}
                      </div>
                    )}
                  </div>
                </Link>
                <InlineActionForm
                  action={toggleProduct.bind(null, p.id, !p.active)}
                  compact
                  hideOk
                  className="border-t border-line-soft px-3 py-1"
                >
                  <SubmitButton className="flex min-h-10 w-full cursor-pointer items-center justify-start text-xs font-medium text-muted transition hover:text-brand disabled:opacity-50">
                    {p.active ? pt.hide : pt.show}
                  </SubmitButton>
                </InlineActionForm>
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
              <li
                key={c.id}
                className="flex min-h-11 items-center gap-1 rounded-full border border-line py-1 pr-1 pl-3.5 text-sm"
              >
                <span>{c.name}</span>
                <InlineActionForm action={deleteCategory.bind(null, c.id)} compact hideOk>
                  <ConfirmButton
                    message={t.confirm.deleteCategory(c.name)}
                    confirmLabel={t.common.remove}
                    destructive
                    className="grid size-9 cursor-pointer place-items-center rounded-full text-base text-faint transition hover:bg-red-50 hover:text-red-700"
                    aria-label={pt.deleteCategory(c.name)}
                    title={pt.deleteCategoryHint}
                  >
                    ×
                  </ConfirmButton>
                </InlineActionForm>
              </li>
            ))}
          </ul>
        )}
        <InlineActionForm action={addCategory} resetOnSuccess>
          <div className="flex gap-2">
            <input name="name" required placeholder={pt.categoryPlaceholder} className="input" />
            <SubmitButton className="btn-secondary shrink-0">{t.common.add}</SubmitButton>
          </div>
        </InlineActionForm>
      </section>
    </div>
  );
}
