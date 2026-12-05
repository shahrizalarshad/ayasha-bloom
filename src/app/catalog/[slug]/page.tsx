import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandEmblem } from "@/components/BrandMark";
import { CatalogQuickOrder } from "@/components/CatalogQuickOrder";
import { CustomerOrderForm } from "@/components/CustomerOrderForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_SETTINGS,
  SHOP_WHATSAPP_FALLBACK,
  addDays,
  getProductAuditMeta,
  productJsonLd,
  productMetaDescription,
  publicImageUrl,
  type Product,
  type ShopSettings,
} from "@/lib/catalog";
import { formatRM, todayMY } from "@/lib/orders";
import { submitPublicOrder } from "../actions";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

async function getProduct(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("*").eq("slug", slug).eq("active", true).maybeSingle();
  return data as Product | null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: { absolute: "Ayasha Blooms" } };
  const title = `${p.name} · Everlasting Brick Flowers · Ayasha Blooms`;
  const description = productMetaDescription(p);
  const img = publicImageUrl(p.image_path);
  const images = img ? [{ url: img, alt: p.name }] : [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "Ayasha Blooms" }];
  const url = `/catalog/${p.slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Ayasha Blooms", url, title, description, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const [supabase, { t }] = await Promise.all([createClient(), getT()]);
  const today = todayMY();
  const [{ data: s }, { data: closed }, { data: full }] = await Promise.all([
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("closed_dates").select("day").gte("day", today),
    supabase.rpc("public_full_dates", { p_from: today, p_to: addDays(today, 120) }),
  ]);
  const settings = { ...DEFAULT_SETTINGS, ...(s ?? {}) } as ShopSettings;
  const closedDates = ((closed ?? []) as { day: string }[]).map((c) => c.day);
  const fullDates = (full ?? []) as string[];
  const img = publicImageUrl(product.image_path);
  const meta = getProductAuditMeta(product);
  const c = t.catalog;
  const priceText = `${product.price_from ? t.common.from : ""}${formatRM(product.price)}`;
  const waPhone = settings.whatsapp_phone || SHOP_WHATSAPP_FALLBACK;

  const jsonLd = productJsonLd(product, settings.accepting_orders);

  return (
    <div className="space-y-5">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <Link href="/catalog" className="tag inline-flex min-h-10 items-center text-[10.5px] text-muted hover:text-brand">
        {c.back}
      </Link>
      <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
        <div className="relative aspect-[4/5] overflow-hidden border-[7px] border-surface bg-line-soft shadow-[0_26px_54px_-22px_rgba(94,25,49,0.38)] lg:sticky lg:top-24 lg:self-start">
          {img ? (
            <Image src={img} alt={product.name} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
          ) : (
            <div className="grid size-full place-items-center">
              <BrandEmblem className="size-16 opacity-30" />
            </div>
          )}
          <span className="absolute right-3 bottom-3 bg-surface/95 px-2.5 py-1 font-sans text-xs font-medium tracking-[0.06em] text-brand">
            {c.approxSizeDetail(meta.sizeCm)}
          </span>
        </div>

        <div className="space-y-6">
          <div>
            <p className="eyebrow">{c.brickBadgeFull}</p>
            <h1 className="display mt-2 text-[2.5rem] leading-[1.02] text-brand sm:text-[3.4rem]">{product.name}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <p className="display text-[1.7rem] text-ink">{priceText}</p>
              <span className="tag inline-flex items-center gap-2 border border-brand/25 px-3 py-1.5 text-[10px] text-brand">
                <span className="size-1.5 bg-brand" aria-hidden="true" />
                {c.readyIn(settings.lead_days)}
              </span>
              <span className="tag inline-flex items-center border border-line bg-surface px-3 py-1.5 text-[10px] text-muted">
                {c.approxSize(meta.sizeCm)}
              </span>
            </div>
            {product.description && (
              <p className="mt-5 text-[1.1rem] leading-relaxed whitespace-pre-line text-ink/85">{product.description}</p>
            )}
            {meta.isThumbelina && (
              <p className="mt-3 rounded-lg border border-line bg-surface px-3.5 py-2.5 font-sans text-xs font-medium text-brand">
                {c.thumbelinaMix}
              </p>
            )}
            {meta.hasPlushieNote && (
              <p className="mt-3 rounded-lg border border-brand/25 bg-brand-soft/80 px-3.5 py-2.5 font-sans text-xs leading-relaxed text-brand">
                {c.plushieDisclaimer}
              </p>
            )}
          </div>

          {settings.accepting_orders ? (
            <CustomerOrderForm
              action={submitPublicOrder.bind(null, product.id)}
              minDate={addDays(today, settings.lead_days)}
              maxDate={addDays(today, 120)}
              closedDates={closedDates}
              fullDates={fullDates}
              price={Number(product.price)}
              priceFrom={product.price_from}
              deliveryFee={Number(settings.delivery_fee)}
              depositPercent={settings.deposit_percent}
              note={settings.order_note}
            />
          ) : (
            <div className="rounded-2xl border border-line bg-surface px-5 py-4 text-sm text-muted">
              {c.closed}
            </div>
          )}

          <CatalogQuickOrder
            productName={product.name}
            priceText={priceText}
            whatsappPhone={waPhone}
            leadDays={settings.lead_days}
            variant="detail"
          />
        </div>
      </div>
    </div>
  );
}
