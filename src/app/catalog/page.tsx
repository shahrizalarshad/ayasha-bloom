import Image from "next/image";
import Link from "next/link";
import { BrandEmblem } from "@/components/BrandMark";
import { CatalogQuickOrder } from "@/components/CatalogQuickOrder";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_SETTINGS,
  SHOP_INSTAGRAM_URL,
  SHOP_WHATSAPP_FALLBACK,
  WRAP_COLORS,
  addDays,
  customOrderWhatsAppMessage,
  findEarliestAvailableDate,
  getProductAuditMeta,
  publicImageUrl,
  type Category,
  type Product,
  type ShopSettings,
} from "@/lib/catalog";
import { formatDate, formatRM, todayMY, whatsAppLink } from "@/lib/orders";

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
  const waPhone = settings.whatsapp_phone || SHOP_WHATSAPP_FALLBACK;
  const customWaHref = whatsAppLink(waPhone, customOrderWhatsAppMessage(lang));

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

  const faqs = [
    { q: c.faqRushQ, a: c.faqRushA(settings.lead_days) },
    { q: c.faqPackQ, a: c.faqPackA },
    { q: c.faqCardQ, a: c.faqCardA },
    { q: c.faqPayQ, a: c.faqPayA(settings.deposit_percent) },
  ];

  return (
    <div className="space-y-10 sm:space-y-12">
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
      <div className="max-w-3xl">
        <p className="eyebrow">{c.eyebrow}</p>
        <span aria-hidden="true" className="mt-3 block h-px w-8 bg-brand/45" />
        <h1 className="display mt-5 text-[2.5rem] leading-[1.03] text-brand sm:text-6xl">{c.hero}</h1>
        <p className="mt-4 max-w-2xl text-[1.1rem] leading-relaxed text-ink/85">{c.intro}</p>

        {/* Key Clarity Highlights */}
        <ul className="mt-5 flex flex-wrap gap-2 font-sans text-xs text-brand">
          {[c.highlightBrick, c.highlightPickup, c.highlightDelivery, c.highlightCard].map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-1.5 border border-brand/20 bg-surface/90 px-3 py-1.5 font-medium"
            >
              <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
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
        <ul className="grid grid-cols-1 gap-x-5 gap-y-10 min-[420px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-7 lg:grid-cols-4">
          {products.map((p, i) => {
            const img = publicImageUrl(p.image_path);
            const meta = getProductAuditMeta(p);
            const priceText = `${p.price_from ? t.common.from : ""}${formatRM(p.price)}`;
            return (
              <li key={p.id} className="flex flex-col">
                <Link href={`/catalog/${p.slug}`} className="group block flex-1">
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
                    <span className="absolute right-2 bottom-2 bg-surface/95 px-2 py-0.5 font-sans text-[10px] font-medium tracking-[0.06em] text-brand">
                      {c.approxSize(meta.sizeCm)}
                    </span>
                  </div>
                  <div className="mt-3.5 text-center">
                    <div className="display text-[1.35rem] leading-tight text-brand group-hover:text-brand-dark sm:text-[1.5rem]">
                      {p.name}
                    </div>
                    <div className="tag mt-1 text-[10.5px] text-muted">{priceText}</div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1 font-sans text-[10px] text-muted">
                      <span className="rounded bg-surface px-2 py-0.5 border border-line/80">{c.brickBadge}</span>
                      {meta.hasPlushieNote && (
                        <span className="rounded border border-brand/25 bg-brand-soft px-2 py-0.5 font-medium text-brand">
                          {c.plushieTag}
                        </span>
                      )}
                    </div>
                    {meta.isThumbelina && (
                      <p className="mt-1.5 font-sans text-[11px] leading-snug text-muted">{c.thumbelinaMix}</p>
                    )}
                  </div>
                </Link>

                <div className="mt-auto pt-1">
                  <CatalogQuickOrder
                    productName={p.name}
                    priceText={priceText}
                    whatsappPhone={waPhone}
                    variant="card"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Wrapping Colours (Fixed Shop Stock Swatches) & Add-Ons Section */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div id="wrapping" className="border border-line bg-surface p-6 sm:p-7">
          <p className="eyebrow">{c.wrapSectionEyebrow}</p>
          <h2 className="display mt-2 text-[1.8rem] leading-tight text-brand">{c.wrapSectionTitle}</h2>
          <p className="mt-2 font-sans text-sm leading-relaxed text-muted">{c.wrapSectionIntro}</p>

          <ul className="mt-5 grid grid-cols-2 gap-2.5 font-sans sm:grid-cols-3">
            {WRAP_COLORS.map((swatch) => (
              <li
                key={swatch.id}
                className="flex items-center gap-2.5 rounded border border-line bg-canvas/70 px-3 py-2.5 text-xs font-medium text-ink"
              >
                <span
                  aria-hidden="true"
                  className={`size-5 shrink-0 rounded-full ${swatch.light ? "border border-ink/25" : "border border-black/10"}`}
                  style={{ backgroundColor: swatch.hex }}
                />
                <span>{swatch.name}</span>
              </li>
            ))}
          </ul>

          <p className="mt-4 font-sans text-xs text-faint">{c.wrapSectionNote}</p>
        </div>

        <div id="addons" className="border border-line bg-surface p-6 sm:p-7">
          <p className="eyebrow">{c.addonsSectionEyebrow}</p>
          <h2 className="display mt-2 text-[1.8rem] leading-tight text-brand">{c.addonsSectionTitle}</h2>
          <p className="mt-2 font-sans text-sm leading-relaxed text-muted">{c.addonsSectionIntro}</p>

          <ul className="mt-5 divide-y divide-line-soft font-sans">
            <li className="flex items-start justify-between gap-3 py-3 first:pt-0">
              <div>
                <div className="text-sm font-semibold text-ink">{c.addonGerberaTitle}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{c.addonGerberaDesc}</p>
              </div>
              <span className="shrink-0 rounded border border-brand/25 bg-brand-soft px-2.5 py-1 text-[10.5px] font-medium text-brand">
                {c.addonGerberaPrice}
              </span>
            </li>
            <li className="flex items-start justify-between gap-3 py-3">
              <div>
                <div className="text-sm font-semibold text-ink">{c.addonPlushieTitle}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{c.addonPlushieDesc}</p>
              </div>
              <span className="shrink-0 rounded border border-brand/25 bg-brand-soft px-2.5 py-1 text-[10.5px] font-medium text-brand">
                {c.addonPlushiePrice}
              </span>
            </li>
            <li className="flex items-start justify-between gap-3 pt-3">
              <div>
                <div className="text-sm font-semibold text-ink">{c.addonCardTitle}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{c.addonCardDesc}</p>
              </div>
              <span className="shrink-0 rounded border border-brand/20 bg-canvas px-2.5 py-1 text-[10.5px] font-semibold text-brand">
                {c.addonCardPrice}
              </span>
            </li>
          </ul>
        </div>
      </section>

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

      {/* 4-Item Quick FAQ Block */}
      <section id="faq" className="space-y-4">
        <div>
          <p className="eyebrow">{c.faqEyebrow}</p>
          <h2 className="display mt-2 text-[1.95rem] leading-tight text-brand sm:text-[2.2rem]">{c.faqTitle}</h2>
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          {faqs.map((item) => (
            <div key={item.q} className="border border-line bg-surface p-5 font-sans">
              <dt className="text-sm font-semibold text-brand">{item.q}</dt>
              <dd className="mt-1.5 text-xs leading-relaxed text-muted">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Direct WhatsApp & Instagram Custom Order Strip */}
      <section className="border border-brand/25 bg-surface p-6 text-center sm:p-8">
        <p className="eyebrow">{c.customEyebrow}</p>
        <h2 className="display mt-2 text-[1.85rem] leading-tight text-brand sm:text-[2.2rem]">{c.customTitle}</h2>
        <p className="mx-auto mt-2 max-w-xl font-sans text-sm leading-relaxed text-muted">{c.customIntro}</p>
        <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          <a
            href={customWaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn w-full bg-[#1f8f4e] text-white hover:bg-[#187540] sm:w-auto"
          >
            {c.customWaBtn}
          </a>
          <a
            href={SHOP_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary w-full sm:w-auto"
          >
            {c.customIgBtn} ↗
          </a>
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
