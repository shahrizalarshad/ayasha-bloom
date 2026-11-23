import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CostItemForm } from "@/components/CostItemForm";
import { InlineActionForm } from "@/components/InlineActionForm";
import { ProductForm } from "@/components/ProductForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl, type Category, type Product } from "@/lib/catalog";
import { formatRM, marginPercent } from "@/lib/orders";
import { addCostItem, deleteCostItem, deleteProduct, saveProduct } from "../actions";

type CostItem = { id: string; label: string; amount: number };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [supabase, { t }] = await Promise.all([createClient(), getT()]);
  const [{ data }, { data: cats }, { data: costData, error: costErr }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_categories").select("*").order("sort").order("name"),
    supabase.from("product_cost_items").select("id, label, amount").eq("product_id", id).order("created_at"),
  ]);
  if (!data) notFound();
  const product = data as Product;
  const pt = t.products;
  const pf = t.profit;
  const costItems = (costData ?? []) as CostItem[];
  const costTotal = costItems.reduce((sum, c) => sum + Number(c.amount), 0);
  const estProfit = Number(product.price) - costTotal;
  const margin = marginPercent(estProfit, product.price);

  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/products" className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink">
        {pt.back}
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-serif text-[32px] leading-none font-semibold">{product.name}</h1>
        {product.active && (
          <Link
            href={`/catalog/${product.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center text-sm font-medium text-brand hover:underline"
          >
            {pt.viewInCatalog}
          </Link>
        )}
      </div>
      <ProductForm
        action={saveProduct.bind(null, id)}
        product={product}
        imageUrl={publicImageUrl(product.image_path)}
        categories={(cats ?? []) as Category[]}
      />
      {!costErr && (
        <section className="card max-w-xl">
          <h2 className="section-title">{pf.productCosts}</h2>
          <p className="-mt-1 mb-3 text-xs text-muted">{pf.productCostsHint}</p>
          {costItems.length === 0 ? (
            <p className="mb-3 text-sm text-faint">{pf.productCostsEmpty}</p>
          ) : (
            <dl className="mb-3 text-sm">
              {costItems.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 py-0.5">
                  <dt className="min-w-0 truncate">{c.label}</dt>
                  <dd className="flex shrink-0 items-center gap-1">
                    {formatRM(c.amount)}
                    <InlineActionForm action={deleteCostItem.bind(null, id, c.id)} compact hideOk>
                      <ConfirmButton
                        message={t.confirm.deleteCostItem(c.label)}
                        confirmLabel={t.common.remove}
                        destructive
                        className="grid size-9 cursor-pointer place-items-center rounded-full text-base text-faint transition hover:bg-red-50 hover:text-red-700"
                        aria-label={`${t.common.remove} ${c.label}`}
                      >
                        ×
                      </ConfirmButton>
                    </InlineActionForm>
                  </dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between border-t border-line-soft pt-1.5 font-semibold">
                <dt>{pf.productCostTotal}</dt>
                <dd className="pr-10">{formatRM(costTotal)}</dd>
              </div>
              <div className={`flex justify-between py-0.5 font-semibold ${estProfit < 0 ? "text-red-700" : "text-sage"}`}>
                <dt>
                  {pf.productProfit}
                  {margin !== null && <span className="ml-1.5 text-xs font-medium">({pf.marginOf(margin)})</span>}
                </dt>
                <dd className="pr-10">
                  {product.price_from && t.common.from}
                  {formatRM(estProfit)}
                </dd>
              </div>
            </dl>
          )}
          <CostItemForm action={addCostItem.bind(null, id)} variant="material" />
        </section>
      )}
      <section className="border-t border-line pt-4">
        <InlineActionForm action={deleteProduct.bind(null, id)} hideOk>
          <div className="flex flex-wrap items-center gap-3">
            <ConfirmButton
              message={t.confirm.deleteProduct(product.name)}
              confirmLabel={pt.deleteYes}
              destructive
              className="btn-secondary btn-sm border-red-200 text-red-700 hover:bg-red-50"
            >
              {pt.deleteThis}
            </ConfirmButton>
            <p className="text-xs text-faint">{pt.deleteHint}</p>
          </div>
        </InlineActionForm>
      </section>
    </div>
  );
}
