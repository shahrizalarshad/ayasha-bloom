import Link from "next/link";
import { ProductForm } from "@/components/ProductForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/catalog";
import { saveProduct } from "../actions";

export default async function NewProductPage() {
  const supabase = await createClient();
  const { t } = await getT();
  const { data } = await supabase.from("product_categories").select("*").order("sort").order("name");
  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/products" className="inline-flex min-h-10 items-center text-sm font-medium text-muted hover:text-ink">
        {t.products.back}
      </Link>
      <h1 className="font-serif text-[32px] leading-none font-semibold">{t.products.newTitle}</h1>
      <ProductForm action={saveProduct.bind(null, null)} categories={(data ?? []) as Category[]} />
    </div>
  );
}
