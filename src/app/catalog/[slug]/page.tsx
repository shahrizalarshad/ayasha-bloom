import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandEmblem } from "@/components/BrandMark";
import { CustomerOrderForm } from "@/components/CustomerOrderForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, addDays, publicImageUrl, type Product, type ShopSettings } from "@/lib/catalog";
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
  return { title: p ? p.name : { absolute: "Ayasha Blooms" } };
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

  return (
    <div className="space-y-5">
      <Link href="/catalog" className="tag inline-flex min-h-10 items-center text-[10.5px] text-muted hover:text-brand">
        {t.catalog.back}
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
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="display text-[2.5rem] leading-[1.02] text-brand sm:text-[3.4rem]">{product.name}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
              <p className="display text-[1.7rem] text-ink">
                {product.price_from && t.common.from}
                {formatRM(product.price)}
              </p>
              <span className="tag inline-flex items-center gap-2 border border-brand/25 px-3 py-1.5 text-[10px] text-brand">
                <span className="size-1.5 bg-brand" aria-hidden="true" />
                {t.catalog.readyIn(settings.lead_days)}
              </span>
            </div>
            {product.description && (
              <p className="mt-5 text-[1.1rem] leading-relaxed whitespace-pre-line text-ink/85">{product.description}</p>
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
              {t.catalog.closed}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
