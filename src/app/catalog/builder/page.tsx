import type { Metadata } from "next";
import { BouquetBuilder } from "@/components/builder/BouquetBuilder";
import { DEFAULT_SETTINGS, type ShopSettings } from "@/lib/catalog";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: `${t.builder.title} · Ayasha Blooms`,
    description: t.builder.metaDescription,
  };
}

export default async function BuilderPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("shop_settings").select("whatsapp_phone").eq("id", 1).maybeSingle();
  const settings = { ...DEFAULT_SETTINGS, ...(data ?? {}) } as ShopSettings;

  return <BouquetBuilder whatsappPhone={settings.whatsapp_phone} />;
}
