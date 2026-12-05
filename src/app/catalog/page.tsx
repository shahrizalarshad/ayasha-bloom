import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CatalogPlate as Plate, rm } from "@/components/CatalogPlate";
import { CatalogQuickOrder } from "@/components/CatalogQuickOrder";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_SETTINGS,
  SHOP_WHATSAPP_FALLBACK,
  WRAP_COLORS,
  addDays,
  customOrderWhatsAppMessage,
  findEarliestAvailableDate,
  getProductAuditMeta,
  plateBandWord,
  publicImageUrl,
  slugify,
  toRoman,
  type Category,
  type Product,
  type ShopSettings,
  ONLINE_ORDER_ENABLED,
} from "@/lib/catalog";
import { formatDate, todayMY, whatsAppLink } from "@/lib/orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/catalog" } };

type Section = { id: string; name: string; blurb: string | null; products: Product[] };

export default async function CatalogPage() {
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
  const lead = settings.lead_days;
  const waPhone = settings.whatsapp_phone || SHOP_WHATSAPP_FALLBACK;
  const customWaHref = whatsAppLink(waPhone, customOrderWhatsAppMessage(lang, lead));

  const all = (productData ?? []) as Product[];
  const categories = (categoryData ?? []) as Category[];

  // Group products into magazine "collections" in category order; uncategorised go last.
  const sections: Section[] = [];
  for (const cat of categories) {
    const items = all.filter((p) => p.category_id === cat.id);
    if (items.length === 0) continue;
    const lower = cat.name.toLowerCase();
    const blurb = /box|kotak/.test(lower) ? c.collBoxBlurb : /bouquet|jambangan/.test(lower) ? c.collBouquetBlurb : null;
    sections.push({ id: slugify(cat.name) || cat.id, name: cat.name, blurb, products: items });
  }
  const loose = all.filter((p) => !p.category_id || !categories.some((cat) => cat.id === p.category_id));
  if (loose.length > 0) sections.push({ id: "more", name: c.collOther, blurb: null, products: loose });

  // Number every product once, in reading order (No. 01, No. 02…).
  const ordered = sections.flatMap((s) => s.products.map((p) => ({ p, section: s })));
  const numberOf = new Map(ordered.map(({ p }, i) => [p.id, String(i + 1).padStart(2, "0")]));
  const priceText = (p: Product) => `${p.price_from ? t.common.from : ""}${rm(p.price)}`;

  const cover = all.find((p) => p.featured && p.image_path) ?? all.find((p) => p.image_path) ?? null;
  const coverImg = cover ? publicImageUrl(cover.image_path) : null;
  const minPrice = all.length > 0 ? Math.min(...all.map((p) => Number(p.price))) : null;

  const blocked = [
    ...((closedData ?? []) as { day: string }[]).map((row) => row.day),
    ...((fullData ?? []) as string[]),
  ];
  const earliestSlot = settings.accepting_orders
    ? findEarliestAvailableDate(addDays(today, lead), addDays(today, 120), blocked)
    : null;
  const shortSlot = earliestSlot ? formatDate(earliestSlot, lang).replace(` ${today.slice(0, 4)}`, "") : null;

  const faqs = [
    { q: c.faqRushQ, a: c.faqRushA(lead) },
    { q: c.faqPackQ, a: c.faqPackA },
    { q: c.faqCardQ, a: c.faqCardA },
    { q: c.faqPayQ, a: c.faqPayA(settings.deposit_percent) },
  ];

  return (
    <div className="mag">
      {/* ===== MASTHEAD ===== */}
      <header className="m-hero">
        <div className="m-top">
          <div className="m-label">
            {c.magKicker}
            <br />
            {c.magKicker2}
            <span className="m-dash" />
          </div>
          <div className="m-no">{c.magIssue}</div>
        </div>
        <h1>
          <span aria-hidden="true">Ayasha</span>
          <span className="sr-only">{c.magH1Sr}</span>
        </h1>
        <div className="m-hero-grid">
          <div className="m-side">
            <div className="m-label whitespace-pre-line">{c.magArranged}</div>
            <span className="m-dash" />
            <div className="m-label m-gap whitespace-pre-line">{c.magGift}</div>
            <span className="m-dash" />
            <p>{c.magGiftBody}</p>
          </div>

          <div className="m-hero-plate">
            {cover ? (
              <>
                <Plate product={cover} img={coverImg} band="Blooms" priority href={`/catalog/${cover.slug}`} />
                <p className="m-plate-caption">
                  {c.onTheCover} · <Link href={`/catalog/${cover.slug}`}>{cover.name}</Link> · {priceText(cover)}
                </p>
              </>
            ) : (
              <Plate product={null} img={null} band="Blooms" />
            )}
          </div>

          <div className="m-specs">
            <Fact label={c.factBased} value={c.factBasedV} />
            <Fact label={c.factPreorder} value={c.factPreorderV(lead)} />
            <Fact label={c.factPickup} value={c.factPickupV} />
            <Fact label={c.factDelivery} value={c.factDeliveryV} />
            <Fact label={c.factOrder} value={c.factOrderV} />
            {minPrice !== null && <Fact label={c.factPrices} value={c.factPricesV(rm(minPrice))} last />}
          </div>
        </div>

        <div className="m-tagline">
          <div className="m-big">{c.statementBig}</div>
          <div className="m-small">{c.statementSmall}</div>
        </div>
        {settings.accepting_orders ? (
          <div className="m-notice">
            <span className="m-label">{c.preorderChip}</span>
            <p>
              {c.preorderText(lead)}
              {shortSlot && (
                <>
                  {" "}
                  <b>{c.nextOpenSlot(shortSlot)}.</b>
                </>
              )}
            </p>
          </div>
        ) : (
          <div className="m-notice">
            <p>{c.closed}</p>
          </div>
        )}
      </header>

      {/* ===== SECTION NAV ===== */}
      <nav className="m-nav" aria-label={c.categories}>
        <div className="m-nav-inner">
          <a href="#contents">{c.contents}</a>
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`}>
              {s.name}
            </a>
          ))}
          <a href="#custom">{c.navCustom}</a>
          <a href="#contact">{c.navContact}</a>
        </div>
      </nav>

      {all.length === 0 ? (
        <p className="m-collection text-center">{c.empty}</p>
      ) : (
        <>
          {/* ===== CONTENTS ===== */}
          <section className="m-contents" id="contents" aria-labelledby="contents-title">
            <div className="m-col-head">
              <h2 id="contents-title">{c.contents}</h2>
              <div>
                <div className="m-label">{c.magKicker2}</div>
                <p>{c.contentsSub}</p>
              </div>
            </div>
            <ol>
              {ordered.map(({ p }) => {
                const img = publicImageUrl(p.image_path);
                return (
                  <li key={p.id}>
                    <a href={`#p-${p.slug}`}>
                      <span className="m-c-no">{numberOf.get(p.id)}</span>
                      <span className="m-c-thumb">
                        {img && <Image src={img} alt="" fill sizes="44px" />}
                      </span>
                      <span className="m-c-name">{p.name}</span>
                      <span className="m-c-lead" aria-hidden="true" />
                      <span className="m-c-price">{priceText(p)}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* ===== COLLECTIONS ===== */}
          {sections.map((s, si) => (
            <section key={s.id} className="m-collection" id={s.id} aria-labelledby={`${s.id}-title`}>
              <div className="m-col-head">
                <h2 id={`${s.id}-title`}>{s.name}</h2>
                <div>
                  <div className="m-label">{c.collection(toRoman(si + 1))}</div>
                  {s.blurb && <p>{s.blurb}</p>}
                </div>
              </div>
              {s.products.map((p) => {
                const n = numberOf.get(p.id) ?? "";
                const meta = getProductAuditMeta(p);
                const img = publicImageUrl(p.image_path);
                const href = `/catalog/${p.slug}`;
                const facts: [string, string][] = [
                  ...(p.spec_style ? [[c.specStyle, p.spec_style] as [string, string]] : []),
                  ...(p.spec_choose ? [[c.specChoose, p.spec_choose] as [string, string]] : []),
                  ...(p.spec_wrap
                    ? [[meta.kind === "box" ? c.specBox : c.specWrap, p.spec_wrap] as [string, string]]
                    : []),
                  [c.specSize, meta.sizeCm],
                  [c.specLead, c.specLeadV(lead)],
                ];
                return (
                  <article
                    key={p.id}
                    id={`p-${p.slug}`}
                    className={`m-item${Number(n) % 2 === 0 ? " m-flip" : ""}`}
                    aria-labelledby={`p-${p.slug}-name`}
                  >
                    <div className="m-plate-wrap">
                      <Plate product={p} img={img} band={plateBandWord(p.name)} href={href} size={meta.sizeCm} />
                    </div>
                    <div className="m-info">
                      <div className="m-label">{c.itemNo(n, s.name)}</div>
                      <span className="m-dash" />
                      <h3 id={`p-${p.slug}-name`}>
                        <Link href={href}>{p.name}</Link>
                      </h3>
                      <div className="m-price">{priceText(p)}</div>
                      <div className="m-tags">
                        <span className="m-tag m-tag-solid">{c.brickBadge}</span>
                        {p.price_from && <span className="m-tag">{c.customisable}</span>}
                        {meta.hasPlushieNote && <span className="m-tag">{c.plushieTag}</span>}
                      </div>
                      {p.description && <p className="m-desc">{p.description}</p>}
                      <dl className="m-facts">
                        {facts.map(([k, v]) => (
                          <div key={k} className="contents">
                            <dt>{k}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                      </dl>
                      {meta.hasPlushieNote && <p className="m-note">{c.plushieDisclaimer}</p>}
                      <CatalogQuickOrder
                        productName={p.name}
                        priceText={priceText(p)}
                        whatsappPhone={waPhone}
                        leadDays={lead}
                        variant="magazine"
                        lead={
                          ONLINE_ORDER_ENABLED && settings.accepting_orders ? (
                            <Link href={href} className="m-btn">
                              {c.orderThis} <span aria-hidden="true">→</span>
                            </Link>
                          ) : null
                        }
                      />
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
        </>
      )}

      {/* ===== GOOD TO KNOW ===== */}
      <section className="m-collection" id="notes" aria-labelledby="notes-title">
        <div className="m-col-head">
          <h2 id="notes-title">{c.notesTitle}</h2>
          <div>
            <div className="m-label">{c.notesLabel}</div>
          </div>
        </div>
        <div className="m-notes">
          <div id="wrapping">
            <div className="m-label">{c.wrapSectionEyebrow}</div>
            <h3>{c.wrapSectionTitle}</h3>
            <p className="m-intro">{c.wrapSectionIntro}</p>
            <ul className="m-swatches">
              {WRAP_COLORS.map((swatch) => (
                <li key={swatch.id}>
                  <span aria-hidden="true" style={{ backgroundColor: swatch.hex }} />
                  {swatch.name}
                </li>
              ))}
            </ul>
            <p className="m-note">{c.wrapSectionNote}</p>
          </div>
          <div id="addons">
            <div className="m-label">{c.addonsSectionEyebrow}</div>
            <h3>{c.addonsSectionTitle}</h3>
            <p className="m-intro">{c.addonsSectionIntro}</p>
            <ul className="m-rows">
              <li>
                <span className="m-r-title">{c.addonPlushieTitle}</span>
                <span className="m-r-price">{c.addonPlushiePrice}</span>
                <span className="m-r-desc">{c.addonPlushieDesc}</span>
              </li>
              <li>
                <span className="m-r-title">{c.addonCardTitle}</span>
                <span className="m-r-price">{c.addonCardPrice}</span>
                <span className="m-r-desc">{c.addonCardDesc}</span>
              </li>
            </ul>
          </div>
          <div className="m-faq" id="faq">
            <div className="m-label">{c.faqEyebrow}</div>
            <h3>{c.faqTitle}</h3>
            <dl>
              {faqs.map((item) => (
                <div key={item.q}>
                  <dt>{item.q}</dt>
                  <dd>{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* ===== CUSTOM ORDER STATEMENT ===== */}
      <section className="m-statement" id="custom" aria-labelledby="custom-title">
        <div className="m-label">{c.customLabel}</div>
        <span className="m-dash" />
        <h2 id="custom-title">
          {c.customBig1} <em>{c.customBigEm}</em> {c.customBig2}
        </h2>
        <p>{c.customBody(lead)}</p>
        <div className="m-actions">
          <a href={customWaHref} target="_blank" rel="noopener noreferrer" className="m-btn m-btn-wa">
            {c.customAsk}
          </a>
        </div>
        <div className="m-areas">
          <div>
            <div className="m-label">{c.factPreorder}</div>
            <div className="m-v">{c.factPreorderV(lead)}</div>
          </div>
          <div>
            <div className="m-label">{c.factPickup}</div>
            <div className="m-v">Bangi · Putrajaya</div>
          </div>
          <div>
            <div className="m-label">{c.factDelivery}</div>
            <div className="m-v">Lalamove</div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Fact({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <>
      <div className="m-label">{label}</div>
      <div className="m-v whitespace-pre-line">{value}</div>
      {!last && <span className="m-dash" />}
    </>
  );
}
