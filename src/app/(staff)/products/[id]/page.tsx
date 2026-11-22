import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { InlineActionForm } from "@/components/InlineActionForm";
import { ProductForm } from "@/components/ProductForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl, type Category, type Product } from "@/lib/catalog";
import { deleteProduct, saveProduct } from "../actions";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [supabase, { t }] = await Promise.all([createClient(), getT()]);
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_categories").select("*").order("sort").order("name"),
  ]);
  if (!data) notFound();
  const product = data as Product;
  const pt = t.products;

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
