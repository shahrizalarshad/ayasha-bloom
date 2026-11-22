"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/(staf)/orders/actions";
import { readImage } from "@/lib/catalog";
import { normalizePhone, parseAmount } from "@/lib/orders";
import { createClient } from "@/lib/supabase/server";

function text(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "").trim();
  return v === "" ? null : v;
}

function int(formData: FormData, key: string, min: number, max: number): number | null {
  const n = Number.parseInt(String(formData.get(key) ?? ""), 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState & { ok?: boolean }> {
  const daily = int(formData, "daily_order_limit", 0, 100);
  const lead = int(formData, "lead_days", 0, 60);
  const deposit = int(formData, "deposit_percent", 0, 100);
  const fee = parseAmount(formData.get("delivery_fee"));
  if (daily === null) return { error: "Had order sehari mesti nombor 0 hingga 100." };
  if (lead === null) return { error: "Lead time mesti nombor 0 hingga 60 hari." };
  if (deposit === null) return { error: "Peratus deposit mesti 0 hingga 100." };
  if (fee === null) return { error: "Caj hantar tidak sah." };
  const phoneRaw = text(formData, "whatsapp_phone");
  const qr = readImage(formData.get("duitnow_qr"));
  if (qr && "error" in qr) return { error: qr.error };

  const supabase = await createClient();
  const row: Record<string, unknown> = {
    accepting_orders: formData.get("accepting_orders") === "on",
    whatsapp_phone: phoneRaw ? normalizePhone(phoneRaw) : null,
    bank_name: text(formData, "bank_name"),
    bank_account_name: text(formData, "bank_account_name"),
    bank_account_no: text(formData, "bank_account_no"),
    deposit_percent: deposit,
    daily_order_limit: daily,
    lead_days: lead,
    delivery_fee: fee,
    order_note: text(formData, "order_note"),
  };

  if (qr) {
    const { data: current } = await supabase.from("shop_settings").select("duitnow_qr_path").eq("id", 1).single();
    const path = `kedai/duitnow-${Date.now()}.${qr.ext}`;
    const { error } = await supabase.storage.from("produk").upload(path, qr.file, { contentType: qr.file.type });
    if (error) return { error: `Gagal muat naik QR: ${error.message}` };
    row.duitnow_qr_path = path;
    if (current?.duitnow_qr_path) await supabase.storage.from("produk").remove([current.duitnow_qr_path]);
  }
  if (formData.get("remove_qr") === "on" && !qr) row.duitnow_qr_path = null;

  const { error } = await supabase.from("shop_settings").update(row).eq("id", 1);
  if (error) return { error: error.message };
  revalidatePath("/tetapan");
  revalidatePath("/katalog", "layout");
  return { ok: true };
}

export async function addClosedDate(formData: FormData) {
  const day = text(formData, "day");
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const supabase = await createClient();
  await supabase.from("closed_dates").upsert({ day, reason: text(formData, "reason") });
  revalidatePath("/tetapan");
}

export async function removeClosedDate(day: string) {
  const supabase = await createClient();
  await supabase.from("closed_dates").delete().eq("day", day);
  revalidatePath("/tetapan");
}
