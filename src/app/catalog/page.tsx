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
    <div className="space-y-7">
      {/* Availability Trust Ribbon */}
      {settings.accepting_orders && shortSlot ? (
        <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-sage/20 bg-sage-soft px-4 py-2.5 text-xs font-medium text-sage">
          <span className="inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-sage" aria-hidden="true" />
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
      <div className="max-w-xl">
        <p className="eyebrow">{c.eyebrow}</p>
        <h1 className="mt-2 font-serif text-[38px] leading-[1.04] font-semibold sm:text-[52px]">{c.hero}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">{c.intro}</p>
      </div>

      {/* Interactive 3D Bouquet Builder Banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-brand/20 bg-gradient-to-r from-brand-soft/80 via-surface to-canvas p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-1">
          <p className="eyebrow text-brand">{t.builder.eyebrow}</p>
          <p className="font-serif text-xl font-semibold text-ink sm:text-2xl">{t.builder.catalogCtaTitle}</p>
          <p className="text-xs leading-relaxed text-muted sm:text-sm">{t.builder.catalogCtaDesc}</p>
        </div>
        <Link href="/catalog/builder" className="btn shrink-0 text-sm">
          <span>{t.builder.catalogCtaButton}</span>
          <span aria-hidden="true">→</span>
        </Link>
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
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
          {products.map((p, i) => {
            const img = publicImageUrl(p.image_path);
            return (
              <li key={p.id}>
                <Link href={`/catalog/${p.slug}`} className="group block">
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
                      <div className="grid size-full place-items-center">
                        <BrandEmblem className="size-12 opacity-30" />
                      </div>
                    )}
                    {p.price_from && (
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-surface/90 px-2.5 py-0.5 text-[11px] font-medium text-ink shadow-xs backdrop-blur-xs">
                        {c.customisable}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 px-0.5">
                    <div className="text-[15px] leading-snug font-medium text-ink group-hover:text-brand">{p.name}</div>
                    <div className="mt-0.5 text-sm font-medium text-brand">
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
      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-3 sm:divide-x sm:divide-line-soft sm:p-5">
        <div className="sm:pr-4">
          <div className="text-sm font-semibold text-ink">{c.trustEternalTitle}</div>
          <div className="mt-0.5 text-xs text-muted">{c.trustEternalSub}</div>
        </div>
        <div className="border-t border-line-soft pt-3 sm:border-t-0 sm:px-5 sm:pt-0">
          <div className="text-sm font-semibold text-ink">{c.trustCardTitle}</div>
          <div className="mt-0.5 text-xs text-muted">{c.trustCardSub}</div>
        </div>
        <div className="border-t border-line-soft pt-3 sm:border-t-0 sm:pl-5 sm:pt-0">
          <div className="text-sm font-semibold text-ink">{c.trustDepositTitle(settings.deposit_percent)}</div>
          <div className="mt-0.5 text-xs text-muted">{c.trustDepositSub}</div>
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
      className={`flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition ${
        on ? "border-brand bg-brand text-white" : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
}
