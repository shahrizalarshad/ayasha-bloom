import Image from "next/image";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { publicImageUrl, type Category, type Product } from "@/lib/catalog";
import { formatRM } from "@/lib/orders";

type SearchParams = Promise<{ k?: string }>;

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const { k } = await searchParams;
  const supabase = await createClient();
  const [{ data: productData }, { data: categoryData }] = await Promise.all([
    supabase.from("products").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("product_categories").select("*").order("sort").order("name"),
  ]);
  const { t } = await getT();
  const c = t.catalog;
  const all = (productData ?? []) as Product[];
  const usedCats = new Set(all.map((p) => p.category_id));
  const categories = ((categoryData ?? []) as Category[]).filter((c) => usedCats.has(c.id));
  const products = k ? all.filter((p) => p.category_id === k) : all;

  return (
    <div className="space-y-6">
      <div className="max-w-xl">
        <p className="eyebrow">{c.eyebrow}</p>
        <h1 className="mt-2 font-serif text-[36px] leading-[1.05] font-semibold sm:text-[48px]">
          {c.hero}
        </h1>
        <p className="mt-3 text-[15px] text-muted">{c.intro}</p>
      </div>

      {categories.length > 1 && (
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label={c.categories}>
          <Chip href="/katalog" on={!k} label={t.common.all} />
          {categories.map((cat) => (
            <Chip key={cat.id} href={`/katalog?k=${cat.id}`} on={k === cat.id} label={cat.name} />
          ))}
        </nav>
      )}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-16 text-center text-sm text-muted">
          {c.empty}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
          {products.map((p, i) => {
            const img = publicImageUrl(p.image_path);
            return (
              <li key={p.id}>
                <Link href={`/katalog/${p.slug}`} className="group block">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-line-soft">
                    {img ? (
                      <Image
                        src={img}
                        alt={p.name}
                        fill
                        priority={i < 4}
                        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                        className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="grid size-full place-items-center font-serif text-2xl text-faint">AB</div>
                    )}
                  </div>
                  <div className="mt-2.5 px-0.5">
                    <div className="text-[15px] leading-snug font-medium">{p.name}</div>
                    <div className="mt-0.5 text-sm text-brand">
                      {p.price_from && t.common.from}
                      {formatRM(p.price)}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Chip({ href, on, label }: { href: string; on: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition ${
        on ? "border-brand bg-brand text-white" : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
}
