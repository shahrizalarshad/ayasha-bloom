import Image from "next/image";
import Link from "next/link";
import { BrandEmblem } from "@/components/BrandMark";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_SETTINGS,
  addDays,
  findEarliestAvailableDate,
  publicImageUrl,
  type Category,
  type Product,
  type ShopSettings,
} from "@/lib/catalog";
import { formatDate, formatRM, todayMY } from "@/lib/orders";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ category?: string; k?: string }>;

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const { category, k } = await searchParams;
  const activeCat = category ?? k;
  const [supabase, { lang, t }] = await Promise.all([createClient(), getT()]);
  const today = todayMY();

  const [{ data: productData }, { data: categoryData }, { data: settingsData }, { data: closedData }, { data: fullData }] =
    await Promise.all([
      supabase.from("products").select("*").eq("active", true).order("sort").order("name"),
      supabase.from("product_categories").select("*").order("sort").order("name"),
      supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("closed_dates").select("day").gte("day", today),
      supabase.rpc("public_full_dates", { p_from: today, p_to: addDays(today, 120) }),
    ]);

  const c = t.catalog;
  const settings = { ...DEFAULT_SETTINGS, ...(settingsData ?? {}) } as ShopSettings;
  const all = (productData ?? []) as Product[];
  const usedCats = new Set(all.map((p) => p.category_id));
  const categories = ((categoryData ?? []) as Category[]).filter((cat) => usedCats.has(cat.id));
  const products = activeCat ? all.filter((p) => p.category_id === activeCat) : all;

  const blocked = [
    ...((closedData ?? []) as { day: string }[]).map((row) => row.day),
    ...((fullData ?? []) as string[]),
  ];
  const minDate = addDays(today, settings.lead_days);
  const earliestSlot = settings.accepting_orders
    ? findEarliestAvailableDate(minDate, addDays(today, 120), blocked)
    : null;
  const thisYear = today.slice(0, 4);
  const shortSlot = earliestSlot ? formatDate(earliestSlot, lang).replace(` ${thisYear}`, "") : null;

  return (
    <div className="space-y-9">
      {/* Availability Trust Ribbon */}
      {settings.accepting_orders && shortSlot ? (
        <div className="tag inline-flex flex-wrap items-center gap-x-3 gap-y-1 border border-brand/25 bg-surface px-4 py-2.5 text-[10px] text-brand">
          <span className="inline-flex items-center gap-2">
            <span className="size-1.5 bg-brand" aria-hidden="true" />
            <span>{c.nextOpenSlot(shortSlot)}</span>
          </span>
          <span className="opacity-70" aria-hidden="true">
            ·
          </span>
          <span className="opacity-85">{c.leadDays(settings.lead_days)}</span>
        </div>
      ) : !settings.accepting_orders ? (
        <div className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">{c.closed}</div>
      ) : null}

      {/* Editorial Hero */}
      <div className="max-w-2xl">
        <p className="eyebrow">{c.eyebrow}</p>
        <span aria-hidden="true" className="mt-3 block h-px w-8 bg-brand/45" />
        <h1 className="display mt-5 text-[2.6rem] leading-[1.02] text-brand sm:text-6xl">{c.hero}</h1>
        <p className="mt-4 max-w-xl text-[1.12rem] leading-relaxed text-ink/85">{c.intro}</p>
      </div>


      {/* Category / Occasion Chips */}
      {categories.length > 1 && (
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label={c.categories}>
          <Chip href="/catalog" on={!activeCat} label={t.common.all} />
          {categories.map((cat) => (
            <Chip key={cat.id} href={`/catalog?category=${cat.id}`} on={activeCat === cat.id} label={cat.name} />
          ))}
        </nav>
      )}

      {/* 4:5 Editorial Lookbook Grid */}
      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-16 text-center text-sm text-muted">
          {c.empty}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-7 lg:grid-cols-4">
          {products.map((p, i) => {
            const img = publicImageUrl(p.image_path);
            return (
              <li key={p.id}>
                <Link href={`/catalog/${p.slug}`} className="group block">
                  <div className="relative aspect-[4/5] overflow-hidden border-[6px] border-surface bg-line-soft shadow-[0_22px_44px_-22px_rgba(94,25,49,0.38)]">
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
                      <div className="grid size-full place-items-center">
                        <BrandEmblem className="size-12 opacity-30" />
                      </div>
                    )}
                    {p.price_from && (
                      <span className="tag absolute top-2.5 left-2.5 bg-surface/95 px-2.5 py-1 text-[9px] text-brand">
                        {c.customisable}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 text-center">
                    <div className="display text-[1.4rem] leading-tight text-brand group-hover:text-brand-dark sm:text-[1.55rem]">{p.name}</div>
                    <div className="tag mt-1.5 text-[10.5px] text-muted">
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

      {/* Brand Trust Strip */}
      <section className="grid grid-cols-1 gap-4 border border-line bg-surface p-6 sm:grid-cols-3 sm:divide-x sm:divide-line sm:p-8">
        <div className="sm:pr-4">
          <div className="display text-[1.35rem] leading-tight text-brand">{c.trustEternalTitle}</div>
          <div className="mt-1 text-[0.98rem] text-muted">{c.trustEternalSub}</div>
        </div>
        <div className="border-t border-line-soft pt-3 sm:border-t-0 sm:px-5 sm:pt-0">
          <div className="display text-[1.35rem] leading-tight text-brand">{c.trustCardTitle}</div>
          <div className="mt-1 text-[0.98rem] text-muted">{c.trustCardSub}</div>
        </div>
        <div className="border-t border-line-soft pt-3 sm:border-t-0 sm:pl-5 sm:pt-0">
          <div className="display text-[1.35rem] leading-tight text-brand">{c.trustDepositTitle(settings.deposit_percent)}</div>
          <div className="mt-1 text-[0.98rem] text-muted">{c.trustDepositSub}</div>
        </div>
      </section>
    </div>
  );
}

function Chip({ href, on, label }: { href: string; on: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`tag flex h-10 shrink-0 items-center border px-4 text-[10.5px] transition ${
        on ? "border-brand bg-brand text-canvas" : "border-brand/30 bg-transparent text-brand hover:border-brand"
      }`}
    >
      {label}
    </Link>
  );
}
