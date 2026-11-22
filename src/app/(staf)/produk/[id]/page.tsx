import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/ProductForm";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl, type Category, type Product } from "@/lib/catalog";
import { deleteProduct, saveProduct } from "../actions";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("product_categories").select("*").order("sort").order("name"),
  ]);
  if (!data) notFound();
  const product = data as Product;

  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/produk" className="inline-block text-sm font-medium text-muted hover:text-ink">
        ← Produk
      </Link>
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-serif text-[32px] leading-none font-semibold">{product.name}</h1>
        {product.active && (
          <Link href={`/katalog/${product.slug}`} target="_blank" className="text-sm font-medium text-brand">
            Lihat di katalog ↗
          </Link>
        )}
      </div>
      <ProductForm
        action={saveProduct.bind(null, id)}
        product={product}
        imageUrl={publicImageUrl(product.image_path)}
        categories={(cats ?? []) as Category[]}
      />
      <details className="border-t border-line pt-4">
        <summary className="cursor-pointer text-sm font-medium text-red-700">Padam produk ini</summary>
        <form action={deleteProduct.bind(null, id)} className="mt-3 flex items-center gap-3">
          <button className="btn-secondary btn-sm border-red-200 text-red-700">Ya, padam</button>
          <p className="text-xs text-faint">Order lama yang guna produk ini tidak terjejas. Tip: &quot;Sorok&quot; jika mungkin dijual semula.</p>
        </form>
      </details>
    </div>
  );
}
