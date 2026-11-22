"use server";

import { redirect } from "next/navigation";
import { FULFILMENTS } from "@/lib/orders";
import { translateDbError } from "@/lib/i18n/dict";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export type PublicOrderState = { error?: string };

export async function submitPublicOrder(
  productId: string,
  _prev: PublicOrderState,
  formData: FormData,
): Promise<PublicOrderState> {
  const { lang, t } = await getT();
  const e = t.publicOrder;
  // Medan tersembunyi: manusia tak nampak, bot biasanya isi.
  if (String(formData.get("website") ?? "") !== "") return { error: e.errBot };

  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const fulfilmentRaw = get("fulfilment");
  const fulfilment = (FULFILMENTS as readonly string[]).includes(fulfilmentRaw) ? fulfilmentRaw : "pickup";
  if (!get("due_date")) return { error: e.errDate };

  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("submit_public_order", {
      p_product_id: productId,
      p_name: get("name"),
      p_phone: get("phone"),
      p_due_date: get("due_date"),
      p_fulfilment: fulfilment,
      p_address: get("address"),
      p_details: get("details"),
      p_card_message: get("card_message"),
    })
    .single<{ order_id: string; order_no: string }>();

  if (error) {
    // Ralat P0001 ialah mesej mesra pelanggan dari fungsi DB.
    return { error: error.code === "P0001" ? translateDbError(error.message, lang) : e.errGeneric };
  }
  redirect(`/katalog/terima-kasih/${data.order_id}`);
}
