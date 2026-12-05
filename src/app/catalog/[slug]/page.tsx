import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogPlate, rm } from "@/components/CatalogPlate";
import { CatalogQuickOrder } from "@/components/CatalogQuickOrder";
import { CustomerOrderForm } from "@/components/CustomerOrderForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_SETTINGS,
  SHOP_WHATSAPP_FALLBACK,
  addDays,
  getProductAuditMeta,
  plateBandWord,
  productJsonLd,
  productMetaDescription,
  publicImageUrl,
  slugify,
  type Product,
  type ShopSettings,
  ONLINE_ORDER_ENABLED,
} from "@/lib/catalog";
import { todayMY } from "@/lib/orders";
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
  const [{ data: s }, { data: closed }, { data: full }, { data: cat }] = await Promise.all([
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("closed_dates").select("day").gte("day", today),
    supabase.rpc("public_full_dates", { p_from: today, p_to: addDays(today, 120) }),
    product.category_id
      ? supabase.from("product_categories").select("name").eq("id", product.category_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const settings = { ...DEFAULT_SETTINGS, ...(s ?? {}) } as ShopSettings;
  const lead = settings.lead_days;
  const closedDates = ((closed ?? []) as { day: string }[]).map((c) => c.day);
  const fullDates = (full ?? []) as string[];
  const img = publicImageUrl(product.image_path);
  const meta = getProductAuditMeta(product);
  const c = t.catalog;
  const priceText = `${product.price_from ? t.common.from : ""}${rm(product.price)}`;
  const waPhone = settings.whatsapp_phone || SHOP_WHATSAPP_FALLBACK;
  const categoryName = (cat as { name: string } | null)?.name ?? null;

  const facts: [string, string][] = [
    ...(product.spec_style ? [[c.specStyle, product.spec_style] as [string, string]] : []),
    ...(product.spec_choose ? [[c.specChoose, product.spec_choose] as [string, string]] : []),
    ...(product.spec_wrap
      ? [[meta.kind === "box" ? c.specBox : c.specWrap, product.spec_wrap] as [string, string]]
      : []),
    [c.specSize, meta.sizeCm],
    [c.specLead, c.specLeadV(lead)],
  ];

  const jsonLd = productJsonLd(product, settings.accepting_orders);

  return (
    <div className="mag">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <nav className="m-crumbs" aria-label={c.categories}>
        <Link href="/catalog">{c.back}</Link>
        {categoryName && (
          <>
            <span aria-hidden="true">/</span>
            <Link href={`/catalog#${slugify(categoryName)}`}>{categoryName}</Link>
          </>
        )}
      </nav>

      <div className="m-product">
        <div className="m-product-plate">
          <CatalogPlate
            product={product}
            img={img}
            band={plateBandWord(product.name)}
            priority
            size={meta.sizeCm}
            sizes="(min-width: 821px) 440px, 76vw"
          />
        </div>

        <div className="m-product-info">
          <div className="m-label">{c.brickBadgeFull}</div>
          <span className="m-dash" />
          <h1>{product.name}</h1>
          <div className="m-price">{priceText}</div>
          <div className="m-tags">
            <span className="m-tag m-tag-solid">{c.readyIn(lead)}</span>
            {product.price_from && <span className="m-tag">{c.customisable}</span>}
            {meta.hasPlushieNote && <span className="m-tag">{c.plushieTag}</span>}
          </div>
          {product.description && <p className="m-desc whitespace-pre-line">{product.description}</p>}
          <dl className="m-facts">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {meta.hasPlushieNote && <p className="m-note">{c.plushieDisclaimer}</p>}

          {ONLINE_ORDER_ENABLED && (
          <div className="m-order">
            {settings.accepting_orders ? (
              <CustomerOrderForm
                action={submitPublicOrder.bind(null, product.id)}
                minDate={addDays(today, lead)}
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
              <p className="m-notice">{c.closed}</p>
            )}
          </div>
          )}

          <div className="m-alt">
            {ONLINE_ORDER_ENABLED ? (
              <>
                <div className="m-label">{t.publicOrder.quickOrderTitle}</div>
                <p className="m-note">{t.publicOrder.quickOrderSub}</p>
              </>
            ) : (
              !settings.accepting_orders && <p className="m-notice">{c.closed}</p>
            )}
            <CatalogQuickOrder
              productName={product.name}
              priceText={priceText}
              whatsappPhone={waPhone}
              leadDays={lead}
              variant="magazine"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
