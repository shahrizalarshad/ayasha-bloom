import type { Metadata } from "next";
import { Shop3DLoader } from "@/components/shop3d/Shop3DLoader";
import { getT } from "@/lib/i18n/server";
import { getShopState } from "./actions";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.shop3d.title} · Ayasha Blooms` };
}

export default async function Shop3DPage() {
  const initialState = await getShopState();
  return <Shop3DLoader initialState={initialState} />;
}
